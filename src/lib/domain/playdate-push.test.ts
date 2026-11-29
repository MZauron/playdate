// T58: who gets each piece of news, in which words, opening which page, and that only a real change sends anything. The services run
// with their usual fakes; the news they call for then goes through sendNews to the push fake.
import { describe, expect, it, vi } from "vitest";
import { recordingPush } from "@/lib/integrations/push/fake";
import { fakePlaces } from "@/lib/integrations/places/fake";
import { at } from "@/lib/rules/time";
import { sendUpdate, type UpdateDeps } from "./edit-playdate";
import { cancelPlaydate, confirmPlaydate, type OrganizerPlaydate, type PlaydatePageStore } from "./playdate-page";
import { newsMessage, sendNews, type NewsPlaydate, type NewsStore, type PlaydateNews } from "./playdate-push";
import type { Device } from "./send-push";
import { sendInvite, type InviteeFriend, type PlanFormInput } from "./playdates";
import { createFakePlaydateStore } from "./playdates.fake-store";

const ZONE = "America/Toronto";
const NOW = at("2026-11-14", 10, 0, ZONE);
const ALEX = "11111111-1111-4111-8111-111111111111";
const SAM = "22222222-2222-4222-8222-222222222222";
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PRIYA = "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1"; // on Kindred, two devices
const MAYA = "f2f2f2f2-f2f2-4f2f-8f2f-f2f2f2f2f2f2"; // on Kindred, one device
const DEV = "f3f3f3f3-f3f3-4f3f-8f3f-f3f3f3f3f3f3"; // a text friend: no account, so never in NewsPlaydate.invites
const organizer = { id: ALEX, firstName: "Alex", childFirstName: "Mia" };

const device = (id: string): Device => ({ id, target: { endpoint: `https://push.example/${id}`, p256dh: "k", auth: "a" } });
const news: NewsPlaydate = {
  organizerFirstName: "Alex",
  title: "Playdate: Mia & Noor",
  timezone: ZONE,
  start: at("2026-11-16", 10, 0, ZONE),
  end: at("2026-11-16", 12, 0, ZONE),
  invites: [
    { inviteId: "invite-priya", friendId: PRIYA, newInvites: true, devices: [device("priya-phone"), device("priya-tablet")] },
    { inviteId: "invite-maya", friendId: MAYA, newInvites: true, devices: [device("maya-phone")] },
    { inviteId: "invite-no-push", friendId: "f4", newInvites: true, devices: [] },
  ],
};
const newsStore = (dropped: Device[] = []): NewsStore => ({
  load: async (organizerId, playdateId) => (organizerId === ALEX && playdateId === ID ? news : null),
  dropDevices: async (devices) => void dropped.push(...devices),
});
const about = { organizerId: ALEX, playdateId: ID };
/** Device → [title, text, page] for one piece of news. */
async function delivered(item: PlaydateNews) {
  const push = recordingPush();
  await sendNews({ store: newsStore(), sender: push.sender }, item);
  return Object.fromEntries(push.sent.map(({ target, message }) => [target.endpoint.split("/").at(-1), [message.title, message.body, message.url]]));
}
const WHAT = "Mia & Noor · Mon, Nov 16, 10 to 12";

