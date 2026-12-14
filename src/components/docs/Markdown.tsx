import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { AlertTriangle, Info, ShieldCheck } from "lucide-react";
import { CodeBlock, ProofChip } from "@/components/kit";
import { slugify } from "@/lib/docs/slug";
import { cn } from "@/lib/utils";

/* A small, strict markdown renderer for our own docs (no HTML passthrough). Beyond CommonMark it knows:
   :proof[label](url)   a proof chip         > [!NOTE|LIMIT|WARN|PROOF]  a callout
   :::steps ... :::     numbered step list   ```ascii  a diagram block   ```lang title="x"  a titled code block */

function inline(src: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`)|(:proof\[([^\]]+)\]\(([^)]+)\))|(\*\*([^*]+)\*\*)|(\[([^\]]+)\]\(([^)]+)\))|(\*([^*]+)\*)/g;
  let last = 0, m: RegExpExecArray | null, n = 0;
  while ((m = re.exec(src))) {
    if (m.index > last) out.push(src.slice(last, m.index));
    const k = `${key}${n++}`;
    if (m[1]) out.push(<code key={k}>{m[1].slice(1, -1)}</code>);
    else if (m[2]) out.push(<span key={k} className="mr-1.5 inline-block align-middle"><ProofChip href={m[4]} label={m[3]} /></span>);
    else if (m[5]) out.push(<strong key={k}>{inline(m[6], k)}</strong>);
    else if (m[7]) {
      const href = m[9];
      out.push(href.startsWith("/") && !/\.(json|txt|md)$/.test(href) && !href.startsWith("/.well-known") ? <Link key={k} href={href}>{inline(m[8], k)}</Link> : <a key={k} href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>{inline(m[8], k)}</a>);
    } else if (m[10]) out.push(<em key={k}>{m[11]}</em>);
    last = m.index + m[0].length;
  }
  if (last < src.length) out.push(src.slice(last));
  return out;
}

function splitRow(line: string): string[] {
  const cells: string[] = []; let cur = "", tick = false;
  const s = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "`") tick = !tick;
    if (c === "\\" && s[i + 1] === "|") { cur += "|"; i++; continue; }
    if (c === "|" && !tick) { cells.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  cells.push(cur.trim());
  return cells;
}

const CALLOUT = {
  NOTE: { icon: Info, cls: "border-signal/30 bg-brand-soft", label: "Note", tone: "text-signal" },
  LIMIT: { icon: AlertTriangle, cls: "border-warn/40 bg-warn-soft", label: "Honest limit", tone: "text-warn" },
  WARN: { icon: AlertTriangle, cls: "border-risk/40 bg-risk-soft", label: "Careful", tone: "text-risk" },
  PROOF: { icon: ShieldCheck, cls: "border-good/40 bg-good-soft", label: "Proof", tone: "text-good" },
} as const;

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0, k = 0;
  const key = () => `b${k++}`;

  const list = (ordered: boolean, stepper: boolean) => {
    const items: string[] = [];
    const re = ordered ? /^\d+\.\s+(.*)$/ : /^[-*]\s+(.*)$/;
    while (i < lines.length && re.test(lines[i])) {
      let t = re.exec(lines[i])![1]; i++;
      while (i < lines.length && /^\s{2,}\S/.test(lines[i])) { t += " " + lines[i].trim(); i++; }
      items.push(t);
    }
    if (stepper) return (
      <ol key={key()} className="not-prose my-6 grid gap-0 rounded-lg border border-hairline bg-surface">
        {items.map((t, n) => (
          <li key={n} className="grid grid-cols-[40px_minmax(0,1fr)] gap-3 border-b border-hairline px-4 py-4 last:border-b-0">
            <span className="flex size-7 items-center justify-center rounded-full border border-signal/40 bg-brand-soft font-mono text-[12.5px] text-signal">{n + 1}</span>
            <p className="m-0 text-[15.5px] leading-7">{inline(t, `s${n}`)}</p>
          </li>
        ))}
      </ol>
    );
    const Tag = ordered ? "ol" : "ul";
    return <Tag key={key()} className={ordered ? "my-4 list-decimal pl-6 marker:font-mono marker:text-muted-foreground" : undefined}>{items.map((t, n) => <li key={n}>{inline(t, `l${n}`)}</li>)}</Tag>;
  };

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    let m = /^```(\w*)\s*(?:title="([^"]*)")?\s*$/.exec(line);
    if (m) {
      const body: string[] = []; i++;
      while (i < lines.length && !lines[i].startsWith("```")) body.push(lines[i++]);
      i++;
      const code = body.join("\n");
      blocks.push(m[1] === "ascii"
        ? <pre key={key()} tabIndex={0} role="region" className="mx-auto my-8 w-fit max-w-full overflow-x-auto rounded-lg border border-hairline-strong bg-surface-2 p-5 font-mono text-[13px] leading-[1.6] text-ink md:text-[14.5px]" aria-label="Diagram"><code>{code}</code></pre>
        : <div key={key()} className="my-5"><CodeBlock code={code} lang={m[1] || "text"} title={m[2] ?? (m[1] || undefined)} /></div>);
      continue;
    }
    m = /^:::(\w+)\s*(.*)$/.exec(line);
    if (m) {
      i++;
      if (m[1] === "steps") {
        while (i < lines.length && !lines[i].trim()) i++;
        const el = list(true, true);
        while (i < lines.length && lines[i].trim() !== ":::") i++;
        i++; blocks.push(el); continue;
      }
    }
    m = /^(#{1,3}) (.+)$/.exec(line);
    if (m) {
      i++;
      const depth = m[1].length;
      if (depth === 1) continue; // the page header renders the title
      const text = m[2].replace(/[`*]/g, "");
      const id = slugify(text);
      const H = depth === 2 ? "h2" : "h3";
      blocks.push(<H key={key()} id={id}><a href={`#${id}`} className="!no-underline !text-inherit hover:!text-signal">{inline(m[2])}</a></H>);
      continue;
    }
    if (line.startsWith(">")) {
      const body: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) body.push(lines[i++].replace(/^>\s?/, ""));
      const cm = /^\[!(NOTE|LIMIT|WARN|PROOF)\]\s*(.*)$/.exec(body[0]);
      const kind = (cm?.[1] ?? "NOTE") as keyof typeof CALLOUT;
      const c = CALLOUT[kind];
      const text = [cm ? cm[2] : body[0], ...body.slice(1)].join(" ").trim();
      blocks.push(
        <aside key={key()} className={cn("not-prose my-6 flex gap-3 rounded-lg border p-4", c.cls)}>
          <c.icon className={cn("mt-1 size-4 shrink-0", c.tone)} strokeWidth={1.75} aria-hidden />
          <div className="min-w-0 text-[15.5px] leading-7"><p className={cn("font-mono text-[13px]", c.tone)}>{c.label}</p><p className="m-0">{inline(text)}</p></div>
        </aside>,
      );
      continue;
    }
    if (/^\|/.test(line) && /^\|?\s*:?-{2,}/.test(lines[i + 1] ?? "")) {
      const head = splitRow(line); i += 2;
      const rows: string[][] = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(splitRow(lines[i++]));
      blocks.push(
        <div key={key()} tabIndex={0} role="region" aria-label="Table" className="not-prose my-6 overflow-x-auto rounded-lg border border-hairline-strong bg-surface">
          <table className="w-full min-w-[520px] border-collapse text-left text-[16px] leading-7">
            <thead><tr className="bg-surface-2">{head.map((h, n) => <th key={n} className="border-b border-hairline-strong px-4 py-2.5 font-medium">{inline(h, `h${n}`)}</th>)}</tr></thead>
            <tbody>{rows.map((r, a) => <tr key={a} className="border-b border-hairline last:border-b-0">{r.map((c, n) => <td key={n} className="px-4 py-3 align-top">{inline(c, `c${a}${n}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^[-*]\s/.test(line)) { blocks.push(list(false, false)); continue; }
    if (/^\d+\.\s/.test(line)) { blocks.push(list(true, false)); continue; }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(```|:::|#{1,3} |>|\||[-*]\s|\d+\.\s|!\[)/.test(lines[i])) para.push(lines[i++]);
    if (para.length === 0) { i++; continue; }
    blocks.push(<p key={key()}>{inline(para.join(" "))}</p>);
  }
  return <Fragment>{blocks}</Fragment>;
}
