// npm run serve [-- --port 8788 --dir dist]: the built site on localhost, for a look before deploying.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { ROOT, parseArgs } from "../src/config.js";

const args = parseArgs();
const dir = path.resolve(args.dir || path.join(ROOT, "dist"));
const port = Number(args.port || 8788);
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".pdf": "application/pdf", ".xml": "application/xml", ".txt": "text/plain", ".ris": "application/x-research-info-systems" };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(dir, p);
  if (!f.startsWith(dir)) { res.writeHead(403).end(); return; }
  if (!fs.existsSync(f) && fs.existsSync(path.join(f, "index.html"))) { res.writeHead(301, { location: p + "/" }).end(); return; }
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404, { "content-type": TYPES[".html"] });
    res.end(fs.existsSync(path.join(dir, "404.html")) ? fs.readFileSync(path.join(dir, "404.html")) : "Not found");
    return;
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log(`Serving ${dir} at http://localhost:${port}/`));
