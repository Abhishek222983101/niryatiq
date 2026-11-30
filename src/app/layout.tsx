import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import Link from "next/link";
import { Toaster } from "sonner";
import "./globals.css";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-sans", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono", display: "swap" });

export const metadata: Metadata = {
  title: "NiryatIQ — what your export shipment needs",
  description:
    "Tell us what you ship and where. Get every document, compliance rule and export incentive for that shipment, with the official source for each line.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-3 focus:bg-surface focus:px-3 focus:py-2">
          Skip to content
        </a>
        <header className="border-b border-hairline">
          <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-5 md:px-8">
            <Link href="/" className="flex items-baseline gap-2 text-[17px] font-medium tracking-[-0.01em]">
              <Mark />
              NiryatIQ
            </Link>
            <nav className="flex items-center gap-6 text-[14px] text-muted">
              <Link href="/sources" className="hover:text-ink transition-colors duration-150">
                Sources
              </Link>
              <a
                href="https://www.icegate.gov.in/"
                className="hidden hover:text-ink transition-colors duration-150 sm:inline"
                target="_blank"
                rel="noreferrer"
              >
                ICEGATE
              </a>
            </nav>
          </div>
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="border-t border-hairline">
          <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-1 px-5 py-6 text-[13px] text-muted md:flex-row md:items-center md:justify-between md:px-8">
            <p>Advisory tool. Rules as of 30 Nov 2026. Check the source before you file.</p>
            <p>
              Built for LogiTHON 3.0 · <Link href="/sources" className="underline underline-offset-2 hover:text-ink">How we source rules</Link>
            </p>
          </div>
        </footer>
        <Toaster position="bottom-right" toastOptions={{ style: { fontFamily: "var(--font-plex-sans)" } }} />
      </body>
    </html>
  );
}

/** A port-stamp roundel: the product's one graphic mark. */
function Mark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className="relative top-[3px] text-stamp">
      <circle cx="9" cy="9" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="9" cy="9" r="4.6" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1.6 1.4" />
      <circle cx="9" cy="9" r="1.6" fill="currentColor" />
    </svg>
  );
}
