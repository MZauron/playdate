// T58: how the server actions send a playdate's news: after the answer has gone back, so the organizer's tap never waits for it and
// never fails because of it. Logs the kind, the playdate's id and the counts, nothing else.
import "server-only";
import { after } from "next/server";
import { newsStore } from "@/lib/db/playdate-push";
import { sendNews, type Notify } from "@/lib/domain/playdate-push";
import { pushSender } from "@/lib/integrations/push";

export const notify: Notify = (news) =>
  after(async () => {
    try {
      const { sent, gone, failed } = await sendNews({ store: newsStore, sender: pushSender() }, news);
      if (sent + gone + failed) console.info(`push kind=${news.kind} playdate=${news.playdateId} sent=${sent} gone=${gone} failed=${failed}`);
    } catch {
      console.warn(`push kind=${news.kind} playdate=${news.playdateId} code=PUSH_FAILED`);
    }
  });
