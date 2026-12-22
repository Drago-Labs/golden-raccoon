# Per-workbench latency and error metrics

## Overview

Every research workbench records how long each request took, how it ended and which providers it called. The operations dashboard (`/operations`) shows p95 latency, error rate, request count, SLO status and a provider-call breakdown per workbench, worst first.

## Instrumentation

One layer, in `frontend/src/server/observability/workbenchMetrics/`:

- `withWorkbenchMetrics(workbenchId, handler)` wraps a workbench entry point. All 88 routes under `frontend/src/app/api/insights/*` and the operator route `api/ops/provider-schema-drift` export their handler through it, which covers all 89 services under `frontend/src/server/research/*`. `frontend/tests/features/workbench-metrics/coverage.test.ts` fails when a workbench is added without it.
- The wrapper returns exactly what the handler returns (or rethrows what it throws). Recording is fail-open.
- While a handler runs, an `AsyncLocalStorage` context names the active workbench. The global `fetch` is wrapped once by a transparent `Proxy` that times calls made inside such a context and forwards every other call untouched, so concurrent workbenches never share attribution. Transports that bypass `fetch` use `observeProviderCall(provider, call)`; the DNS-pinned reader in `server/security/publicHttpsText.ts` does.

### Request outcomes

| Outcome | When | Counts against the error rate |
| --- | --- | --- |
| `success` | status below 400, or a non-`Response` result | no (eligible) |
| `client_error` | other 4xx: validation, not found, size limits, auth | no (excluded) |
| `rate_limited` | HTTP 429 from the route limiter | no (excluded) |
| `provider_error` | 502/503, or an error code such as `provider_unavailable`, `*_unavailable`, `domain_unreachable`, `malformed_response` | yes |
| `timeout` | 408/504, an error code `timeout` / `*_timeout`, or a thrown `TimeoutError` / `AbortError` | yes |
| `internal_error` | any other 5xx or thrown error | yes |

For non-2xx JSON responses the `error` code of the body refines the status, because several routes map a typed `timeout` or `provider_unavailable` error to 400. Only that code is read; nothing from the body is stored.

### Provider calls

Provider outcomes: `ok`, `http_4xx`, `throttled` (429), `http_5xx`, `network_error`, `timeout`. A 4xx (for example "account not found") is not a provider failure; the other non-`ok` outcomes are.

Provider names are a closed set resolved from the request host: `stellar_horizon`, `stellar_rpc`, `evm_rpc`, `block_explorer`, `github`, `package_registry`, `certificate_transparency`, `rdap`, `circle`, `stellarbeat`, `stellar_expert`, `content_gateway`, `public_https`, `other`. Unknown hosts, including user-supplied domains, are `other`.

## Metrics and labels

| OpenTelemetry instrument | Type | Attributes |
| --- | --- | --- |
| `workbench.request.duration` (ms) | histogram | `workbench.id`, `workbench.outcome` |
| `workbench.requests` | counter | `workbench.id`, `workbench.outcome` |
| `workbench.provider.call.duration` (ms) | histogram | `workbench.id`, `provider.name`, `provider.outcome` |
| `workbench.provider.calls` | counter | `workbench.id`, `provider.name`, `provider.outcome` |

These go through the `@opentelemetry/api` meter and are no-ops until a `MeterProvider` is registered; the repository registers a tracer provider only.

Label rules:

- `workbench.id` is a kebab-case slug from code (letter first, at most 64 characters, at most 256 distinct ids); anything else becomes `unknown`.
- Outcomes and provider names are the closed sets above.
- No address, asset identifier, query input, URL, host or error message is used as a label or stored in a sample. A sample is `{ timestamp, duration, outcome }`.

## Aggregation

- **Storage**: in process memory on `globalThis`, like the API timing ring buffer in `observability/timing.ts`. The numbers describe one server instance and reset on restart or deploy.
- **Window**: rolling 60 minutes. At most the newest 1,000 request samples per workbench and 1,000 call samples per workbench and provider are kept.
- **Eligible requests**: all requests except `client_error` and `rate_limited`. Latency and error rate are computed over eligible requests only.
- **p95 latency**: nearest-rank (`summarizePercentiles` in `observability/timing.ts`): sort ascending and take the value at rank `ceil(0.95 * n)`. With fewer than 20 samples this is the maximum or close to it, so it is shown but not judged.
- **Error rate**: `(provider_error + timeout + internal_error) / eligible * 100`.
- **Empty window**: p95 and error rate are `null` and the dashboard shows "No data", never 0.

## SLO

Defaults for every workbench (`WORKBENCH_SLO`):

| Objective | Target | Judged from |
| --- | --- | --- |
| Availability | 99.0% of eligible requests do not fail (error rate at most 1%) | 100 eligible requests (`calculateSlo` minimum sample) |
| Latency | p95 at most 5,000 ms | 20 eligible requests |

Burn rates come from `calculateSlo` in `observability/slo.ts`: long window 60 minutes, short window 5 minutes.

| Status | Meaning |
| --- | --- |
| `breaching` | a judged objective is missed |
| `insufficient_data` | there are requests, nothing judged is missed, and at least one objective has too few samples |
| `healthy` | both objectives judged and met |
| `no_data` | no request in the window |

Rows are ordered by status in that order, then error rate, then p95 latency.

## Dashboard and API

- `OperationsSloPanel` renders a "Workbench latency and errors" section (`components/operations/WorkbenchMetricsTable.tsx`): a captioned table with row and column headers, sortable columns with `aria-sort`, text statuses, and a provider breakdown per row. `workbenchMetricsEndpoint={null}` renders the panel without it.
- `GET /api/ops/workbench-metrics` returns the snapshot. It requires a wallet session and the `operations:read` capability (403 otherwise), is rate limited, sends `cache-control: no-store` and is registered in `frontend/scripts/authz-coverage-check.ts`.

## Limitations

- Per instance and in memory: no cross-instance aggregation and no history beyond the window.
- A 200 response carrying a `partial` or `unavailable` report counts as `success`; only the HTTP status and error code are inspected.
- Provider calls made through clients that use neither the global `fetch` nor `observeProviderCall` are not counted.
- A workbench appears once its route module has loaded on the instance.
- SLO targets are shared defaults, not tuned per workbench.

## Verification

```bash
cd frontend && npm test
cd frontend && npx vitest run tests/features/workbench-metrics
npm run test:authz-coverage
```
