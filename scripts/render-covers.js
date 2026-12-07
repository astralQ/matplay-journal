// Draws the structure covers with 3Dmol, exactly as the app's cover stills (same styles, tilt, zoom),
// in a browser pointed at this local server, and stores the PNGs in assets/covers/<hash>.png.
// Usage: node scripts/render-covers.js --app ../mp-wt-doi   then open http://localhost:8765/
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { ROOT } from "../src/config.js";
import { ELCOL } from "../src/structure.js";

const appPath = process.argv[process.argv.indexOf("--app") + 1] || "../mp-wt-doi";
const lib = fs.readFileSync(path.resolve(ROOT, appPath, "web/node_modules/3dmol/build/3Dmol-min.js"));
const jobs = JSON.parse(fs.readFileSync(path.join(ROOT, ".build", "cover-jobs.json"), "utf8"));
const out = path.join(ROOT, "assets", "covers");
fs.mkdirSync(out, { recursive: true });
const todo = Object.keys(jobs).filter((h) => !fs.existsSync(path.join(out, h + ".png")));
const colors = Object.fromEntries(Object.entries(ELCOL).map(([k, v]) => [k, v]));
const page = `<!doctype html><meta charset=utf8><body style="margin:0"><div id=h style="width:1040px;height:760px;position:relative"></div><pre id=log></pre><script src="/3dmol.js"></script><script>
const jobs=${JSON.stringify(Object.fromEntries(todo.map((h) => [h, jobs[h]])))},COL=${JSON.stringify(colors)};
(async()=>{const v=$3Dmol.createViewer(document.getElementById("h"),{backgroundColor:"white",backgroundAlpha:0,antialias:true});
for(const [h,j] of Object.entries(jobs)){v.clear();v.addModel(j.cif,"cif");
const map=Object.fromEntries(j.els.map(e=>[e,COL[e]===undefined?0xc8c8c8:COL[e]]));
v.setStyle({},{sphere:{scale:0.34,colorscheme:{prop:"elem",map}},stick:{radius:0.12,colorscheme:{prop:"elem",map}}});
v.zoomTo();v.rotate(20,"x");v.rotate(-30,"y");v.zoomTo();v.zoom(0.78);v.render();
await fetch("/save/"+h,{method:"POST",body:v.pngURI()});document.getElementById("log").textContent+=h+" ";}
document.title="done";})();</script>`;
let left = todo.length;
http.createServer((req, res) => {
  if (req.url === "/") { res.setHeader("content-type", "text/html"); return res.end(page); }
  if (req.url === "/3dmol.js") { res.setHeader("content-type", "text/javascript"); return res.end(lib); }
  if (req.method === "POST" && req.url.startsWith("/save/")) {
    let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
      fs.writeFileSync(path.join(out, req.url.slice(6) + ".png"), Buffer.from(b.split(",")[1], "base64"));
      res.end("ok"); if (--left <= 0) { console.log("done"); setTimeout(() => process.exit(0), 300); }
    }); return;
  }
  res.statusCode = 404; res.end();
}).listen(8765, () => console.log(todo.length + " to draw; open http://localhost:8765/"));
