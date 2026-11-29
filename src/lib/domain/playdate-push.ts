// T58 (Q11 default): the news a playdate's Kindred parents get as a notification: the invite, the confirmation, an update, the
// cancellation. The services below call `notify` only after the organizer's own tap really changed something, so nothing is ever sent
// on its own and a second tap sends nothing. Friends without Kindred have no account, so they can't be reached here; every friend
// keeps their Share button. Pure apart from the ports passed in.
import type { PushMessage, PushSender, PushTarget } from "@/lib/integrations/push/types";
import { enCA, formatShortWhen } from "@/lib/i18n/en-CA";
import type { Zone } from "@/lib/rules/types";

export type NewsKind = "invite" | "confirmed" | "updated" | "new_time" | "cancelled";

/** `friendIds`: the organizer's friends just invited. An invite goes to them alone; an update goes to everyone else. */
export type PlaydateNews = { organizerId: string; playdateId: string } & (
  | { kind: "confirmed" | "cancelled" }
  | { kind: "invite"; friendIds: readonly string[] }
  | { kind: "updated" | "new_time"; friendIds: readonly string[] }
);

/** Starts sending the news; the organizer's tap never waits for it. */
export type Notify = (news: PlaydateNews) => void;

export type Device = { id: string; target: PushTarget };

/** A playdate as its news needs it: no message, place or phone number. `invites` are the Kindred parents' only, with their devices. */
export type NewsPlaydate = {
  organizerFirstName: string;
  title: string;
  timezone: Zone;
  /** The final time once confirmed, else the set time; null when it is still to be chosen. */
  start: Date | null;
  end: Date | null;
  invites: { inviteId: string; friendId: string; devices: Device[] }[];
};

export type NewsStore = {
  /** THIS organizer's playdate, or null. */
  load(organizerId: string, playdateId: string): Promise<NewsPlaydate | null>;
  /** Removes devices the push service says are gone: only if they still have that address and those keys. */
  dropDevices(devices: readonly Device[]): Promise<void>;
};

/** First names and the time only (KD-17), in Kindred's own words, never the parent's message (KD-05). */
export function newsMessage(kind: NewsKind, p: Omit<NewsPlaydate, "invites">, inviteId: string): PushMessage {
  const t = enCA.push;
  const when = p.start && p.end ? formatShortWhen(p.start, p.end, p.timezone) : kind === "cancelled" ? null : t.pickATime;
  const kids = p.title.replace(/^Playdate:\s*/, "");
  return { title: t[kind](p.organizerFirstName), body: when ? `${kids} · ${when}` : kids, url: `/invites/${inviteId}` };
}

export type SentCount = { sent: number; gone: number; failed: number };

/** Sends each Kindred parent's devices their news, once, and forgets the devices that are gone. */
export async function sendNews(deps: { store: NewsStore; sender: PushSender }, news: PlaydateNews): Promise<SentCount> {
  const count: SentCount = { sent: 0, gone: 0, failed: 0 };
  const p = await deps.store.load(news.organizerId, news.playdateId);
  if (!p) return count;
  const added = new Set("friendIds" in news ? news.friendIds : []);
  const recipients = p.invites.filter((i) => news.kind === "confirmed" || news.kind === "cancelled" || added.has(i.friendId) === (news.kind === "invite"));
  const gone: Device[] = [];
  await Promise.all(
    recipients.flatMap((i) =>
      i.devices.map(async (device) => {
        const result = await deps.sender.send(device.target, newsMessage(news.kind, p, i.inviteId));
        count[result] += 1;
        if (result === "gone") gone.push(device);
      }),
    ),
  );
  if (gone.length) await deps.store.dropDevices(gone);
  return count;
}
