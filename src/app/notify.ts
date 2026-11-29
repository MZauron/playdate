// T58, T59: how the server actions send notifications: after the response has gone back, so nobody's tap ever waits for one or fails
// because of one. Logs the kind, one id and the counts, nothing else.
import "server-only";
import { after } from "next/server";
import { replyStore } from "@/lib/db/notification-settings";
import { newsStore } from "@/lib/db/playdate-push";
import { sendNews, type Notify } from "@/lib/domain/playdate-push";
import { sendReply, type NotifyReply } from "@/lib/domain/replies";
import type { SentCount } from "@/lib/domain/send-push";
import { pushSender } from "@/lib/integrations/push";

function later(what: string, send: () => Promise<SentCount>) {
  after(async () => {
    try {
      const { sent, gone, failed } = await send();
      if (sent + gone + failed) console.info(`push ${what} sent=${sent} gone=${gone} failed=${failed}`);
    } catch {
      console.warn(`push ${what} code=PUSH_FAILED`);
    }
  });
}

export const notify: Notify = (news) => later(`kind=${news.kind} playdate=${news.playdateId}`, () => sendNews({ store: newsStore, sender: pushSender() }, news));

/** T59: a friend's answer, for an organizer whose Replies switch is on. The log doesn't say what they answered. */
export const notifyReply: NotifyReply = (reply) => later(`kind=reply invite=${reply.inviteId}`, () => sendReply({ store: replyStore, sender: pushSender() }, reply));
