"use client";
// 21st.dev "RevOps Pipeline Hero" by wrapcoders, adapted for NiryatIQ (secondary CTA, our tokens).

import * as React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { motion, MotionConfig } from "motion/react";
import {
  ChevronDown,
  Database,
  Menu,
  Plug,
  RefreshCw,
  X,
} from "lucide-react";

/**
 * Default referral URL for 21st.dev actions and documentation links.
 */
export const TWENTY_FIRST_REFERRAL_URL = "https://21st.dev/?ref=mdruhulhasan";

/**
 * Merges Tailwind CSS utility classes with conflict resolution.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Top navigation link configuration.
 */
export interface NavLinkItem {
  label: string;
  href: string;
  hasSparkle?: boolean;
}

/**
 * Pipeline source or destination connector node.
 */
export interface PipelineNode {
  id: string;
  name: string;
  role: "source" | "destination";
  status: string;
  category: string;
  icon: React.ReactNode;
}

/**
 * Contact record displayed inside the central query preview card.
 */
export interface QueryContact {
  id: string;
  name: string;
  company: string;
  lastSeen: string;
  avatar: React.ReactNode;
  dimmed?: boolean;
}

/**
 * Styled segment of a natural-language query string.
 */
export interface QuerySegment {
  text: string;
  bold?: boolean;
}

/**
 * Interactive preset query and matching pipeline route state.
 */
export interface QueryPreset {
  id: string;
  label: string;
  segments: QuerySegment[];
  contacts: QueryContact[];
  activeSourceIds: string[];
  activeDestinationIds: string[];
}

/**
 * Monochrome partner or investor logo item.
 */
export interface PartnerLogo {
  id: string;
  name: string;
  logo: React.ReactNode;
}

/**
 * Props for the RevopsPipelineHero block component.
 */
export interface RevopsPipelineHeroProps {
  /** Brand wordmark text displayed in the header. */
  brandName?: string;
  /** Center navigation items rendered in the header. */
  navLinks?: NavLinkItem[];
  /** Label for the secondary sign-in action in the header. */
  signInLabel?: string;
  /** URL for the sign-in action. */
  signInHref?: string;
  /** Label for the primary demo action in the header. */
  bookDemoLabel?: string;
  /** URL for the header demo action. */
  bookDemoHref?: string;
  /** Main hero display heading. */
  /** The landing draws its own headline block (with the ASCII port); show only the live diagram. */
  hideCopy?: boolean;
  headline?: string;
  /** Concise supporting sentence below the heading. */
  subtitle?: string;
  /** Primary hero action button label. */
  ctaLabel?: string;
  /** Primary hero action button destination URL. */
  ctaHref?: string;
  /** Optional quiet secondary action next to the primary CTA. */
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  /** Optional line above the headline. */
  eyebrow?: React.ReactNode;
  /** Text inside the left pipeline connector pill. */
  connectLabel?: string;
  /** Text inside the right pipeline connector pill. */
  syncLabel?: string;
  /** Interactive query presets cycled or chosen from the prompt bar. */
  presets?: QueryPreset[];
  /** Initial active preset identifier. */
  defaultPresetId?: string;
  /** Left-side source connector nodes. */
  sources?: PipelineNode[];
  /** Right-side destination connector nodes. */
  destinations?: PipelineNode[];
  /** Heading above the bottom partner logo strip. */
  backedByLabel?: string;
  /** Monochrome partner logos rendered at the bottom. */
  partners?: PartnerLogo[];
  /** Toggles visibility of the top navigation bar. */
  showNavbar?: boolean;
  /** Toggles visibility of the bottom partner logo strip. */
  showPartnerStrip?: boolean;
  /** Enables animated data pulses along active pipeline paths. */
  animatePulses?: boolean;
  /** Optional click handler for demo booking buttons. */
  onBookDemo?: () => void;
  /** Optional click handler for sign-in links. */
  onSignIn?: () => void;
  /** Callback fired when the active query preset changes. */
  onPresetChange?: (preset: QueryPreset) => void;
  /** Callback fired when a connector node is selected or cleared. */
  onNodeSelect?: (node: PipelineNode | null) => void;
  /** Additional classes applied to the root section. */
  className?: string;
}

function SignalLogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={cn("h-6 w-6 shrink-0", className)}
      aria-hidden="true"
    >
      <path
        d="M12.5 3.5L21.5 12.5L18.5 15.5L9.5 6.5L12.5 3.5Z"
        className="fill-amber-400"
      />
      <path
        d="M8 8L17 17L14 20L5 11L8 8Z"
        className="fill-amber-500/80"
      />
      <path
        d="M15.5 11.5L23.5 19.5L20.5 22.5L12.5 14.5L15.5 11.5Z"
        className="fill-amber-300"
      />
      <path
        d="M11 16L17 22L14 25L8 19L11 16Z"
        className="fill-amber-500"
      />
    </svg>
  );
}

function SparkleGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    >
      <path
        d="M8.5 2.5L9.9 6.6L14 8L9.9 9.4L8.5 13.5L7.1 9.4L3 8L7.1 6.6L8.5 2.5Z"
        className="fill-signal"
      />
      <path
        d="M15 11.5L15.8 13.7L18 14.5L15.8 15.3L15 17.5L14.2 15.3L12 14.5L14.2 13.7L15 11.5Z"
        className="fill-signal/70"
      />
    </svg>
  );
}

function SalesforceIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        d="M9.6 6.2a4.3 4.3 0 0 1 7.3 1.7 3.4 3.4 0 0 1 4.1 3.3 3.5 3.5 0 0 1-3.3 3.5H17a2.8 2.8 0 0 1-4.8 1.5 3.1 3.1 0 0 1-4.9-.5A3.6 3.6 0 0 1 3 12.2a3.6 3.6 0 0 1 3-3.5 3.9 3.9 0 0 1 3.6-2.5Z"
        className="fill-sky-500"
      />
    </svg>
  );
}

function IntercomIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <rect
        x="3.5"
        y="3.5"
        width="17"
        height="17"
        rx="4"
        className="fill-slate-900 dark:fill-slate-100"
      />
      <rect
        x="7"
        y="7.5"
        width="1.6"
        height="6.5"
        rx="0.8"
        className="fill-white dark:fill-slate-900"
      />
      <rect
        x="9.9"
        y="6.2"
        width="1.6"
        height="8.4"
        rx="0.8"
        className="fill-white dark:fill-slate-900"
      />
      <rect
        x="12.8"
        y="6.2"
        width="1.6"
        height="8.4"
        rx="0.8"
        className="fill-white dark:fill-slate-900"
      />
      <rect
        x="15.7"
        y="7.5"
        width="1.6"
        height="6.5"
        rx="0.8"
        className="fill-white dark:fill-slate-900"
      />
      <path
        d="M7.5 16.2c2.5 1.7 6.5 1.7 9 0"
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
        className="stroke-white dark:stroke-slate-900"
      />
    </svg>
  );
}

function SegmentIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M6.5 9.2A6.5 6.5 0 0 1 17.6 7"
        strokeWidth="2.1"
        strokeLinecap="round"
        className="stroke-signal"
      />
      <path
        d="M5 12h14"
        strokeWidth="2.1"
        strokeLinecap="round"
        className="stroke-signal"
      />
      <path
        d="M17.5 14.8A6.5 6.5 0 0 1 6.4 17"
        strokeWidth="2.1"
        strokeLinecap="round"
        className="stroke-signal"
      />
    </svg>
  );
}

function SnowflakeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M12 3.5v17M4.6 7.8l14.8 8.4M19.4 7.8L4.6 16.2"
        strokeWidth="1.7"
        strokeLinecap="round"
        className="stroke-sky-500"
      />
      <path
        d="M10 5.5L12 7l2-1.5M10 18.5L12 17l2 1.5M6.2 10.6L7.4 8.5 5 8.1M17.8 13.4l-1.2 2.1 2.4.4M17.8 10.6l-1.2-2.1 2.4-.4M6.2 13.4l1.2 2.1-2.4.4"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-sky-500"
      />
    </svg>
  );
}

function MailchimpIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" className="fill-amber-300" />
      <path
        d="M8.4 12.2a3.6 3.6 0 0 1 7.2 0v2.1a3.6 3.6 0 0 1-7.2 0v-2.1Z"
        className="fill-slate-900"
      />
      <path
        d="M9.4 9.1c1.1-1.2 4.3-1.4 5.7-.3l1-.7c-.4 1.3-1.2 2.2-2.5 2.4h-3.6c-.5 0-.8-.7-.6-1.4Z"
        className="fill-slate-800"
      />
      <circle cx="10.7" cy="12.6" r="0.7" className="fill-amber-200" />
      <circle cx="13.4" cy="12.6" r="0.7" className="fill-amber-200" />
    </svg>
  );
}

function SlackIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <rect x="9.3" y="4" width="2.2" height="5.5" rx="1.1" className="fill-sky-500" />
      <circle cx="6.8" cy="8.4" r="1.1" className="fill-sky-500" />
      <rect x="4" y="9.3" width="5.5" height="2.2" rx="1.1" className="fill-sky-500" />
      <rect x="12.5" y="4" width="2.2" height="5.5" rx="1.1" className="fill-signal/70" />
      <circle cx="17.2" cy="8.4" r="1.1" className="fill-signal/70" />
      <rect x="14.5" y="9.3" width="5.5" height="2.2" rx="1.1" className="fill-signal/70" />
      <rect x="12.5" y="14.5" width="2.2" height="5.5" rx="1.1" className="fill-amber-400" />
      <circle cx="17.2" cy="15.6" r="1.1" className="fill-amber-400" />
      <rect x="14.5" y="12.5" width="5.5" height="2.2" rx="1.1" className="fill-amber-400" />
      <rect x="9.3" y="14.5" width="2.2" height="5.5" rx="1.1" className="fill-rose-500" />
      <circle cx="6.8" cy="15.6" r="1.1" className="fill-rose-500" />
      <rect x="4" y="12.5" width="5.5" height="2.2" rx="1.1" className="fill-rose-500" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3.2" className="fill-blue-600" />
      <circle cx="8.3" cy="8.5" r="1.15" className="fill-white" />
      <rect x="7.3" y="10.7" width="2" height="5.8" rx="0.4" className="fill-white" />
      <path
        d="M11.1 10.7H13v.9a2.5 2.5 0 0 1 2.2-1.1c1.7 0 2.5 1.1 2.5 3v3h-2v-2.7c0-.9-.4-1.4-1.1-1.4-.8 0-1.4.6-1.4 1.5v2.6h-2v-5.8Z"
        className="fill-white"
      />
    </svg>
  );
}

function HubSpotIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
      <circle cx="14.5" cy="12" r="3" strokeWidth="2.1" className="stroke-orange-500" />
      <circle cx="14.5" cy="5.6" r="1.6" className="fill-orange-500" />
      <circle cx="18.6" cy="16.5" r="1.4" className="fill-orange-500" />
      <circle cx="6.2" cy="15.5" r="2.2" className="fill-orange-500" />
      <path
        d="M14.5 9V6.8M16.5 14l1.5 1.8M11.7 13.1l-4 1.8"
        strokeWidth="1.9"
        strokeLinecap="round"
        className="stroke-orange-500"
      />
    </svg>
  );
}

function ContactAvatar({
  bgClass,
  shirtClass,
  hairClass,
}: {
  bgClass: string;
  shirtClass: string;
  hairClass: string;
}) {
  return (
    <svg viewBox="0 0 32 32" className="h-5 w-5 shrink-0 rounded-full" aria-hidden="true">
      <circle cx="16" cy="16" r="16" className={bgClass} />
      <path d="M7 30c0-5 4-8.5 9-8.5s9 3.5 9 8.5" className={shirtClass} />
      <circle cx="16" cy="13.5" r="5" className="fill-amber-200 dark:fill-amber-300" />
      <path
        d="M10.5 13c0-3.3 2.4-5.6 5.5-5.6s5.5 2.3 5.5 5.6c-1.4-1.3-3-1.8-5.5-1.8s-4.1.5-5.5 1.8Z"
        className={hairClass}
      />
    </svg>
  );
}

const DEFAULT_NAV_LINKS: NavLinkItem[] = [
  { label: "How it works", href: "#how" },
  { label: "Developers", href: "#developers" },
  { label: "Proof", href: "#proof" },
  { label: "Trust", href: "/trust" },
];

