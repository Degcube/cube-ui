// Serves the production build of the demo on the port given as argument, for Playwright (`nx e2e demo-e2e` builds it first).
// A path without a file falls back to index.html like on a real host, a missing asset stays a 404.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MIME_TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".ico": "image/x-icon" };

const port = Number(process.argv[2]);
const browserDir = join(dirname(fileURLToPath(import.meta.url)), "../dist/apps/demo/browser");
const indexFile = join(browserDir, "index.html");

if (!existsSync(indexFile))
  throw new Error(`${indexFile} is missing, run \`nx build demo\` first.`);

const isFile = (file) => existsSync(file) && statSync(file).isFile();

createServer((request, response) => {
  // new URL() already removes `..` segments, so the path stays inside browserDir.
  const { pathname } = new URL(request.url, "http://localhost");
  const requested = join(browserDir, pathname);
  const found = isFile(requested);

  if (!found && extname(pathname) !== "") {
    response.writeHead(404).end();

    return;
  }

  const file = found ? requested : indexFile;

  response.writeHead(200, { "Content-Type": MIME_TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(response);
}).listen(port);
