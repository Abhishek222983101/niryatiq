/**
 * How the Customs desk decides an export incentive, step by step, with the official text behind each step.
 * Every link was opened and read on 13 Dec 2026. Shown on /proof#schemes. Rates themselves are NOT here: they carry verified:false in data/rates.
 */
export type LawLink = { label: string; href: string; kind: "Gazette" | "PIB" | "DGFT" | "CBIC" | "Customs" | "ICEGATE" };
export type SchemeStep = { n: string; title: string; rule: string; does: string; checks: string[]; law: LawLink[] };

export const SCHEME_STEPS: SchemeStep[] = [
  {
    n: "01",
    title: "Fix the HS code first",
    rule: "Every incentive is paid per 8-digit ITC-HS code. RoDTEP is a notified rate as a percentage of FOB value, per 8-digit HS code (FTP 2023, para 4.54). A wrong code means the wrong scheme or the wrong rate.",
    does: "The code must be the same on every paper (HSC-001) and must exist in India's ITC-HS 2022 schedule (HSC-002). Only the code the exporter accepts goes into the verified record. The HS model only suggests; it never picks the scheme.",
    checks: ["HSC-001", "HSC-002"],
    law: [
      { label: "ITC-HS export policy and schedule (DGFT)", href: "https://www.dgft.gov.in/CP/?opt=itchs-import-export", kind: "DGFT" },
      { label: "RoDTEP scheme guidelines: FTP para 4.54 and 4.55 (Dept. of Commerce, Aug 2021)", href: "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2021/aug/doc202181701.pdf", kind: "PIB" },
    ],
  },
  {
    n: "02",
    title: "Chapters 61, 62, 63 claim RoSCTL, not RoDTEP",
    rule: "Apparel and garments (chapters 61 and 62) and made-ups (chapter 63) get RoSCTL \"in exclusion of RoDTEP for these chapters\". RoSCTL was created by Ministry of Textiles Notification 14/26/2016-IT (Vol.II) of 7 March 2019, with rates notified on 8 March 2019. Its guidelines are in Notification 12015/11/2020-TTP of 13 August 2021. It is now extended to 31 December 2026 (F.No. 12015/12/2026-TTP(Pt.1), 30 September 2026).",
    does: "Each line's chapter decides its scheme. A chapter 61-63 line set to RoDTEP, or any other line set to RoSCTL, is a blocker (SCH-002). SHP-118 is cotton T-shirts, HS 6109.10.00, chapter 61, so RoSCTL.",
    checks: ["SCH-002"],
    law: [
      { label: "Cabinet: RoSCTL for chapters 61, 62, 63, in exclusion of RoDTEP (PIB, 14 Jul 2021)", href: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=1735380", kind: "PIB" },
      { label: "RoSCTL notified from 1 Jan 2021, guidelines 12015/11/2020-TTP (PIB, 13 Aug 2021)", href: "https://pib.gov.in/PressReleaseIframePage.aspx?PRID=1745519", kind: "PIB" },
      { label: "Other textiles (outside ch. 61-63) go to RoDTEP; RoSCTL is in addition to Drawback (PIB, 1 Feb 2024)", href: "https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2001049", kind: "PIB" },
      { label: "RoSCTL extended to 31 Dec 2026, Gazette No. 311 of 1 Oct 2026 (PDF)", href: "https://avantiscdnprodstorage.blob.core.windows.net/legalupdatedocs/60018/Ministry-of-Textiles-extended-the-Rebate-of-State-and-Central-Taxes-and-Levies-RoSCTL-Scheme-for-export-of-apparel-garments-and-made-ups-oct012026.pdf", kind: "Gazette" },
      { label: "Ministry of Textiles extends RoSCTL to 31 Dec 2026 (PIB, 30 Sep 2026)", href: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2317338", kind: "PIB" },
    ],
  },
  {
    n: "03",
    title: "Every other chapter claims RoDTEP",
    rule: "RoDTEP rates and per-unit caps are in Appendix 4R, or Appendix 4RE for Advance Authorisation holders, EOUs and SEZ units, who have been eligible since 11 March 2024 (DGFT Notification 70/2023). Para 4.55 lists what is never eligible: deemed exports, items restricted or prohibited under ITC-HS Schedule 2, items under export duty or a minimum export price, and trans-shipment. RoDTEP runs to 31 December 2026 (DGFT Notification 41/2026-27).",
    does: "Lines outside chapters 61-63 are proposed RoDTEP. SHP-119 (mini PCs, HS 8471.41.10, chapter 84) and SHP-120 (screws, HS 7318.15.00, chapter 73) claim RoDTEP.",
    checks: ["SCH-002"],
    law: [
      { label: "RoDTEP rates, Appendix 4R and 4RE (DGFT portal)", href: "https://www.dgft.gov.in/CP/?opt=RoDTEP", kind: "DGFT" },
      { label: "Notification 70/2023: RoDTEP for AA, EOU and SEZ, Appendix 4RE (Gazette, 8 Mar 2024)", href: "https://gazettetracker.com/g/CG-DL-E-09032024-252798", kind: "Gazette" },
      { label: "Notification 41/2026-27: RoDTEP extended to 31 Dec 2026 (PDF)", href: "https://apeda.gov.in/sites/default/files/dgft_notifications/41_Notification_2026_27.pdf", kind: "DGFT" },
    ],
  },
  {
    n: "04",
    title: "Drawback is claimed on top",
    rule: "Duty Drawback refunds customs duty paid on inputs (Customs Act 1962, section 75; All Industry Rates under the Drawback Rules 2017). It is a separate benefit. RoSCTL compensates taxes \"in addition to the Duty Drawback Scheme\", and the RoDTEP claim is allowed in addition to Drawback.",
    does: "When the drawback schedule lists the code, Drawback is proposed next to the main scheme: SHP-118 claims Drawback + RoSCTL.",
    checks: [],
    law: [
      { label: "ICEGATE advisory: e-scrip for RoDTEP and RoSCTL; RoDTEP allowed in addition to Drawback (PDF, 30 May 2024)", href: "https://www.icegate.gov.in/sites/default/files/2024-08/Advisory%20for%20escrip%20to%20avail%20Export%20Incentive%20schemes-%20RoDTEP%20RoSCTL%20v_0.10%20dated%20May%2030%202024%20-.pdf", kind: "ICEGATE" },
      { label: "RoSCTL is in addition to Duty Drawback (PIB, 1 Feb 2024)", href: "https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2001049", kind: "PIB" },
    ],
  },
  {
    n: "05",
    title: "The Let Export Order date decides",
    rule: "CBIC Circular 55/2026-Customs (10 December 2026): the date of the Let Export Order, not the date the shipping bill is filed, decides eligibility and the rate under RoDTEP and RoSCTL. It rests on Notifications 24/2023 and 25/2023-Customs (N.T.) and para 2.17(b) of the Handbook of Procedures 2023.",
    does: "The radar tracks the expected LEO date. When RoDTEP is claimed and the LEO would fall after 31 December 2026, a warning is raised (SCH-003).",
    checks: ["SCH-003"],
    law: [
      { label: "CBIC Circular 55/2026-Customs (official PDF, CBIC tax portal)", href: "https://taxinformation.cbic.gov.in/view-pdf/1003368/ENG/Circulars", kind: "CBIC" },
      { label: "Full text of Circular 55/2026 (backup copy if the CBIC portal is slow)", href: "https://taxguru.in/custom-duty/export-order-date-determines-rodtep-rosctl-eligibility-rates-cbic.html", kind: "CBIC" },
    ],
  },
  {
    n: "06",
    title: "The claim must be on the shipping bill",
    rule: "The scheme is declared on the shipping bill itself (for RoDTEP the scheme code RODTEPY and declaration RD001) and cannot be changed after the export general manifest is filed. RoSCTL claims on the shipping bill were restored from 1 January 2021.",
    does: "When the CHA's checklist comes back, every scheme on the verified record must appear on it. A missing claim line is a blocker (SCH-001), and the owner is called before the CHA files.",
    checks: ["SCH-001"],
    law: [
      { label: "Bangalore Customs Public Notice 01/2021: RoDTEP declaration, no change after EGM (PDF)", href: "https://bangalorecustoms.gov.in/wp-content/uploads/2024/05/mcc_pn_01_2021.pdf", kind: "Customs" },
      { label: "Bangalore Customs Public Notice 35/2021: RoSCTL claims from 1 Jan 2021 (PDF)", href: "https://bangalorecustoms.gov.in/wp-content/uploads/2024/05/mcc_pn_35_2021.pdf", kind: "Customs" },
    ],
  },
];

export const SCHEME_EXAMPLES: { ship: string; goods: string; hs: string; chapter: string; claims: string }[] = [
  { ship: "SHP-118", goods: "Cotton T-shirts to London", hs: "6109.10.00", chapter: "61 · apparel", claims: "RoSCTL + Drawback" },
  { ship: "SHP-119", goods: "Mini PCs to Hamburg", hs: "8471.41.10", chapter: "84 · machines", claims: "RoDTEP + Drawback" },
  { ship: "SHP-120", goods: "Steel screws to Japan", hs: "7318.15.00", chapter: "73 · iron and steel articles", claims: "RoDTEP + Drawback" },
];

export const SCHEME_LIMITS: string[] = [
  "The rates in this build are illustrative and marked verified:false in the app. In production they load from the RoSCTL schedule, Appendix 4R / 4RE and the Drawback All Industry Rates.",
  "Not yet checked: the para 4.55 exclusions, Appendix 4RE rates for AA, EOU and SEZ exporters, and per-unit value caps.",
  "The year-end warning (SCH-003) covers RoDTEP; RoSCTL also ends on 31 December 2026 and is not yet warned.",
  "The amount is the line value times the rate. For a CIF invoice, freight and insurance are not yet taken off to reach FOB.",
];
