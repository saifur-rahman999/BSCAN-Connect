import { createServer } from "node:http";

import next from "next";

const hostname = "127.0.0.1";
const port = Number(process.env.BSCAN_TEST_SERVER_PORT);
const app = next({ dev: true, dir: process.cwd(), hostname, port });
const handle = app.getRequestHandler();
let server;
let closing = false;

async function close() {
  if (closing) return;
  closing = true;
  server?.closeAllConnections();
  await new Promise((resolve) => server?.close(resolve) ?? resolve());
  await app.close();
  process.exit(0);
}

process.on("message", (message) => {
  if (message === "shutdown") void close();
});
process.on("SIGTERM", () => void close());
process.on("SIGINT", () => void close());

try {
  await app.prepare();
  server = createServer((request, response) => handle(request, response));
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, hostname, resolve);
  });
  process.send?.("ready");
} catch {
  process.send?.("failed");
  process.exit(1);
}