const DEFAULT_SOURCES: PipelineNode[] = [
  {
    id: "salesforce",
    name: "Salesforce",
    role: "source",
    status: "Synced 1m ago",
    category: "CRM records",
    icon: <SalesforceIcon />,
  },
  {
    id: "intercom",
    name: "Intercom",
    role: "source",
    status: "Live stream",
    category: "Support threads",
    icon: <IntercomIcon />,
  },
  {
    id: "segment",
    name: "Segment",
    role: "source",
    status: "Live events",
    category: "Product telemetry",
    icon: <SegmentIcon />,
  },
  {
    id: "snowflake",
    name: "Snowflake",
    role: "source",
    status: "18 ms query",
    category: "Cloud warehouse",
    icon: <SnowflakeIcon />,
  },
  {
    id: "mailchimp",
    name: "Mailchimp",
    role: "source",
    status: "Synced 4m ago",
    category: "Lifecycle email",
    icon: <MailchimpIcon />,
  },
];

const DEFAULT_DESTINATIONS: PipelineNode[] = [
  {
    id: "slack",
    name: "Slack",
    role: "destination",
    status: "Alerts active",
    category: "Team channels",
    icon: <SlackIcon />,
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    role: "destination",
    status: "Audience sync",
    category: "Matched accounts",
    icon: <LinkedInIcon />,
  },
  {
    id: "hubspot",
    name: "HubSpot",
    role: "destination",
    status: "Two-way sync",
    category: "Marketing automation",
    icon: <HubSpotIcon />,
  },
  {
    id: "salesforce-dest",
    name: "Salesforce",
    role: "destination",
    status: "Field writeback",
    category: "Owner routing",
    icon: <SalesforceIcon />,
  },
];

const DEFAULT_PRESETS: QueryPreset[] = [
  {
    id: "inactive-contacts",
    label: "Inactive contacts",
    segments: [
      { text: "Show me a " },
      { text: "list of contacts", bold: true },
      { text: " that " },
      { text: "haven't signed in", bold: true },
      { text: " in the last 10 days" },
    ],
    activeSourceIds: ["salesforce", "intercom", "segment", "snowflake", "mailchimp"],
    activeDestinationIds: ["slack", "hubspot", "salesforce-dest"],
    contacts: [
      {
        id: "courtney",
        name: "Courtney H.",
        company: "Northwind",
        lastSeen: "12d ago",
        avatar: (
          <ContactAvatar
            bgClass="fill-amber-100 dark:fill-amber-950"
            shirtClass="fill-signal"
            hairClass="fill-slate-800"
          />
        ),
      },
      {
        id: "savannah",
        name: "Savannah N.",
        company: "Verve Labs",
        lastSeen: "14d ago",
        avatar: (
          <ContactAvatar
            bgClass="fill-sky-100 dark:fill-sky-950"
            shirtClass="fill-indigo-600"
            hairClass="fill-slate-700"
          />
        ),
      },
      {
        id: "floyd",
        name: "Floyd M.",
        company: "Boreal",
        lastSeen: "11d ago",
        avatar: (
          <ContactAvatar
            bgClass="fill-rose-100 dark:fill-rose-950"
            shirtClass="fill-slate-700"
            hairClass="fill-slate-900"
          />
        ),
      },
      {
        id: "theresa",
        name: "Theresa W.",
        company: "Lumen",
        lastSeen: "15d ago",
        dimmed: true,
        avatar: (
          <ContactAvatar
            bgClass="fill-violet-100 dark:fill-violet-950"
            shirtClass="fill-stamp"
            hairClass="fill-slate-800"
          />
        ),
      },
      {
        id: "devon",
        name: "Devon L.",
        company: "Redwood",
        lastSeen: "16d ago",
        dimmed: true,
        avatar: (
          <ContactAvatar
            bgClass="fill-brand-soft"
            shirtClass="fill-amber-700"
            hairClass="fill-slate-900"
          />
        ),
      },
    ],
  },
  {
    id: "expansion-signals",
    label: "Expansion accounts",
    segments: [
      { text: "Find " },
      { text: "champion contacts", bold: true },
      { text: " with " },
      { text: "weekly usage over 85%", bold: true },
      { text: " on seat-capped plans" },
    ],
    activeSourceIds: ["segment", "snowflake", "salesforce"],
    activeDestinationIds: ["slack", "linkedin", "salesforce-dest"],
    contacts: [
      {
        id: "marcus",
        name: "Marcus V.",
        company: "Lattice",
        lastSeen: "94% seats",
        avatar: (
          <ContactAvatar
            bgClass="fill-sky-100 dark:fill-sky-950"
            shirtClass="fill-sky-700"
            hairClass="fill-slate-900"
          />
        ),
      },
      {
        id: "elena",
        name: "Elena R.",
        company: "Quarry",
        lastSeen: "91% seats",
        avatar: (
          <ContactAvatar
            bgClass="fill-amber-100 dark:fill-amber-950"
            shirtClass="fill-violet-600"
            hairClass="fill-slate-800"
          />
        ),
      },
      {
        id: "priya",
        name: "Priya K.",
        company: "Arbor",
        lastSeen: "88% seats",
        avatar: (
          <ContactAvatar
            bgClass="fill-brand-soft"
            shirtClass="fill-slate-800"
            hairClass="fill-slate-900"
          />
        ),
      },
      {
        id: "daniel",
        name: "Daniel C.",
        company: "Signalworks",
        lastSeen: "87% seats",
        dimmed: true,
        avatar: (
          <ContactAvatar
            bgClass="fill-indigo-100 dark:fill-indigo-950"
            shirtClass="fill-stamp"
            hairClass="fill-slate-800"
          />
        ),
      },
      {
        id: "hannah",
        name: "Hannah B.",
        company: "Trellis",
        lastSeen: "86% seats",
        dimmed: true,
        avatar: (
          <ContactAvatar
            bgClass="fill-rose-100 dark:fill-rose-950"
            shirtClass="fill-rose-600"
            hairClass="fill-slate-700"
          />
        ),
      },
    ],
  },
  {
    id: "stalled-renewals",
    label: "Stalled renewals",
    segments: [
      { text: "Surface " },
      { text: "renewal owners", bold: true },
      { text: " with " },
      { text: "no reply in 14 days", bold: true },
      { text: " before Q4 close" },
    ],
    activeSourceIds: ["salesforce", "intercom", "mailchimp"],
    activeDestinationIds: ["slack", "hubspot", "linkedin"],
    contacts: [
      {
        id: "jordan",
        name: "Jordan T.",
        company: "Cinder",
        lastSeen: "14d quiet",
        avatar: (
          <ContactAvatar
            bgClass="fill-violet-100 dark:fill-violet-950"
            shirtClass="fill-indigo-700"
            hairClass="fill-slate-900"
          />
        ),
      },
      {
        id: "nadia",
        name: "Nadia P.",
        company: "Marrow",
        lastSeen: "16d quiet",
        avatar: (
          <ContactAvatar
            bgClass="fill-brand-soft"
            shirtClass="fill-brand-hover"
            hairClass="fill-slate-800"
          />
        ),
      },
      {
        id: "lucas",
        name: "Lucas G.",
        company: "Kestrel",
        lastSeen: "15d quiet",
        avatar: (
          <ContactAvatar
            bgClass="fill-amber-100 dark:fill-amber-950"
            shirtClass="fill-slate-700"
            hairClass="fill-slate-800"
          />
        ),
      },
      {
        id: "rachel",
        name: "Rachel S.",
        company: "Foundry",
        lastSeen: "18d quiet",
        dimmed: true,
        avatar: (
          <ContactAvatar
            bgClass="fill-sky-100 dark:fill-sky-950"
            shirtClass="fill-blue-600"
            hairClass="fill-slate-700"
          />
        ),
      },
      {
        id: "owen",
        name: "Owen M.",
        company: "Harbor",
        lastSeen: "19d quiet",
        dimmed: true,
        avatar: (
          <ContactAvatar
            bgClass="fill-rose-100 dark:fill-rose-950"
            shirtClass="fill-amber-600"
            hairClass="fill-slate-900"
          />
        ),
      },
    ],
  },
];

