// Gives every route of the demo a page of its own in the build given as argument, for hosts without a fallback to index.html.
// GitHub Pages answers `/texts` with `texts.html` and status 200. Without that file it sends 404.html, which loads the app as well,
// but with status 404: fine for a reader, an error for link previews, crawlers and the browser console.
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROUTE_PATH = /\bpath: "([a-z0-9-]+)"/g;

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const browserDir = resolve(process.argv[2] ?? join(root, "dist/apps/demo/browser"));
const indexFile = join(browserDir, "index.html");

if (!existsSync(indexFile))
  throw new Error(`${indexFile} is missing, run \`nx build demo\` first.`);

const routes = readFileSync(join(root, "apps/demo/src/app/app.routes.ts"), "utf8");
const paths = [...new Set(Array.from(routes.matchAll(ROUTE_PATH), (match) => match[1]))];

if (paths.length === 0)
  throw new Error("No route paths found in app.routes.ts.");

for (const path of paths)
  copyFileSync(indexFile, join(browserDir, `${path}.html`));

// Unknown paths still reach the app, whose wildcard route sends them to the first page.
copyFileSync(indexFile, join(browserDir, "404.html"));

console.log(`Wrote ${paths.length} route pages and 404.html to ${browserDir}`);
