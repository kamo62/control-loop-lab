import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const assets = {
  "/": ["web/index.html", "text/html; charset=utf-8"],
  "/style.css": ["web/style.css", "text/css; charset=utf-8"],
  "/app.mjs": ["web/app.mjs", "text/javascript; charset=utf-8"],
  "/engine.mjs": ["engine.mjs", "text/javascript; charset=utf-8"],
};
const origin = "http://127.0.0.1:4173";

createServer(async (request, response) => {
  const route = request.url?.split("?", 1)[0];
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  if (!Object.hasOwn(assets, route)) {
    response.writeHead(404).end();
    return;
  }
  const [file, type] = assets[route];
  try {
    const body = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    response.writeHead(500).end();
  }
}).listen(4173, "127.0.0.1", () => console.log(`Open ${origin}`));
