/**
 * Mail in (SPEC §9.4). Behind a small interface so tests (and the API upload) never need a mail server.
 * The IMAP source opens the folder READ-ONLY (IMAP EXAMINE), so it cannot mark anything seen, move or delete mail even by mistake.
 */
import { ImapFlow } from "imapflow";

export type RawMessage = { uid: number; raw: Buffer; to: string[]; date: Date | null };
export interface MailSource { fetchSince(since: Date, limit: number): Promise<RawMessage[]> }

export function imapConfigured(): boolean { return !!(process.env.IMAP_HOST && process.env.IMAP_USER && process.env.IMAP_APP_PASSWORD); }

export class ImapMailSource implements MailSource {
  async fetchSince(since: Date, limit = 40): Promise<RawMessage[]> {
    if (!imapConfigured()) return [];
    const client = new ImapFlow({ host: process.env.IMAP_HOST!, port: 993, secure: true, auth: { user: process.env.IMAP_USER!, pass: process.env.IMAP_APP_PASSWORD! }, logger: false, socketTimeout: 25_000 });
    const out: RawMessage[] = [];
    await client.connect();
    const lock = await client.getMailboxLock(process.env.IMAP_FOLDER || "INBOX", { readOnly: true });
    try {
      const uids = ((await client.search({ since }, { uid: true })) || []).slice(-limit);
      if (uids.length) for await (const m of client.fetch(uids, { uid: true, source: true, envelope: true, internalDate: true }, { uid: true })) {
        if (!m.source) continue;
        out.push({ uid: m.uid, raw: m.source, to: (m.envelope?.to ?? []).map((a) => a.address ?? "").filter(Boolean), date: m.internalDate ? new Date(m.internalDate) : null });
      }
    } finally { lock.release(); await client.logout().catch(() => undefined); }
    return out;
  }
}

let source: MailSource = new ImapMailSource();
/** tests */ export function __setMailSource(s: MailSource | null): void { source = s ?? new ImapMailSource(); }
export const mailSource = (): MailSource => source;

/** Only mail addressed to one of our plus-addresses is ours (the inbox also holds everything else the owner receives). */
export const isForUs = (to: string[]): boolean => to.some((a) => /\+(niryatiq|cha|buyer)@/i.test(a));
