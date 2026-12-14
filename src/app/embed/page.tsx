/**
 * A fake ERP ("Acme ERP") that stands in for XportPRO. The grey slot is where T3's `<niryatiq-panel>` mounts (P10.3); the log under it
 * shows the webhook deliveries the demo receiver got (`GET /api/v1/webhooks/deliveries?limit=20`). Everything here is system-font,
 * square and grey on purpose: nothing of ours should show through except the panel.
 */
import Script from "next/script";
import { createElement } from "react";

const field = "block w-full rounded-[2px] border border-[#b8bec6] bg-white px-2.5 py-1.5 text-[14px] outline-none focus:border-[#2f5fa5]";
const lab = "mb-1 block text-[12px] font-semibold text-[#4a525c]";

export default function EmbedPage() {
  return (
    <>
      <Script src="/panel.js" strategy="afterInteractive" />
      <header className="flex items-center justify-between bg-[#2c3e50] px-5 py-2.5 text-white"><b className="text-[15px] tracking-wide">ACME ERP</b><nav aria-label="Acme ERP" className="flex gap-5 text-[13px] text-white/80"><span>Orders</span><span>Customers</span><span>Stock</span><span>Reports</span></nav></header>
      <main className="mx-auto grid max-w-[1180px] gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <form className="border border-[#c5cbd3] bg-white p-4" aria-label="Export order">
          <h1 className="mb-3 border-b border-[#dde1e6] pb-2 text-[16px] font-semibold">Export order EXP/118</h1>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={lab} htmlFor="e-cust">Customer</label><input id="e-cust" className={field} defaultValue="Thames Street Apparel Ltd" /></div>
            <div><label className={lab} htmlFor="e-po">PO number</label><input id="e-po" className={field} defaultValue="TSA-PO-7781" /></div>
            <div><label className={lab} htmlFor="e-pol">Port of loading</label><input id="e-pol" className={field} defaultValue="Tuticorin" /></div>
            <div><label className={lab} htmlFor="e-pod">Port of discharge</label><input id="e-pod" className={field} defaultValue="Felixstowe" /></div>
            <div><label className={lab} htmlFor="e-qty">Quantity (pcs)</label><input id="e-qty" className={field} defaultValue="5,000" /></div>
            <div><label className={lab} htmlFor="e-gw">Gross weight (kg)</label><input id="e-gw" className={field} defaultValue="1,840" /></div>
          </div>
          <div className="mt-4 flex gap-2"><button type="button" className="rounded-[2px] bg-[#2f5fa5] px-4 py-2 text-[13px] font-semibold text-white">Save order</button><button type="button" className="rounded-[2px] border border-[#b8bec6] bg-[#f6f7f9] px-4 py-2 text-[13px]">Cancel</button></div>
        </form>
        <section aria-label="Document check" className="border border-[#c5cbd3] bg-white p-4">
          <h2 className="mb-3 border-b border-[#dde1e6] pb-2 text-[16px] font-semibold">Document check</h2>
          <div data-testid="embed-panel-slot" id="niryatiq-slot" className="min-h-[360px] border border-dashed border-[#b8bec6] bg-[#f6f7f9] p-3 text-[13px] text-[#4a525c]">
            {createElement("niryatiq-panel", { shipment: "SHP-118", api: "/api/v1" })}</div>
        </section>
        <section aria-label="Webhook deliveries" className="border border-[#c5cbd3] bg-white p-4 lg:col-span-2">
          <h2 className="mb-2 text-[14px] font-semibold">Events received by this page&apos;s webhook endpoint</h2>
          <pre data-testid="embed-webhook-log" className="max-h-48 overflow-auto bg-[#1f2328] p-3 font-mono text-[12px] leading-5 text-[#d0d7de]" tabIndex={0} aria-label="Webhook log">{"waiting for the first delivery…"}</pre>
        </section>
      </main>
    </>
  );
}
