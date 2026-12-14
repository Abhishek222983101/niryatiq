import { BarChart3, Network, Scale, BookOpen, Code2, Compass, FileText, Inbox, Layers, PackageCheck, Plug, Puzzle, Radar, Search, SlidersHorizontal, Terminal, Webhook, type LucideIcon } from "lucide-react";

/** Three groups, named for what the reader is there to do. Each item says in a few words what it is. */
export type NavItem = { href: string; label: string; hint: string; icon: LucideIcon };

export const DEMO_NAV: NavItem[] = [
  { href: "/app?tour=1", label: "Judge tour", hint: "Seven steps, about two minutes", icon: Compass },
  { href: "/app/s/SHP-118", label: "Live desk", hint: "A shipment with five problems to fix", icon: Layers },
  { href: "/app/s/SHP-118/pack", label: "Pack", hint: "Ten documents written from one record", icon: PackageCheck },
  { href: "/app/ask", label: "Ask", hint: "Plain questions over the shipment history", icon: Search },
  { href: "/app/radar", label: "Deadline radar", hint: "Cut-offs and legal dates, soonest first", icon: Radar },
  { href: "/app/inbox", label: "Inbox", hint: "Mail and photos, typed and filed", icon: Inbox },
  { href: "/app/masters", label: "Masters", hint: "The verified records the checks use", icon: SlidersHorizontal },
];
export const PROOF_NAV: NavItem[] = [
  { href: "/architecture", label: "Live architecture", hint: "Every module, waking as it runs", icon: Network },
  { href: "/proof", label: "Measured results", hint: "Every number, read from a report file", icon: BarChart3 },
  { href: "/proof#schemes", label: "Schemes and the law", hint: "Which scheme applies, with each notification", icon: Scale },
  { href: "/proof/model-card", label: "HS model card", hint: "What the classifier is, and is not", icon: FileText },
  { href: "/proof#how", label: "How we measured", hint: "The command behind each number", icon: Terminal },
];
export const DEV_NAV: NavItem[] = [
  { href: "/docs/quickstart", label: "Quickstart", hint: "Upload a document in five steps", icon: BookOpen },
  { href: "/docs/api", label: "API reference", hint: "Every endpoint, from the OpenAPI file", icon: Code2 },
  { href: "/docs/webhooks", label: "Webhooks", hint: "Signed events and how to verify them", icon: Webhook },
  { href: "/docs/panel", label: "Panel", hint: "One script tag inside your own screens", icon: Puzzle },
  { href: "/docs/mcp", label: "MCP tools", hint: "Read-only tools for agents", icon: Plug },
];
export const TRUST = { href: "/trust", label: "Trust" };
export const CTA = { href: "/app?tour=1", label: "Start the judge tour" };
export const REPO = "https://github.com/Abhishek222983101/niryatiq";
