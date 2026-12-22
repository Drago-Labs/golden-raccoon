# Registry Evidence API

## `POST /api/insights/registry-evidence`

Read-only lookup of the evidence digest the Risk Registry holds for an asset. The evidence bundle is never sent to this endpoint.

### Request

```json
{ "network": "stellar-testnet", "assetKey": "USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5" }
```

- `network`: `stellar-testnet` or `stellar-pubnet`
- `assetKey`: 1–180 characters
- Body limit: 2,048 bytes. Rate limit: 30 requests per minute.

### Response `200`

```json
{
  "report": {
    "state": "linked",
    "network": "stellar-testnet",
    "assetKey": "USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
    "contractId": "C…",
    "assetId": "…64 hex…",
    "registryVersion": 2,
    "registrySupportsEvidence": true,
    "record": { "version": 3, "reportHash": "…", "score": 18, "verdict": "low", "publisher": "G…", "evidenceUri": "", "updatedAt": 1700000000, "ledger": 1234 },
    "evidence": { "digest": "…64 hex…", "reportHash": "…", "publisher": "G…", "version": 3, "ledger": 1234 },
    "notice": "The evidence digest below is stored on chain for the current record version."
  }
}
```

| `state` | Meaning |
| --- | --- |
| `linked` | The current record version has an evidence digest |
| `no_digest` | A record exists without an evidence digest (legacy publication or legacy registry) |
| `not_published` | No record for the asset key |
| `unavailable` | The registry could not be read (HTTP `503`, `Retry-After: 15`) |

### Errors

| Status | `error` | Cause |
| --- | --- | --- |
| 400 | `invalid_json` | Body is not JSON |
| 400 | `invalid_request` | Unsupported network or missing asset key |
| 413 | `payload_too_large` | Body exceeds the limit |
| 429 | — | Rate limited |

## Changes to existing registry routes

- `POST /api/stellar/registry/prepare` and `/preview` responses add `evidenceDigest`, `evidenceBundleJson` and `evidenceDigestOnChain`. `/preview` now accepts `confidenceBps` (default `5000`), like `/prepare`.
- `POST /api/stellar/registry/verify` accepts an optional `localEvidenceDigest` and adds `onchainEvidenceDigest`, `localEvidenceDigest` and `evidenceDigestMatch` to a successful outcome.
- `POST /api/stellar/registry/submit` accepts signed `publish_risk` and `publish_risk_with_evidence` invocations.
