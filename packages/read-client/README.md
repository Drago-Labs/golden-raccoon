# Golden Raccoon read client

Typed ESM client for the Golden Raccoon read-only GET APIs. It runs on Node 22+
and in modern browsers, has no runtime dependencies, and never signs
transactions.

## Install

```sh
npm install @golden-raccoon/read-client
```

From this repository:

```sh
cd packages/read-client
npm ci
npm test
npm run examples
```

```ts
import { createReadClient } from "@golden-raccoon/read-client";
const client = createReadClient({ baseUrl: "https://your-deployment.example" });
const page = await client.history.transactions({ limit: 25 }, {
  signal: AbortSignal.timeout(5000),
});
// page.items, page.total, page.nextCursor; do not assume other resources share this shape.
```

`baseUrl` is the application origin/deployment prefix, without `/api`. A fetch
implementation may be injected. Requests omit ambient cookies by default;
browser callers may explicitly select `same-origin` or `include`, and Node callers
may supply their session cookie in request headers. Credentials and response
bodies are not logged or persisted. The client does not create wallet sessions.
Redirects are refused to avoid forwarding caller credentials to another origin.

There is one additional attempt by default, capped at three. Only 429/502/503/504
responses retry. Both numeric and HTTP-date Retry-After values are respected;
delays exceeding the configured ceiling fail instead of retrying early. Abort
stops fetch, response reading and retry timers. Authentication and compatibility
errors never retry. Network failures return a typed transport error.

Resource schemas validate exported typed fields, including nested records, and
retain unknown additive fields as `unknown`. Unknown envelope shapes and snapshot
schema versions fail with `CompatibilityError`. Network names and exact amount
strings are never normalized or coerced. The baseline portfolio already exposes
numeric balances: this package preserves those numbers and cannot recover digits
the server discarded. Exact sequence/activity amount strings remain strings.

See [supported routes and compatibility](../../docs/features/read-client.md).
`npm run examples` builds the package and runs the Node and browser samples
against a local mock server.

## Release

Tag `read-client-vX.Y.Z` where `X.Y.Z` matches `package.json`. The release
workflow publishes to npm with provenance. Use the workflow dispatch dry run to
pack without publishing.
