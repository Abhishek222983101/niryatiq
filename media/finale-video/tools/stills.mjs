// Renders one still per voice line (at 70% of the line, or the fraction given) at half scale, then tiles them into contact sheets.
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path"; import fs from "node:fs"; import { execFileSync } from "node:child_process";
const T = JSON.parse(fs.readFileSync("src/timeline.json"));
const OUT = "/tmp/claude-1000/s/170350277957/scratchpad/stills";
const ids = process.argv.slice(2);
const frac = Number(process.env.FRAC ?? 0.7);
const pick = T.lines.filter((l) => !ids.length || ids.includes(l.id));
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const comp = await selectComposition({ serveUrl, id: "Main" });
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
for (const l of pick) {
  const fr = Math.round((l.start + l.dur * frac) * 30);
  await renderStill({ composition: comp, serveUrl, frame: fr, output: `${OUT}/${l.id}.jpg`, imageFormat: "jpeg", scale: 0.5 });
}
const files = fs.readdirSync(OUT).filter((f) => f.endsWith(".jpg")).sort();
for (let i = 0; i < files.length; i += 9) {
  const grp = files.slice(i, i + 9);
  const args = []; grp.forEach((f) => args.push("-i", `${OUT}/${f}`));
  const layout = grp.map((_, k) => `${(k % 3) ? (k % 3 === 1 ? "w0" : "w0+w1") : "0"}_${Math.floor(k / 3) ? (Math.floor(k / 3) === 1 ? "h0" : "h0+h1") : "0"}`).join("|");
  if (grp.length === 1) { fs.copyFileSync(`${OUT}/${grp[0]}`, `${OUT}/sheet-${i / 9}.jpg`); continue; }
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args, "-filter_complex", `xstack=inputs=${grp.length}:layout=${layout}:fill=black,scale=1920:-2`, `${OUT}/sheet-${i / 9}.jpg`]);
}
console.log("stills", pick.length, "sheets", Math.ceil(files.length / 9));
