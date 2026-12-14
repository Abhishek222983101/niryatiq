import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path"; import fs from "node:fs";
const T = JSON.parse(fs.readFileSync("src/timeline.json"));
const at = (id, off=0.6) => Math.round((T.lines.find(l=>l.id===id).start + off) * 30);
const frames = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [
  at("L01",3), at("L01",8.5), at("L02",6), at("L03",2.5), at("L03",6.5), at("L04",5), at("L05",7), at("L06",2.2),
  at("L07",5), at("L08",5), at("L09",4), at("L09",10), at("L10",2.4), at("L11",6), at("L12",5), at("L13",6),
  at("L14",6), at("L15",6), at("L16",4), at("L17",3), at("L18",6), at("L19",7), at("L20",4.5), at("L21",8), at("L22",8), at("L23",6)];
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const comp = await selectComposition({ serveUrl, id: "Main" });
fs.mkdirSync("/tmp/stills", { recursive: true });
for (const fr of frames) { await renderStill({ composition: comp, serveUrl, frame: fr, output: `/tmp/stills/${String(fr).padStart(5,"0")}.jpg`, imageFormat: "jpeg", scale: 0.5 }); }
console.log("done", frames.length);