describe("who gets what (T58)", () => {
  it("an invite: the friends just invited, on each of their devices, opening their own invite", async () => {
    expect(await delivered({ ...about, kind: "invite", friendIds: [PRIYA, DEV] })).toEqual({
      "priya-phone": ["Alex invited you to a playdate", WHAT, "/invites/invite-priya"],
      "priya-tablet": ["Alex invited you to a playdate", WHAT, "/invites/invite-priya"],
    });
  });
  it.each([
    ["confirmed", "Alex confirmed the playdate 🎉"],
    ["cancelled", "Alex cancelled the playdate"],
  ] as const)("%s: every Kindred parent invited", async (kind, title) => {
    expect(await delivered({ ...about, kind })).toEqual({
      "priya-phone": [title, WHAT, "/invites/invite-priya"],
      "priya-tablet": [title, WHAT, "/invites/invite-priya"],
      "maya-phone": [title, WHAT, "/invites/invite-maya"],
    });
  });
  it.each([
    ["updated", "Alex updated the playdate"],
    ["new_time", "Alex changed the time. Please answer again."],
  ] as const)("%s: the parents who were already invited, not the ones just added", async (kind, title) => {
    expect(await delivered({ ...about, kind, friendIds: [PRIYA] })).toEqual({ "maya-phone": [title, WHAT, "/invites/invite-maya"] });
  });
  it("New invites off stops the invite, and nothing else (T59)", async () => {
    const store: NewsStore = { ...newsStore(), load: async () => ({ ...news, invites: news.invites.map((i) => ({ ...i, newInvites: i.friendId !== PRIYA })) }) };
    const sentTo = async (item: PlaydateNews) => {
      const push = recordingPush();
      await sendNews({ store, sender: push.sender }, item);
      return push.sent.map(({ target }) => target.endpoint.split("/").at(-1));
    };
    expect(await sentTo({ ...about, kind: "invite", friendIds: [PRIYA, MAYA] })).toEqual(["maya-phone"]);
    for (const kind of ["confirmed", "cancelled"] as const) expect(await sentTo({ ...about, kind })).toContain("priya-phone");
    for (const kind of ["updated", "new_time"] as const) expect(await sentTo({ ...about, kind, friendIds: [] })).toContain("priya-phone");
  });
  it("a text friend gets nothing, and neither does anyone for another parent's playdate", async () => {
    expect(await delivered({ ...about, kind: "invite", friendIds: [DEV] })).toEqual({});
    expect(await delivered({ ...about, organizerId: SAM, kind: "cancelled" })).toEqual({});
  });
  it("without a time yet, it says to pick one; a cancelled one just names the kids", () => {
    const open = { ...news, start: null, end: null };
    expect(newsMessage("invite", open, "i").body).toBe("Mia & Noor · Pick a time that works");
    expect(newsMessage("cancelled", open, "i").body).toBe("Mia & Noor");
  });
});

describe("devices that can't be reached", () => {
  it("forgets only the ones that are gone, and the rest still get theirs", async () => {
    const dropped: Device[] = [];
    const push = recordingPush((target) => (target.endpoint.endsWith("priya-phone") ? "gone" : target.endpoint.endsWith("maya-phone") ? "failed" : "sent"));
    expect(await sendNews({ store: newsStore(dropped), sender: push.sender }, { ...about, kind: "confirmed" })).toEqual({ sent: 1, gone: 1, failed: 1 });
    expect(dropped).toEqual([device("priya-phone")]);
  });
});

// --- Only the organizer's tap, only when it changed something ------------------------------------------------------------------------
const friend = (id: string, parentName: string, child: string, kindredUserId: string | null): InviteeFriend & { ownerId: string } => ({
  ownerId: ALEX, id, parentName, childFirstName: child, label: `${child}'s parent`, kindredUserId,
});
const FRIENDS = [friend(PRIYA, "Priya Shah", "Noor", "priya"), friend(MAYA, "Maya Chen", "Lily", "maya"), friend(DEV, "Dev Patel", "Arjun", null)];
const form = (patch: Partial<PlanFormInput> = {}): PlanFormInput => ({
  friendIds: [PRIYA, DEV], mode: "set_time", day: "2026-11-16", startTime: "10:00", endTime: "12:00", slots: [], zone: ZONE,
  placeName: "High Park", placeAddress: "", savePlace: false, placeId: "", yourName: "Alex", message: "Secret words", ...patch,
});

function page(patch: Partial<OrganizerPlaydate> = {}) {
  const p: OrganizerPlaydate = {
    id: ID, title: "Playdate: Mia, Noor & Arjun", mode: "set_time", status: "collecting", timezone: ZONE,
    startAt: at("2026-11-16", 10, 0, ZONE), endAt: at("2026-11-16", 12, 0, ZONE), finalStartAt: null, finalEndAt: null, confirmedAt: null,
    placeName: "High Park", placeAddress: null, searchedPlace: null, message: "Secret words", timeVersion: 1, slots: [],
    invites: FRIENDS.filter((f) => f.id !== MAYA).map((f, i) => ({
      id: `i${i}`, friendId: f.id, parentName: f.parentName, label: f.label, channel: f.kindredUserId ? ("app" as const) : ("text" as const),
      answer: { kind: "yes" as const, reason: null, note: null, answeredAt: NOW },
    })),
    ...patch,
  };
  const changed = async (o: string, id: string) => o === ALEX && id === ID;
  const store: PlaydatePageStore = { getForOrganizer: async (o, id) => (o === ALEX && id === ID ? p : null), confirm: vi.fn(changed), cancel: vi.fn(changed) };
  return store;
}

