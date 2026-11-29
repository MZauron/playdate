// T59 (Q44 default): Replies. The organizer gets a notification for each friend's answer, only while their Replies switch is on (off
// by default). The friend's first name and their answer only: never the reason or the note. Pure apart from the ports passed in.
import { enCA } from "@/lib/i18n/en-CA";
import type { PushMessage, PushSender } from "@/lib/integrations/push/types";
import type { AnswerKind } from "@/lib/rules/types";
import { firstWord } from "./playdates";
import { sendToDevices, type Device, type DropDevices, type SentCount } from "./send-push";

export type Reply = { inviteId: string; kind: AnswerKind };

/** Starts telling the organizer; the friend's answer never waits for it. */
export type NotifyReply = (reply: Reply) => void;

export type ReplyStore = {
  /** The invite's playdate and its organizer's devices, or null when there is none or their Replies switch is off. */
  load(inviteId: string): Promise<{ playdateId: string; title: string; friendName: string; devices: Device[] } | null>;
  dropDevices: DropDevices;
};

export async function sendReply(deps: { store: ReplyStore; sender: PushSender }, reply: Reply): Promise<SentCount> {
  const to = await deps.store.load(reply.inviteId);
  if (!to) return { sent: 0, gone: 0, failed: 0 };
  const message: PushMessage = {
    title: enCA.push.reply[reply.kind](firstWord(to.friendName)),
    body: to.title.replace(/^Playdate:\s*/, ""),
    url: `/playdates/${to.playdateId}`,
  };
  return sendToDevices({ sender: deps.sender, dropDevices: deps.store.dropDevices }, to.devices.map((device) => ({ device, message })));
}
