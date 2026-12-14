import { route } from "@/lib/platform/route";
import { getClockOffsetMin } from "@/lib/core/clock";
import { isOwner } from "@/lib/platform/auth";
import { imapConfigured } from "@/lib/channels/email-in";
import { inboxAddress } from "@/lib/channels/demo-mail";

export const GET = route("session.get", async ({ principal }) => ({
  data: {
    role: principal.role,
    owner: isOwner(principal),
    ...(imapConfigured() && isOwner(principal) ? { inbox: inboxAddress() } : {}),
    demo: { clockOffsetMin: getClockOffsetMin(), callsDryRun: process.env.CALLS_ENABLED !== "1" || process.env.CALL_DRY_RUN !== "0" },
  },
}));
