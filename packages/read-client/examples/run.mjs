import { createServer } from "node:http";
import { createReadClient } from "../dist/client.js";

const health = {
  ok: true,
  service: "golden-raccoon",
  checkedAt: "2026-09-12T00:00:00.000Z",
  mockFallbacksEnabled: false,
  liveModeUsesMockData: false,
};

const watchlist = {
  entries: [
    {
      id: "watch_1",
      walletAddress: "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
      identityKey: "stellar:stellar-testnet:USD:GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
      chain: "stellar",
      network: "stellar-testnet",
      source: "manual_watchlist",
      createdAt: "2026-09-12T00:00:00.000Z",
      symbol: "USD",
    },
  ],
};

function json(response, body) {
  response.writeHead(200, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

const server = createServer((request, response) => {
  if (request.url === "/api/health") return json(response, health);
  if (request.url?.startsWith("/api/watchlist")) return json(response, watchlist);
  response.writeHead(404, { "content-type": "application/json" });
  response.end(JSON.stringify({ error: "not_found" }));
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

try {
  const nodeClient = createReadClient({ baseUrl });
  const healthResult = await nodeClient.health.get({ signal: AbortSignal.timeout(5000) });
  if (healthResult.service !== "golden-raccoon") {
    throw new Error("Node example did not read the health service name.");
  }

  const browserClient = createReadClient({ baseUrl, credentials: "same-origin" });
  const listed = await browserClient.watchlist.list({}, { signal: AbortSignal.timeout(5000) });
  if (!Array.isArray(listed.entries) || listed.entries[0]?.symbol !== "USD") {
    throw new Error("Browser example did not read the watchlist entries.");
  }

  console.log("examples ok", { health: healthResult.service, watchlist: listed.entries.length });
} finally {
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}