const DEFAULT_PARTNERS: PartnerLogo[] = [
  {
    id: "bessemer",
    name: "Bessemer Venture Partners",
    logo: (
      <svg viewBox="0 0 120 32" className="h-8 w-auto" role="img" aria-label="Bessemer Venture Partners">
        <path
          d="M6 6l8-3v23l-8 3V6Zm10 3l7-2.5v17L16 26V9Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <text x="29" y="12" fill="currentColor" fontSize="8.5" fontWeight="600" fontFamily="sans-serif">
          Bessemer
        </text>
        <text x="29" y="20" fill="currentColor" fontSize="8.5" fontWeight="500" fontFamily="sans-serif">
          Venture
        </text>
        <text x="29" y="28" fill="currentColor" fontSize="8.5" fontWeight="500" fontFamily="sans-serif">
          Partners
        </text>
      </svg>
    ),
  },
  {
    id: "f7",
    name: "f7 ventures",
    logo: (
      <svg viewBox="0 0 96 28" className="h-6 w-auto" role="img" aria-label="f7 ventures">
        <text
          x="4"
          y="21"
          fill="currentColor"
          fontSize="19"
          fontStyle="italic"
          fontWeight="600"
          fontFamily="Georgia, serif"
        >
          f7
        </text>
        <text
          x="27"
          y="20"
          fill="currentColor"
          fontSize="12"
          fontWeight="500"
          fontFamily="sans-serif"
          letterSpacing="-0.2"
        >
          ventures
        </text>
      </svg>
    ),
  },
  {
    id: "outreach",
    name: "Outreach",
    logo: (
      <svg viewBox="0 0 104 28" className="h-6 w-auto" role="img" aria-label="Outreach">
        <circle cx="12" cy="14" r="6.5" fill="currentColor" opacity="0.85" />
        <circle cx="12" cy="14" r="2.6" className="fill-background" />
        <text x="24" y="19" fill="currentColor" fontSize="14.5" fontWeight="700" fontFamily="sans-serif" letterSpacing="-0.3">
          Outreach
        </text>
      </svg>
    ),
  },
  {
    id: "okta",
    name: "okta",
    logo: (
      <svg viewBox="0 0 74 28" className="h-6 w-auto" role="img" aria-label="okta">
        <circle
          cx="12"
          cy="14"
          r="5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeDasharray="2.2 1.4"
        />
        <text x="23" y="19" fill="currentColor" fontSize="16" fontWeight="700" fontFamily="sans-serif" letterSpacing="-0.4">
          okta
        </text>
      </svg>
    ),
  },
  {
    id: "google",
    name: "Google",
    logo: (
      <svg viewBox="0 0 82 28" className="h-6 w-auto" role="img" aria-label="Google">
        <text x="4" y="20" fill="currentColor" fontSize="17" fontWeight="600" fontFamily="sans-serif" letterSpacing="-0.4">
          Google
        </text>
      </svg>
    ),
  },
  {
    id: "rippling",
    name: "RIPPLING",
    logo: (
      <svg viewBox="0 0 112 28" className="h-6 w-auto" role="img" aria-label="RIPPLING">
        <path
          d="M5 9c2 2 2 8 0 10M9.5 9c2 2 2 8 0 10M14 9c2 2 2 8 0 10"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <text x="23" y="18.5" fill="currentColor" fontSize="12.5" fontWeight="700" fontFamily="sans-serif" letterSpacing="1.1">
          RIPPLING
        </text>
      </svg>
    ),
  },
  {
    id: "redpanda",
    name: "Redpanda",
    logo: (
      <svg viewBox="0 0 104 28" className="h-6 w-auto" role="img" aria-label="Redpanda">
        <text x="4" y="19.5" fill="currentColor" fontSize="15.5" fontWeight="700" fontFamily="sans-serif" letterSpacing="-0.4">
          Redpanda
        </text>
      </svg>
    ),
  },
];

interface PathSpec {
  id: string;
  d: string;
  nodeIds: string[];
  side: "left" | "right";
}

const LEFT_PATH_SPECS: PathSpec[] = [
  {
    id: "left-top",
    d: "M 0 44 L 164 44 Q 178 44 188 54 L 284 150 Q 294 160 308 160 L 315 160",
    nodeIds: ["salesforce", "intercom"],
    side: "left",
  },
  {
    id: "left-mid",
    d: "M 0 160 L 315 160",
    nodeIds: ["segment"],
    side: "left",
  },
  {
    id: "left-bottom",
    d: "M 0 276 L 164 276 Q 178 276 188 266 L 284 170 Q 294 160 308 160 L 315 160",
    nodeIds: ["mailchimp", "snowflake"],
    side: "left",
  },
];

