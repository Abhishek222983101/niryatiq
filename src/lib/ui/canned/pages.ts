/**
 * Dev stand-ins for rendered document pages (evidence drawer). A page is an SVG with the same layout table that produces
 * the evidence boxes, so the overlay math (D-F31) is checked against pixels that really sit where the box says.
 */
export const PAGE_W = 595, PAGE_H = 842, SCALE = 2;
const CHAR_W = 6.6; // monospace 11 px

export type PageField = { key: string; label: string; text: string };
export type PageLayout = { svg: string; boxes: Record<string, [number, number, number, number]> };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function buildPage(title: string, sub: string, fields: PageField[], opts: { photo?: boolean } = {}): PageLayout {
  const boxes: PageLayout["boxes"] = {};
  const rows: string[] = [];
  let y = 168;
  for (const f of fields) {
    const x = 232;
    boxes[f.key] = [x - 4, y - 14, x + f.text.length * CHAR_W + 4, y + 6];
    rows.push(`<line x1="40" y1="${y + 10}" x2="${PAGE_W - 40}" y2="${y + 10}" stroke="#e4e4e7" stroke-width="0.5"/>`);
    rows.push(`<text x="44" y="${y}" font-family="Helvetica,Arial,sans-serif" font-size="10" fill="#71717a">${esc(f.label)}</text>`);
    rows.push(`<text x="${x}" y="${y}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="11" fill="#09090b">${esc(f.text)}</text>`);
    y += 26;
  }
  const bg = opts.photo ? "#f4f1ea" : "#ffffff";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_W * SCALE}" height="${PAGE_H * SCALE}" viewBox="0 0 ${PAGE_W} ${PAGE_H}">
<rect width="${PAGE_W}" height="${PAGE_H}" fill="${bg}"/>
<rect x="28" y="28" width="${PAGE_W - 56}" height="${PAGE_H - 56}" fill="none" stroke="#d4d4d8" stroke-width="0.8"/>
<text x="44" y="76" font-family="Helvetica,Arial,sans-serif" font-size="20" font-weight="700" fill="#09090b" letter-spacing="1">${esc(title)}</text>
<text x="44" y="96" font-family="Helvetica,Arial,sans-serif" font-size="10" fill="#71717a">${esc(sub)}</text>
<line x1="40" y1="112" x2="${PAGE_W - 40}" y2="112" stroke="#09090b" stroke-width="1.2"/>
${rows.join("\n")}
<text x="44" y="${PAGE_H - 44}" font-family="Helvetica,Arial,sans-serif" font-size="8" fill="#a1a1aa">Demo page rendered for the evidence viewer (dev data source)</text>
</svg>`;
  return { svg, boxes };
}
export const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