describe("when news is sent", () => {
  const limiter = { hit: () => ({ ok: true as const }) };

  it("Send invite: one, once the invites exist; none when the plan is refused", async () => {
    const notify = vi.fn();
    const { store } = createFakePlaydateStore(FRIENDS);
    const deps = { store, limiter, notify, linkBase: "https://kindred.test", places: fakePlaces };
    expect((await sendInvite(deps, organizer, form({ message: "" }), NOW)).ok).toBe(false);
    expect(notify).not.toHaveBeenCalled();
    const sent = await sendInvite(deps, organizer, form(), NOW);
    if (!sent.ok) throw new Error("not sent");
    expect(notify.mock.calls).toEqual([[{ kind: "invite", organizerId: ALEX, playdateId: sent.playdateId, friendIds: [PRIYA, DEV] }]]);
    expect(sent.texts.map((t) => t.friendId)).toEqual([PRIYA, DEV]); // Q11: the Kindred friend keeps a Share button too
  });

  it("Confirm: one; none when refused, already confirmed, another parent's, or changed by someone else first", async () => {
    const notify = vi.fn();
    await confirmPlaydate(page({ invites: [] }), notify, ALEX, ID, NOW);
    await confirmPlaydate(page({ status: "confirmed" }), notify, ALEX, ID, NOW);
    await confirmPlaydate(page(), notify, SAM, ID, NOW);
    await confirmPlaydate({ ...page(), confirm: async () => false }, notify, ALEX, ID, NOW);
    expect(notify).not.toHaveBeenCalled();
    expect(await confirmPlaydate(page(), notify, ALEX, ID, NOW)).toEqual({ ok: true });
    expect(notify.mock.calls).toEqual([[{ kind: "confirmed", organizerId: ALEX, playdateId: ID }]]);
  });

  it("Cancel: one; none the second time or for another parent's", async () => {
    const notify = vi.fn();
    await cancelPlaydate(page({ status: "cancelled" }), notify, ALEX, ID, NOW);
    await cancelPlaydate(page(), notify, SAM, ID, NOW);
    expect(notify).not.toHaveBeenCalled();
    await cancelPlaydate(page(), notify, ALEX, ID, NOW);
    expect(notify.mock.calls).toEqual([[{ kind: "cancelled", organizerId: ALEX, playdateId: ID }]]);
  });

  it("Send update: the update, plus an invite for friends just added; none when nothing changed or the change wasn't saved", async () => {
    const notify = vi.fn();
    const { store } = createFakePlaydateStore(FRIENDS);
    const deps: UpdateDeps = { pages: page(), playdates: store, apply: async () => {}, limiter, notify, linkBase: "https://kindred.test", places: fakePlaces };
    await sendUpdate(deps, organizer, ID, form(), NOW);
    await expect(sendUpdate({ ...deps, apply: async () => Promise.reject(new Error("db")) }, organizer, ID, form({ placeName: "Zoo" }), NOW)).rejects.toThrow();
    expect(notify).not.toHaveBeenCalled();

    await sendUpdate(deps, organizer, ID, form({ placeName: "Zoo" }), NOW);
    expect(notify.mock.calls).toEqual([[{ kind: "updated", organizerId: ALEX, playdateId: ID, friendIds: [] }]]);
    notify.mockClear();
    await sendUpdate(deps, organizer, ID, form({ friendIds: [PRIYA, DEV, MAYA], startTime: "09:00" }), NOW);
    expect(notify.mock.calls).toEqual([
      [{ kind: "new_time", organizerId: ALEX, playdateId: ID, friendIds: [MAYA] }],
      [{ kind: "invite", organizerId: ALEX, playdateId: ID, friendIds: [MAYA] }],
    ]);
  });
});
