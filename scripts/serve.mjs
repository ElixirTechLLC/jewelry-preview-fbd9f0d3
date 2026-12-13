#!/usr/bin/env node
/* Local preview server with GitHub Pages' address rules (2026-12-12): /shop serves shop.html, / serves index.html,
   a folder serves its index.html. No caching, so edits show on reload.
     node scripts/serve.mjs [port] [folder]      default 4173, the current folder */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const port = Number(process.argv[2] || 4173);
const root = path.resolve(process.argv[3] || ".");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".gif": "image/gif", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml", ".woff2": "font/woff2", ".woff": "font/woff",
  ".mp4": "video/mp4", ".webm": "video/webm", ".pdf": "application/pdf", ".map": "application/json",
};

const resolve = (urlPath) => {
  let p = decodeURIComponent(urlPath);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(root, p);
  if (!f.startsWith(root)) return null;
  const exists = (x) => { try { return fs.statSync(x).isFile(); } catch (e) { return false; } };
  if (exists(f)) return f;
  if (exists(f + ".html")) return f + ".html";
  if (exists(path.join(f, "index.html"))) return path.join(f, "index.html");
  return null;
};

http.createServer((req, res) => {
  const file = resolve(new URL(req.url, "http://localhost").pathname);
  if (!file) { // the site's own 404 page, as GitHub Pages shows it, with its base at this server's root
    const page = path.join(root, "404.html");
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(fs.existsSync(page) ? fs.readFileSync(page, "utf8").replace(/<base href="[^"]*">/, '<base href="/">') : "Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
  if (req.method === "HEAD") { res.end(); return; }
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Serving ${root} at http://localhost:${port}/ (addresses without .html work, as on GitHub Pages)`));
