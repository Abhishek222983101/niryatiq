/** Small shared layout for the generated PDFs. Built-in Helvetica only (no font download, works offline). No ₹ glyph in Helvetica: amounts print with their ISO currency. */
import type { ReactNode } from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

const s = StyleSheet.create({
  page: { padding: 36, fontSize: 9, fontFamily: "Helvetica", color: "#111" },
  h1: { fontSize: 15, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  sub: { fontSize: 8, color: "#555", marginBottom: 12 },
  h2: { fontSize: 9, fontFamily: "Helvetica-Bold", marginTop: 10, marginBottom: 3, textTransform: "none" },
  row: { flexDirection: "row" },
  kvRow: { flexDirection: "row", marginBottom: 2 },
  k: { width: 120, color: "#555" },
  v: { flex: 1 },
  th: { fontFamily: "Helvetica-Bold", borderBottomWidth: 1, borderBottomColor: "#111", paddingVertical: 3 },
  td: { borderBottomWidth: 0.5, borderBottomColor: "#bbb", paddingVertical: 3 },
  foot: { position: "absolute", bottom: 20, left: 36, right: 36, fontSize: 7, color: "#777" },
  note: { marginTop: 10, fontSize: 8, color: "#333" },
});

export const Doc = ({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer: string }) => (
  <Document title={title} creator="NiryatIQ" producer="NiryatIQ">
    <Page size="A4" style={s.page}>
      <Text style={s.h1}>{title}</Text>
      {subtitle ? <Text style={s.sub}>{subtitle}</Text> : null}
      {children}
      <Text style={s.foot} fixed>{footer}</Text>
    </Page>
  </Document>
);
export const H2 = ({ children }: { children: ReactNode }) => <Text style={s.h2}>{children}</Text>;
export const KV = ({ k, v }: { k: string; v: string }) => (v ? <View style={s.kvRow}><Text style={s.k}>{k}</Text><Text style={s.v}>{v}</Text></View> : null);
export const Note = ({ children }: { children: ReactNode }) => <Text style={s.note}>{children}</Text>;
export type Col = { head: string; w: number; align?: "right" };
export const Table = ({ cols, rows }: { cols: Col[]; rows: string[][] }) => (
  <View>
    <View style={s.row}>{cols.map((c, i) => <Text key={i} style={[s.th, { width: `${c.w}%`, textAlign: c.align ?? "left" }]}>{c.head}</Text>)}</View>
    {rows.map((r, ri) => <View key={ri} style={s.row} wrap={false}>{r.map((cell, i) => <Text key={i} style={[s.td, { width: `${cols[i].w}%`, textAlign: cols[i].align ?? "left" }]}>{cell}</Text>)}</View>)}
  </View>
);
export const footer = (d: { ref: string; version: number; generatedOn: string }, what: string) => `${what} · ${d.ref} · version ${d.version} · generated ${d.generatedOn} from the verified record by NiryatIQ`;
