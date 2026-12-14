/** The official sources the rules and claims rest on (grade A only, from docs/07-FINALE/08-SOURCES.md, researched 11 to 12 Dec 2026). */
export type Source = { topic: string; use: string; label: string; href: string };
export const SOURCES: Source[] = [
  { topic: "Shipping bill", use: "Fields, segments and e-Sanchit codes the CHA checklist is checked against", label: "ICEGATE web-form user manual", href: "https://www.icegate.gov.in/sites/default/files/2023-11/User%20Manual%20Web%20forms_0.pdf" },
  { topic: "IGST refund", use: "Why invoice number must match (error SB005)", label: "CBIC / JNCH IGST refund guide", href: "https://jawaharcustoms.gov.in/pdf/GST_REFUND.pdf" },
  { topic: "IGST refund", use: "SB005 correction route", label: "Bangalore Air Customs PN 10/2021", href: "https://bangalorecustoms.gov.in/wp-content/uploads/2023/12/air_pn_10_2021.pdf" },
  { topic: "RoDTEP", use: "Declaration code and no change after the export general manifest", label: "Bangalore Customs PN 01/2021", href: "https://bangalorecustoms.gov.in/wp-content/uploads/2024/05/mcc_pn_01_2021.pdf" },
  { topic: "RoDTEP end date", use: "RoDTEP runs to 31 Dec 2026", label: "DGFT Notification 41/2026-27", href: "https://apeda.gov.in/sites/default/files/dgft_notifications/41_Notification_2026_27.pdf" },
  { topic: "RoSCTL", use: "Chapters 61, 62, 63 claim RoSCTL, in exclusion of RoDTEP", label: "Cabinet decision, PIB 14 Jul 2021", href: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=1735380" },
  { topic: "RoSCTL end date", use: "RoSCTL runs to 31 Dec 2026", label: "Ministry of Textiles F.No. 12015/12/2026-TTP(Pt.1), Gazette 1 Oct 2026", href: "https://avantiscdnprodstorage.blob.core.windows.net/legalupdatedocs/60018/Ministry-of-Textiles-extended-the-Rebate-of-State-and-Central-Taxes-and-Levies-RoSCTL-Scheme-for-export-of-apparel-garments-and-made-ups-oct012026.pdf" },
  { topic: "RoDTEP and RoSCTL date", use: "The Let Export Order date decides eligibility and rate", label: "CBIC Circular 55/2026-Customs", href: "https://taxinformation.cbic.gov.in/view-pdf/1003368/ENG/Circulars" },
  { topic: "Invoices", use: "Export invoice endorsement and rules", label: "CGST invoice rules (Rule 46)", href: "https://cbic-gst.gov.in/gst-invoice-rules.html" },
  { topic: "LUT", use: "Export without IGST under a letter of undertaking", label: "CGST Rule 96A", href: "https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter10/rule96a_v1.00.html" },
  { topic: "Certificate of origin", use: "UK trade deal self-declaration", label: "DGFT Trade Notice 11/2026-27", href: "https://aepcindia.com/system/files/Trade%20Notice%2011-2026-27.pdf" },
  { topic: "Letters of credit", use: "Why banks refuse documents that differ from the credit", label: "ICC briefing on discrepancy rates", href: "https://library.iccwbo.org/content/tfb/BRIEFINGS/20220627_TA_Briefing_No3_reducing_discrepancy_rates.pdf" },
  { topic: "Export proceeds", use: "Nine months to realise proceeds from 1 Oct 2026", label: "RBI FEMA 23(R)/2026-RB", href: "https://rbidocs.rbi.org.in/rdocs/notification/PDFs/NRAR23R16012026C1272B8B66944ED5A53741840B973363.PDF" },
  { topic: "Export procedure", use: "The order of steps from order to realisation", label: "DGFT How to Export", href: "https://content.dgft.gov.in/Website/HTE.pdf" },
  { topic: "Trade data", use: "Which fields a trade document carries", label: "ICC DSI Key Trade Documents and Data Elements 2024", href: "https://iccwbo.org/wp-content/uploads/sites/3/2024/04/2024-ICC-DSI-Key-Trade-Documents-and-Data-Elements.pdf" },
];
