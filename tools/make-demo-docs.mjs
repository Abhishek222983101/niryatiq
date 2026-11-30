// Renders the four demo documents (clean + faulty invoice and packing list for Ramesh) to public/demo/*.pdf.
// Usage: node tools/make-demo-docs.mjs   (needs the Playwright chromium already installed)
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const base = { exporter: 'Sri Murugan Knits, Tiruppur, Tamil Nadu', consignee: 'Northgate Apparel Ltd, Manchester, United Kingdom', incoterm: 'FOB Chennai', currency: 'INR', desc: '100% cotton knitted round-neck t-shirts' }
const css = `body{font:14px/1.6 Helvetica,Arial,sans-serif;color:#111;margin:48px}h1{font-size:22px;margin:0 0 4px}.sub{color:#666;margin-bottom:24px}
.row{display:grid;grid-template-columns:190px 1fr;border-bottom:1px solid #ddd;padding:7px 0}.k{color:#555}.foot{margin-top:28px;color:#888;font-size:12px}`
const doc = (title, no, rows, foot) => `<!doctype html><meta charset="utf-8"><style>${css}</style><h1>${title}</h1><div class="sub">${base.exporter}</div>
${rows.map(([k, v]) => `<div class="row"><div class="k">${k}:</div><div>${v}</div></div>`).join('')}<div class="foot">${foot}</div>`

const invoice = (hs) => doc('Commercial Invoice', '', [
  ['Invoice no', 'SMK/EXP/2026/0417'], ['Date', '02 Dec 2026'], ['Consignee', base.consignee], ['Incoterm', base.incoterm], ['Currency', base.currency],
  ['HS code', hs], ['Description', base.desc], ['Quantity', '5,000 pcs'], ['Unit price', '₹240.00'], ['Total amount', '₹12,00,000.00'],
  ['Packages', '125 cartons'], ['Net weight', '1,250 kg'], ['Gross weight', '1,420 kg'],
], 'Demo document for NiryatIQ. Not a real invoice.')
const packing = (qty, net) => doc('Packing List', '', [
  ['Packing list no', 'SMK/PL/2026/0417'], ['Date', '02 Dec 2026'], ['Consignee', base.consignee], ['Incoterm', base.incoterm],
  ['HS code', '6109.10.00'], ['Description', base.desc], ['Quantity', `${qty} pcs`], ['Cartons', '125 cartons'], ['Net weight', `${net} kg`], ['Gross weight', '1,420 kg'],
], 'Demo document for NiryatIQ. Not a real packing list.')

mkdirSync('public/demo', { recursive: true })
const files = {
  'invoice-clean.pdf': invoice('6109.10.00'), 'packing-clean.pdf': packing('5,000', '1,250'),
  'invoice-faulty.pdf': invoice('6109.90.00'), 'packing-faulty.pdf': packing('4,800', '1,450'),
}
const b = await chromium.launch(); const p = await b.newPage()
for (const [f, html] of Object.entries(files)) { await p.setContent(html); await p.pdf({ path: `public/demo/${f}`, format: 'A4' }); console.log('wrote', f) }
await b.close()