const CENTER_BRIDGE_LEFT = "M 315 160 L 408 160";
const CENTER_BRIDGE_RIGHT = "M 792 160 L 885 160";

const RIGHT_PATH_SPECS: PathSpec[] = [
  {
    id: "right-1",
    d: "M 885 160 L 936 160 Q 956 160 956 140 L 956 60 Q 956 40 976 40 L 1200 40",
    nodeIds: ["slack"],
    side: "right",
  },
  {
    id: "right-2",
    d: "M 885 160 L 936 160 Q 956 160 956 140 L 956 136 Q 956 120 972 120 L 1200 120",
    nodeIds: ["linkedin"],
    side: "right",
  },
  {
    id: "right-3",
    d: "M 885 160 L 936 160 Q 956 160 956 180 L 956 184 Q 956 200 972 200 L 1200 200",
    nodeIds: ["hubspot"],
    side: "right",
  },
  {
    id: "right-4",
    d: "M 885 160 L 936 160 Q 956 160 956 180 L 956 260 Q 956 280 976 280 L 1200 280",
    nodeIds: ["salesforce-dest"],
    side: "right",
  },
];

const LEFT_COORDS: Record<string, { left: string; top: string }> = {
  salesforce: { left: "11%", top: "13.75%" },
  intercom: { left: "19.67%", top: "31.875%" },
  segment: { left: "15.33%", top: "50%" },
  snowflake: { left: "19.67%", top: "68.125%" },
  mailchimp: { left: "11%", top: "86.25%" },
};

const RIGHT_COORDS: Record<string, { left: string; top: string }> = {
  slack: { left: "87%", top: "12.5%" },
  linkedin: { left: "87%", top: "37.5%" },
  hubspot: { left: "87%", top: "62.5%" },
  "salesforce-dest": { left: "87%", top: "87.5%" },
};

function PipelineTrack({
  d,
  highlighted,
  animatePulses,
  dashArray = "28 240",
  dashSpan = 268,
  duration = 2.7,
}: {
  d: string;
  highlighted: boolean;
  animatePulses: boolean;
  dashArray?: string;
  dashSpan?: number;
  duration?: number;
}) {
  return (
    <g>
      <path
        d={d}
        fill="none"
        vectorEffect="non-scaling-stroke"
        strokeWidth={highlighted ? "1.25" : "1"}
        className={cn(
          "transition-colors duration-300",
          highlighted ? "stroke-foreground/30" : "stroke-border"
        )}
      />
      {animatePulses && highlighted && (
        <motion.path
          d={d}
          fill="none"
          vectorEffect="non-scaling-stroke"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={dashArray}
          initial={{ strokeDashoffset: dashSpan }}
          animate={{ strokeDashoffset: 0 }}
          transition={{
            duration,
            repeat: Infinity,
            ease: "linear",
          }}
          className="stroke-signal/70"
        />
      )}
    </g>
  );
}

/**
 * Full-width SaaS RevOps hero block with interactive data-flow SVG pipelines,
 * a live preset query preview card, and a monochrome partner logo strip.
 */
