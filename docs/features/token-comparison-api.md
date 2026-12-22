# Token comparison API

## Compare two assets

```
POST /api/insights/token-comparison
```

Read-only. Stores nothing. `cache-control: no-store` on every response.
Rate limit: 8 requests / minute. Honours the `scan_token` feature gate.

### Request

```typescript
{
  left:  { query: string; chain?: string };   // query: 1–260 chars
  right: { query: string; chain?: string };
  workbenches?: Array<"stellar-holders" | "issuance-ledger">;  // default []
  maxDataAgeSeconds?: number;   // 60–86400, default 900
  ledgerLookback?: number;      // 1–120960 ledgers, default 17280
}
```

Unknown fields are rejected. Maximum body: 8192 bytes.

### Example

```json
{
  "left": { "query": "USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN", "chain": "stellar-pubnet" },
  "right": { "query": "AQUA:GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA", "chain": "stellar-pubnet" },
  "workbenches": ["stellar-holders", "issuance-ledger"]
}
```

### Response `200`

```typescript
{
  comparison: {
    schemaVersion: "token-comparison/2026-12";
    generatedAt: string;                 // when both sides had finished
    window: {
      asOf: string;                      // fixed before either side was fetched
      opensAt: string;                   // asOf − maxDataAgeSeconds
      closesAt: string;                  // asOf + collectionBudgetSeconds
      maxDataAgeSeconds: number;
      collectionBudgetSeconds: number;
      ledgerRange: { network: string; fromLedger: number; toLedger: number; anchorClosedAt: string | null } | null;
      ledgerRangeDetail: string | null;  // why there is no ledger range
    };
    windowStatement: string;             // the window in words
    selectedWorkbenches: string[];
    sides: { left: Side; right: Side };
    dataAge: { left: DataAge; right: DataAge };
    rows: Row[];
    coverage: {
      state: "complete" | "partial" | "empty";
      rows: number; equal: number; different: number;
      onlyLeft: number; onlyRight: number; notComparable: number;
      detail: string;
    };
    readOnly: true;
  }
}

type Side = {
  side: "left" | "right";
  input: { query: string; chain: string | null };
  asset: { chainFamily; network; symbol; name; identityKind; canonicalId; identityKey } | null;
  topReasons: string[];
  groups: Array<{
    group: "risk_report" | "stellar-holders" | "issuance-ledger";
    status: "ok" | "unavailable" | "skipped";
    code: string | null;
    detail: string | null;
    items: EvidenceItem[];
  }>;
};

type Row = {
  key: string;
  group: string;
  label: string;
  unit: string | null;
  left: Cell | null;
  right: Cell | null;
  difference: "equal" | "different" | "only_left" | "only_right" | "not_comparable";
  delta: { absolute: string; relativePercent: number | null; higher: "left" | "right" } | null;
  reason: string | null;
};

type Cell = {
  value: { type: "number"; value: number } | { type: "amount"; value: string }
       | { type: "text"; value: string }   | { type: "flag"; value: boolean };
  observedAt: string | null;
  ageSeconds: number | null;
  inWindow: boolean;
  coverageGap: string | null;
};

type DataAge = {
  stampedItems: number; unstampedItems: number;
  oldestObservedAt: string | null; newestObservedAt: string | null;
  oldestAgeSeconds: number | null; newestAgeSeconds: number | null;
  outsideWindow: number;
};
```

A side that fails does not fail the request: it is `unavailable` in its own
`groups` entry and its rows are `not_comparable`.

### Errors

| Status | `error` | When |
| --- | --- | --- |
| 400 | `invalid_json` | Body is not JSON. |
| 400 | `invalid_request` | Schema violation, unknown field, out-of-range window parameter. |
| 400 | `identical_inputs` | Both inputs name the same asset. |
| 400 | `unsupported_workbench` | A workbench that is not selectable. |
| 403 | `feature_disabled` | The `scan_token` gate is off. |
| 413 | `payload_too_large` | Body over 8192 bytes. |
| 422 | `same_asset` | Two different inputs resolved to one asset. |
| 429 | `rate_limited` | Rate limit exceeded. |
| 500 | `token_comparison_failed` | Unexpected failure. |

## Save a comparison

```
POST /api/insights/token-comparison/snapshots
```

Rate limit: shares the `risk-snapshots:create` budget (10 / minute). Maximum
body: 256 KiB.

### Request

```typescript
{
  comparison: TokenComparisonReport;  // as returned by the compare endpoint
  expiresInSeconds?: number;          // clamped to 5 minutes – 30 days, default 7 days
}
```

Only `window`, `selectedWorkbenches`, `sides` and `generatedAt` are read from
`comparison`. Rows, differences, data ages and the window statement are rebuilt
on the server from those.

### Response `201`

```typescript
{
  id: string;               // snapshot_<uuid>
  kind: "token_comparison";
  hash: string;             // sha256:<hex> of the canonical stored document
  schemaVersion: "token-comparison/1";
  createdAt: string;
  expiresAt: string;
  revocationToken: string;  // shown once
  shareUrl: string;         // /snapshots/<id>
  downloadUrl: string;      // /api/snapshots/<id>?download=1
}
```

`400` when the comparison cannot be read, its window is not internally
consistent, or it fails the privacy guard. `413` when too large.

## Read, download, revoke

These are the existing saved-report routes; a comparison adds nothing to them.

| Route | Behaviour for a saved comparison |
| --- | --- |
| `GET /api/snapshots/<id>` | `{ snapshot: { id, kind: "token_comparison", schemaVersion, canonicalHash, createdAt, expiresAt, document } }` |
| `GET /api/snapshots/<id>?download=1` | The same document as an attachment. |
| `POST /api/snapshots/<id>/revoke` | `{ revocationToken }` → revokes; `403` with a wrong token. |
| `/snapshots/<id>` | Renders the stored comparison. |

Failures are the saved-report ones: `404 not_found`, `410 expired` /
`revoked`, `409 tampered` / `identity_collision`, `422 unknown_version`.
