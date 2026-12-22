# Registry Evidence Digests

## Overview

A Risk Registry publication stores a score, a verdict and a report hash. It can now also store an **evidence digest**: the SHA-256 of the evidence bundle the result was derived from. Anyone who holds the bundle can recompute the digest and compare it with the one on chain.

A match proves the bundle is byte-for-byte the one the publisher committed to. It does not prove that the evidence is accurate, complete, or that the score follows from it.

## Evidence bundle

The bundle is a JSON object with exactly these members:

| Member | Type | Meaning |
| --- | --- | --- |
| `schema` | string | Always `golden-raccoon.evidence-bundle.v1` |
| `network` | string | `stellar-testnet` or `stellar-pubnet` |
| `assetKey` | string | Asset key the publication is about (`CODE:ISSUER` or a contract address) |
| `evidenceUri` | string | Evidence URI stored in the record; may be empty |
| `reportHash` | string | Lowercase hex report hash published in the same record |
| `evidence` | object | Evidence sections copied unchanged from the report: `sources`, `missingData`, `agentCards`, `analysisChecks`, `riskBreakdown`, `dataQuality` (each only when present) |

`network`, `assetKey` and `reportHash` bind the bundle to one publication, so a bundle cannot be presented as the evidence for a different asset, network or report.

## Digest

```
digest = SHA-256( UTF-8( canonicalJson(bundle) ) )
```

`canonicalJson` is RFC 8785 (JSON Canonicalization Scheme):

- object members sorted by key, comparing UTF-16 code units;
- no whitespace between tokens; array order preserved;
- numbers and strings serialised as ECMAScript `JSON.stringify` does;
- no trailing newline.

Values JSON cannot represent exactly (non-finite numbers, `undefined` array items, unpaired surrogates, non-plain objects) are rejected, never coerced. A canonical bundle is limited to 262,144 bytes.

The implementation is `frontend/src/lib/stellar/evidenceDigest.ts`. The publish flow and the verification page both use it.

## On-chain storage

`soroban/contracts/risk-registry`, interface version 2:

| Entrypoint | Purpose |
| --- | --- |
| `publish_risk_with_evidence(…, evidence_digest: BytesN<32>)` | Same arguments and checks as `publish_risk`, plus the digest. Rejects the all-zero digest (`InvalidEvidenceDigest`). |
| `get_evidence(asset_id, network) -> Option<EvidenceLink>` | Digest, report hash, publisher, record version and ledger for the current record version. |
| `verify_evidence_digest(asset_id, network, evidence_digest) -> bool` | `true` only for an exact match with the current digest. |

The digest is stored in its own persistent entry, `DataKey::Evidence(asset_id, network)`, with the same TTL policy as the record; `get_risk` and `extend_record_ttl` extend both. A publication with a digest emits `EvidenceLinked` after `RiskPublished`.

### Compatibility

- `RiskRecord`, `RiskPublished`, `publish_risk` and `get_risk` are unchanged, so records written before this change still decode and existing callers keep working.
- A record published before this change, or through `publish_risk`, has no evidence link: `get_evidence` returns `None` and `verify_evidence_digest` returns `false`.
- Republishing through `publish_risk` removes the previous link. A digest never vouches for a record version it was not published with.
- New deployments report `contract_version() == 2`. A deployment upgraded in place keeps its stored version until the admin calls `set_contract_version(2)`. The frontend calls `publish_risk_with_evidence` only when the registry reports version 2 or later; otherwise it uses `publish_risk` and tells the user that no digest was recorded.

## Publishing

The publication preview shows the evidence digest and offers **Download evidence bundle**. The downloaded file contains exactly the canonical bytes, so its file hash is the digest. After confirmation the flow reads the digest back from the registry and reports whether it matches.

## Verifying a bundle

### In the app

Open `/insights/registry-evidence`, choose the network, enter the asset key (or leave it empty to use the one named in the bundle), paste or load the bundle and select **Verify evidence**. The digest is recomputed in the browser; the bundle is not uploaded. Possible results:

| Result | Meaning |
| --- | --- |
| Verified: digests match | The bundle is the one recorded for the current record version |
| Mismatch: digests differ | The bundle differs from the recorded one |
| Bundle is for a different asset | The bundle names another network or asset key |
| No on-chain evidence digest | Legacy publication, or a registry without evidence digests |
| Not published | No record for the asset key |
| Registry unavailable | The registry could not be read; nothing is concluded |

### Without the app

1. Hash the downloaded bundle file:

   ```sh
   shasum -a 256 evidence-bundle-1170dfecbbbb.json
   ```

   If the file was reformatted, canonicalise it first with any RFC 8785 implementation.

2. Read the on-chain digest (`ASSET_ID` is `sha256("<network>:<assetKey>")`, e.g. `printf 'stellar-testnet:USDC:G…' | shasum -a 256`):

   ```sh
   stellar contract invoke --id "$REGISTRY_ID" --network testnet --source-account "$ANY_ACCOUNT" \
     -- get_evidence --asset_id "$ASSET_ID" --network testnet
   ```

3. Compare the two values, or let the contract do it:

   ```sh
   stellar contract invoke --id "$REGISTRY_ID" --network testnet --source-account "$ANY_ACCOUNT" \
     -- verify_evidence_digest --asset_id "$ASSET_ID" --network testnet --evidence_digest "$DIGEST"
   ```

## Test vector

`soroban/contracts/risk-registry/test_vectors/` holds one bundle as pretty-printed input, as canonical bytes, and its digest:

```
1170dfecbbbb098cac11515561a4b1b779c8c2d44ae6cada5f4ca0e3666423ca
```

The contract tests and the frontend tests both assert this vector from the same files, so the two implementations cannot drift apart unnoticed.

## Limitations

- The digest commits to the bundle, not to the truth of its contents.
- The bundle is not stored on chain or by the app; whoever wants it verifiable later must keep it (or publish it at `evidenceUri`).
- Only the current record version has a digest on chain. Digests of earlier versions remain available in `EvidenceLinked` events.