export function RevopsPipelineHero({
  brandName = "Signal",
  navLinks = DEFAULT_NAV_LINKS,
  signInLabel = "Sign in",
  signInHref = TWENTY_FIRST_REFERRAL_URL,
  bookDemoLabel = "Book a demo",
  bookDemoHref = TWENTY_FIRST_REFERRAL_URL,
  hideCopy = false,
  headline = "Data pipelines built for RevOps",
  subtitle = "Connect sources, query live accounts, and sync updates to every tool.",
  ctaLabel = "Book a demo",
  ctaHref = TWENTY_FIRST_REFERRAL_URL,
  secondaryCtaLabel,
  secondaryCtaHref,
  eyebrow,
  connectLabel = "Connect",
  syncLabel = "Sync",
  presets = DEFAULT_PRESETS,
  defaultPresetId,
  sources = DEFAULT_SOURCES,
  destinations = DEFAULT_DESTINATIONS,
  backedByLabel = "Backed by teams at",
  partners = DEFAULT_PARTNERS,
  showNavbar = true,
  showPartnerStrip = true,
  animatePulses = true,
  onBookDemo,
  onSignIn,
  onPresetChange,
  onNodeSelect,
  className,
}: RevopsPipelineHeroProps) {
  const safePresets = presets.length > 0 ? presets : DEFAULT_PRESETS;
  const [activePresetId, setActivePresetId] = React.useState<string>(
    defaultPresetId || safePresets[0].id
  );
  const [presetMenuOpen, setPresetMenuOpen] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [hoveredNodeId, setHoveredNodeId] = React.useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(null);
  const [hoveredStage, setHoveredStage] = React.useState<"connect" | "sync" | null>(null);

  React.useEffect(() => {
    if (defaultPresetId && safePresets.some((p) => p.id === defaultPresetId)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync to a changed default preset prop
      setActivePresetId(defaultPresetId);
    }
  }, [defaultPresetId, safePresets]);

  const activePreset =
    safePresets.find((preset) => preset.id === activePresetId) ?? safePresets[0];

  const allNodes = React.useMemo(
    () => [...sources, ...destinations],
    [sources, destinations]
  );

  const focusedNodeId = hoveredNodeId ?? selectedNodeId;
  const focusedNode = React.useMemo(
    () => allNodes.find((node) => node.id === focusedNodeId) ?? null,
    [allNodes, focusedNodeId]
  );

  const handleSelectPreset = (preset: QueryPreset) => {
    setActivePresetId(preset.id);
    setPresetMenuOpen(false);
    onPresetChange?.(preset);
  };

  const handleCyclePreset = () => {
    const idx = safePresets.findIndex((p) => p.id === activePreset.id);
    const next = safePresets[(idx + 1) % safePresets.length];
    handleSelectPreset(next);
  };

  // Cycle the example queries on its own (nobody should have to click the 1/3 control to see the others).
  const cycleRef = React.useRef(handleCyclePreset);
  React.useEffect(() => {
    cycleRef.current = handleCyclePreset;
  });
  React.useEffect(() => {
    if (presetMenuOpen || safePresets.length < 2) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => cycleRef.current(), 6000);
    return () => clearInterval(t);
  }, [presetMenuOpen, safePresets.length, activePresetId]);

  const handleNodeClick = (node: PipelineNode) => {
    const nextId = selectedNodeId === node.id ? null : node.id;
    setSelectedNodeId(nextId);
    onNodeSelect?.(nextId ? node : null);
  };

  const isPathHighlighted = (spec: PathSpec): boolean => {
    if (hoveredStage === "connect") return spec.side === "left";
    if (hoveredStage === "sync") return spec.side === "right";
    if (focusedNodeId) return spec.nodeIds.includes(focusedNodeId);
    if (spec.side === "left") {
      return spec.nodeIds.some((id) => activePreset.activeSourceIds.includes(id));
    }
    return spec.nodeIds.some((id) => activePreset.activeDestinationIds.includes(id));
  };

  const isNodeActive = (node: PipelineNode): boolean => {
    if (hoveredStage === "connect" && node.role === "source") return true;
    if (hoveredStage === "sync" && node.role === "destination") return true;
    if (focusedNodeId === node.id) return true;
    if (node.role === "source") return activePreset.activeSourceIds.includes(node.id);
    return activePreset.activeDestinationIds.includes(node.id);
  };

  const isExternalHref = (href: string) => href.startsWith("http");

  const handleDemoAction = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onBookDemo) {
      e.preventDefault();
      onBookDemo();
    }
  };

  const handleSignInAction = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onSignIn) {
      e.preventDefault();
      onSignIn();
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="RevOps data pipeline hero"
        className={cn(
          "relative w-full overflow-x-clip bg-background text-foreground",
          className
        )}
      >
        {/* Subtle decorative corner architectural hairlines matching the top frame */}
        <svg
          viewBox="0 0 1440 280"
          fill="none"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 top-0 h-56 w-full text-border/55"
          aria-hidden="true"
        >
          <path
            d="M 0 198 L 368 198 Q 392 198 392 174 L 392 0"
            stroke="currentColor"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M 852 0 L 852 54 Q 852 78 876 78 L 1168 78 Q 1192 78 1192 102 L 1192 132 Q 1192 156 1216 156 L 1440 156"
            stroke="currentColor"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Top Navigation Bar */}
        {showNavbar && (
          <header className="relative z-30 mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <a
              href={ctaHref}
              target={isExternalHref(ctaHref) ? "_blank" : undefined}
              rel={isExternalHref(ctaHref) ? "noopener noreferrer" : undefined}
              onClick={handleDemoAction}
              className="inline-flex items-center gap-2 rounded-md text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <SignalLogoMark />
              <span className="text-[15px] font-bold tracking-tight">{brandName}</span>
            </a>

            <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
              {navLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {item.hasSparkle && <SparkleGlyph className="h-3.5 w-3.5" />}
                  <span>{item.label}</span>
                </a>
              ))}
            </nav>

            <div className="hidden items-center gap-4 md:flex">
              <a
                href={signInHref}
                target={isExternalHref(signInHref) ? "_blank" : undefined}
                rel={isExternalHref(signInHref) ? "noopener noreferrer" : undefined}
                onClick={handleSignInAction}
                className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {signInLabel}
              </a>
              <a
                href={bookDemoHref}
                target={isExternalHref(bookDemoHref) ? "_blank" : undefined}
                rel={isExternalHref(bookDemoHref) ? "noopener noreferrer" : undefined}
                onClick={handleDemoAction}
                className="inline-flex items-center justify-center rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {bookDemoLabel}
              </a>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </header>
        )}

        {/* Mobile Menu Drawer */}
        {showNavbar && mobileMenuOpen && (
          <div className="relative z-30 mx-4 mb-4 rounded-xl border border-border bg-card p-4 shadow-md md:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
              {navLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {item.hasSparkle && <SparkleGlyph className="h-3.5 w-3.5" />}
                  <span>{item.label}</span>
                </a>
              ))}
              <div className="mt-2 flex items-center gap-2 border-t border-border pt-3">
                <a
                  href={signInHref}
                  target={isExternalHref(signInHref) ? "_blank" : undefined}
                  rel={isExternalHref(signInHref) ? "noopener noreferrer" : undefined}
                  onClick={handleSignInAction}
                  className="flex-1 rounded-lg border border-border px-3 py-2 text-center text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {signInLabel}
                </a>
                <a
                  href={bookDemoHref}
                  target={isExternalHref(bookDemoHref) ? "_blank" : undefined}
                  rel={isExternalHref(bookDemoHref) ? "noopener noreferrer" : undefined}
                  onClick={handleDemoAction}
                  className="flex-1 rounded-lg bg-primary px-3 py-2 text-center text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {bookDemoLabel}
                </a>
              </div>
            </nav>
          </div>
        )}

        {/* Hero Copy and Primary CTA */}
        {!hideCopy && (
        <div className="relative z-10 mx-auto max-w-4xl px-4 pt-8 text-center sm:px-6 lg:pt-10">
          {eyebrow && <div className="mb-5 flex justify-center">{eyebrow}</div>}
          <h1 className="font-display mx-auto max-w-3xl text-[44px] leading-[1.02] text-foreground text-balance sm:text-6xl lg:text-[76px] lg:leading-[0.98]">
            {headline}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:text-[17px]">
            {subtitle}
          </p>
          <div className="mt-6 flex items-center justify-center">
            <a
              href={ctaHref}
              target={isExternalHref(ctaHref) ? "_blank" : undefined}
              rel={isExternalHref(ctaHref) ? "noopener noreferrer" : undefined}
              onClick={handleDemoAction}
              className="inline-flex items-center justify-center rounded-[3px] bg-signal px-6 py-2.5 text-sm font-medium text-white shadow-sm sm:h-12 transition-colors hover:bg-signal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-sm"
            >
              {ctaLabel}
            </a>
            {secondaryCtaLabel && secondaryCtaHref && (
              <a
                href={secondaryCtaHref}
                className="ml-2 inline-flex items-center justify-center rounded-[3px] border border-border bg-card px-6 py-2.5 text-sm font-medium sm:h-12 text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              >
                {secondaryCtaLabel}
              </a>
            )}
          </div>
        </div>
        )}

        {/* Desktop Interactive SVG Pipeline Diagram */}
        <div
          className="relative mx-auto mt-10 hidden h-[320px] w-full max-w-screen-2xl lg:block"
          aria-label="Interactive RevOps data pipeline diagram"
        >
          <svg
            viewBox="0 0 1200 320"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]"
            aria-hidden="true"
          >
            {LEFT_PATH_SPECS.map((spec) => (
              <PipelineTrack
                key={spec.id}
                d={spec.d}
                highlighted={isPathHighlighted(spec)}
                animatePulses={animatePulses}
              />
            ))}

            <PipelineTrack
              d={CENTER_BRIDGE_LEFT}
              highlighted={true}
              animatePulses={animatePulses}
              dashArray="20 96"
              dashSpan={116}
              duration={1.6}
            />

            <PipelineTrack
              d={CENTER_BRIDGE_RIGHT}
              highlighted={true}
              animatePulses={animatePulses}
              dashArray="20 96"
              dashSpan={116}
              duration={1.6}
            />

            {RIGHT_PATH_SPECS.map((spec) => (
              <PipelineTrack
                key={spec.id}
                d={spec.d}
                highlighted={isPathHighlighted(spec)}
                animatePulses={animatePulses}
                duration={2.9}
              />
            ))}
          </svg>

          {/* Left 5 Circular Source Nodes */}
          {sources.slice(0, 5).map((node) => {
            const coord = LEFT_COORDS[node.id] ?? { left: "15%", top: "50%" };
            const active = isNodeActive(node);
            const selected = selectedNodeId === node.id;
            return (
              <button
                key={node.id}
                type="button"
                aria-pressed={selected}
                aria-label={`${node.name} source, ${node.status}`}
                onClick={() => handleNodeClick(node)}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                style={{ left: coord.left, top: coord.top }}
                className={cn(
                  "group absolute z-20 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-card shadow-sm transition-shadow transition-colors duration-200 hover:border-foreground/30 hover:shadow-md active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary ring-2 ring-primary/25"
                    : active
                      ? "border-border opacity-100"
                      : "border-border opacity-55 hover:opacity-100"
                )}
              >
                {node.icon}
              </button>
            );
          })}

          {/* Connect Pill Node */}
          <button
            type="button"
            onMouseEnter={() => setHoveredStage("connect")}
            onMouseLeave={() => setHoveredStage(null)}
            onClick={() =>
              setHoveredStage((prev) => (prev === "connect" ? null : "connect"))
            }
            aria-label={`${connectLabel} pipeline stage`}
            style={{ left: "26.25%", top: "50%" }}
            className="absolute z-20 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full bg-foreground px-3 py-1.5 text-xs font-medium text-background shadow-sm transition-opacity transition-transform duration-150 hover:opacity-90 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-background/15">
              <Plug className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            <span>{connectLabel}</span>
          </button>

          {/* Center Query & Results Preview Card */}
          <div
            style={{ left: "34%", width: "32%", top: "44px", height: "220px" }}
            className="absolute z-10 rounded-2xl border border-border bg-card shadow-[0_12px_36px_-18px_rgb(9_9_11/0.14)]"
          >
            {/* Subtle top inset header zone */}
            <div className="flex h-full flex-col justify-between overflow-hidden rounded-2xl px-4 pb-5 pt-3.5">
              <div className="mx-auto h-1.5 w-14 rounded-full bg-muted/70" aria-hidden="true" />

              {/* Contact Result Pills */}
              <div
                aria-live="polite"
                className="relative z-10 mt-12 flex flex-col items-center gap-2.5"
              >
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {activePreset.contacts.slice(0, 3).map((contact) => (
                    <div
                      key={contact.id}
                      className="inline-flex items-center gap-2 rounded-lg border border-border bg-background/95 px-2.5 py-1.5 text-xs font-medium text-foreground shadow-sm"
                    >
                      {contact.avatar}
                      <span className="whitespace-nowrap">{contact.name}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 opacity-90">
                  {activePreset.contacts.slice(3, 5).map((contact) => (
                    <div
                      key={contact.id}
                      className="inline-flex items-center gap-2 rounded-lg border border-border/80 bg-background/80 px-2.5 py-1.5 text-xs font-medium text-muted-foreground shadow-xs"
                    >
                      {contact.avatar}
                      <span className="whitespace-nowrap">{contact.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="h-2" aria-hidden="true" />
            </div>

            {/* Concentric Sonar Ripples Radiating from Bottom Center */}
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
              aria-hidden="true"
            >
              <div className="absolute bottom-0 left-1/2 h-16 w-16 -translate-x-1/2 translate-y-1/2 rounded-full border border-border/80 bg-muted/35" />
              <div className="absolute bottom-0 left-1/2 h-28 w-28 -translate-x-1/2 translate-y-1/2 rounded-full border border-border/65" />
              <div className="absolute bottom-0 left-1/2 h-40 w-40 -translate-x-1/2 translate-y-1/2 rounded-full border border-border/50" />
              <div className="absolute bottom-0 left-1/2 h-52 w-52 -translate-x-1/2 translate-y-1/2 rounded-full border border-border/35" />
            </div>

            {/* Floating Prompt Bar + Preset Query Switcher */}
            <div className="absolute left-1/2 top-[28px] z-30 w-[116%] max-w-xl -translate-x-1/2">
              <div className="relative flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 shadow-[0_10px_28px_-10px_rgb(9_9_11/0.16)]">
                <button
                  type="button"
                  onClick={handleCyclePreset}
                  title="Switch sample query"
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md text-left text-[12px] leading-snug text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring xl:text-[12.5px]"
                >
                  <SparkleGlyph />
                  <span className="truncate">
                    {activePreset.segments.map((segment, index) => (
                      <span
                        key={index}
                        className={
                          segment.bold
                            ? "font-semibold text-foreground"
                            : "font-normal text-muted-foreground"
                        }
                      >
                        {segment.text}
                      </span>
                    ))}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPresetMenuOpen((open) => !open)}
                  aria-haspopup="listbox"
                  aria-expanded={presetMenuOpen}
                  aria-label={`${safePresets.findIndex((p) => p.id === activePreset.id) + 1}/${safePresets.length} choose query preset`}
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-border/80 bg-muted/60 px-1.5 text-[11px] font-medium text-muted-foreground tabular-nums transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>
                    {safePresets.findIndex((p) => p.id === activePreset.id) + 1}/{safePresets.length}
                  </span>
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                </button>

                {presetMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Pipeline query presets"
                    className="absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
                  >
                    {safePresets.map((preset) => {
                      const isCurrent = preset.id === activePreset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          role="option"
                          aria-selected={isCurrent}
                          onClick={() => handleSelectPreset(preset)}
                          className={cn(
                            "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            isCurrent
                              ? "bg-muted font-medium text-foreground"
                              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                          )}
                        >
                          <span>{preset.label}</span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {preset.contacts.length} hits
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Central Bottom Database Badge */}
            <div className="absolute bottom-0 left-1/2 z-20 flex h-11 w-11 -translate-x-1/2 translate-y-1/2 items-center justify-center rounded-full border border-border bg-card shadow-md">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-background">
                <Database className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>

            {/* Active Node Inspection Pill */}
            {focusedNode && (
              <div
                aria-live="polite"
                className="absolute -bottom-11 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium text-foreground shadow-sm"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-good" aria-hidden="true" />
                <span>{focusedNode.name}</span>
                <span className="text-muted-foreground">{focusedNode.category}</span>
                <span className="text-muted-foreground tabular-nums">{focusedNode.status}</span>
              </div>
            )}
          </div>

          {/* Sync Pill Node */}
          <button
            type="button"
            onMouseEnter={() => setHoveredStage("sync")}
            onMouseLeave={() => setHoveredStage(null)}
            onClick={() => setHoveredStage((prev) => (prev === "sync" ? null : "sync"))}
            aria-label={`${syncLabel} pipeline stage`}
            style={{ left: "73.75%", top: "50%" }}
            className="absolute z-20 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full bg-foreground px-3 py-1.5 text-xs font-medium text-background shadow-sm transition-opacity transition-transform duration-150 hover:opacity-90 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-background/15">
              <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            <span>{syncLabel}</span>
          </button>

          {/* Right 4 Circular Destination Nodes */}
          {destinations.slice(0, 4).map((node) => {
            const coord = RIGHT_COORDS[node.id] ?? { left: "87%", top: "50%" };
            const active = isNodeActive(node);
            const selected = selectedNodeId === node.id;
            return (
              <button
                key={node.id}
                type="button"
                aria-pressed={selected}
                aria-label={`${node.name} destination, ${node.status}`}
                onClick={() => handleNodeClick(node)}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                style={{ left: coord.left, top: coord.top }}
                className={cn(
                  "group absolute z-20 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-card shadow-sm transition-shadow transition-colors duration-200 hover:border-foreground/30 hover:shadow-md active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary ring-2 ring-primary/25"
                    : active
                      ? "border-border opacity-100"
                      : "border-border opacity-55 hover:opacity-100"
                )}
              >
                {node.icon}
              </button>
            );
          })}
        </div>

        {/* Mobile and Tablet Responsive Stacked Pipeline */}
        <div className="mx-auto mt-10 flex max-w-lg flex-col items-center px-4 lg:hidden">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {sources.slice(0, 5).map((node) => {
              const selected = selectedNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${node.name} source`}
                  onClick={() => handleNodeClick(node)}
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full border bg-card shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected ? "border-primary ring-2 ring-primary/25" : "border-border"
                  )}
                >
                  {node.icon}
                </button>
              );
            })}
          </div>

          <div className="h-5 w-px bg-border" aria-hidden="true" />
          <div className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background shadow-sm">
            <Plug className="h-3 w-3" aria-hidden="true" />
            <span>{connectLabel}</span>
          </div>
          <div className="h-5 w-px bg-border" aria-hidden="true" />

          {/* Mobile Center Query Card */}
          <div className="relative w-full rounded-2xl border border-border bg-card p-4 pb-8 shadow-sm">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2.5 shadow-sm">
              <button
                type="button"
                data-testid="hero-mobile-cycle"
                onClick={handleCyclePreset}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-md text-left text-xs text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <SparkleGlyph />
                <span className="leading-snug">
                  {activePreset.segments.map((segment, index) => (
                    <span
                      key={index}
                      className={
                        segment.bold
                          ? "font-semibold text-foreground"
                          : "font-normal text-muted-foreground"
                      }
                    >
                      {segment.text}
                    </span>
                  ))}
                </span>
              </button>
              <span className="shrink-0 rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                {safePresets.findIndex((p) => p.id === activePreset.id) + 1}/{safePresets.length}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {activePreset.contacts.slice(0, 3).map((contact) => (
                <div
                  key={contact.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground shadow-xs"
                >
                  {contact.avatar}
                  <span>{contact.name}</span>
                </div>
              ))}
            </div>

            <div className="absolute bottom-0 left-1/2 flex h-10 w-10 -translate-x-1/2 translate-y-1/2 items-center justify-center rounded-full border border-border bg-card shadow-md">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-background">
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
            </div>
          </div>

          <div className="mt-5 h-5 w-px bg-border" aria-hidden="true" />
          <div className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background shadow-sm">
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            <span>{syncLabel}</span>
          </div>
          <div className="h-5 w-px bg-border" aria-hidden="true" />

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {destinations.slice(0, 4).map((node) => {
              const selected = selectedNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`${node.name} destination`}
                  onClick={() => handleNodeClick(node)}
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full border bg-card shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected ? "border-primary ring-2 ring-primary/25" : "border-border"
                  )}
                >
                  {node.icon}
                </button>
              );
            })}
          </div>

          {focusedNode && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-foreground shadow-xs">
              <span className="font-medium">{focusedNode.name}</span>
              <span className="text-muted-foreground">{focusedNode.status}</span>
            </div>
          )}
        </div>

        {/* Bottom Monochrome Partner and Investor Logo Strip */}
        {showPartnerStrip && (
          <div className="mx-auto mt-10 max-w-6xl px-4 pb-10 text-center sm:px-6 lg:mt-9 lg:px-8">
            <p className="text-xs font-medium text-muted-foreground">{backedByLabel}</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 sm:gap-x-12">
              {partners.map((partner) => (
                <div
                  key={partner.id}
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  {partner.logo}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </MotionConfig>
  );
}

export default RevopsPipelineHero;
