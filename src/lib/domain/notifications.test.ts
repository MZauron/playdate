// T59: the choices on Account, Replies, and the tick's reminder step (its timing rule is KD-21 in src/lib/rules/reminders.test.ts).
import { describe, expect, it, vi } from "vitest";
import { recordingPush } from "@/lib/integrations/push/fake";
import { at } from "@/lib/rules/time";
import { DEFAULT_SETTINGS, saveSettings } from "./notification-settings";
import { runReminders, type ReminderCandidate, type ReminderStore } from "./reminders";
import { sendReply, type ReplyStore } from "./replies";
import type { Device } from "./send-push";

const ZONE = "America/Toronto";
const device = (id: string): Device => ({ id, target: { endpoint: `https://push.example/${id}`, p256dh: "k", auth: "a" } });
const to = (push: ReturnType<typeof recordingPush>) => push.sent.map(({ target }) => target.endpoint.split("/").at(-1));

describe("the choices (Q42)", () => {
  const NOW = at("2026-11-14", 10, 0, ZONE);
  const world = () => ({ store: { read: async () => DEFAULT_SETTINGS, save: vi.fn(async () => {}) }, limiter: { hit: () => ({ ok: true as const }) } });

  it("start with new invites on, replies off (Q44 default) and no reminder", () => {
    expect(DEFAULT_SETTINGS).toEqual({ newInvites: true, replies: false, reminder: "off" });
  });
  it("save only what changed, for the signed-in parent", async () => {
    const deps = world();
    expect(await saveSettings(deps, "alex", { reminder: "day" }, NOW)).toEqual({ ok: true });
    expect(deps.store.save.mock.calls).toEqual([["alex", { reminder: "day" }, NOW]]);
  });
  it("refuse anything else, and too many changes", async () => {
    const deps = world();
    for (const bad of [null, {}, { reminder: "week" }, { replies: "yes" }, { replies: undefined }, { replies: true, parentId: "sam" }])
      expect(await saveSettings(deps, "alex", bad, NOW)).toEqual({ ok: false, code: "SETTINGS_INVALID" });
    expect(await saveSettings({ ...deps, limiter: { hit: () => ({ ok: false, retryAfterSeconds: 60 }) } }, "alex", { replies: true }, NOW)).toEqual({ ok: false, code: "TOO_MANY" });
    expect(deps.store.save).not.toHaveBeenCalled();
  });
});

describe("Replies", () => {
  const store = (on: boolean, dropped: Device[] = []): ReplyStore => ({
    load: async (inviteId) => (on && inviteId === "i1" ? { playdateId: "p1", title: "Playdate: Mia & Noor", friendName: "Priya Shah", devices: [device("phone"), device("old")] } : null),
    dropDevices: async (devices) => void dropped.push(...devices),
  });

  it.each([
    ["yes", "Priya can come"],
    ["no", "Priya can't make it"],
    ["pick", "Priya picked a time"],
  ] as const)("%s: the organizer's devices, the first name and answer only, opening the playdate", async (kind, title) => {
    const push = recordingPush();
    await sendReply({ store: store(true), sender: push.sender }, { inviteId: "i1", kind });
    expect(to(push)).toEqual(["phone", "old"]);
    expect(push.sent[0]!.message).toEqual({ title, body: "Mia & Noor", url: "/playdates/p1" });
  });
  it("sends nothing while the switch is off, and forgets a device that is gone", async () => {
    const push = recordingPush();
    await sendReply({ store: store(false), sender: push.sender }, { inviteId: "i1", kind: "yes" });
    expect(push.sent).toEqual([]);
    const dropped: Device[] = [];
    const gone = recordingPush((target) => (target.endpoint.endsWith("old") ? "gone" : "sent"));
    expect(await sendReply({ store: store(true, dropped), sender: gone.sender }, { inviteId: "i1", kind: "yes" })).toEqual({ sent: 1, gone: 1, failed: 0 });
    expect(dropped).toEqual([device("old")]);
  });
});

describe("reminders (Q42)", () => {
  const SET = at("2026-11-14", 10, 0, ZONE);
  const START = at("2026-11-16", 10, 0, ZONE);
  const DUE = at("2026-11-16", 9, 0, ZONE);
  const candidate = (patch: Partial<ReminderCandidate> = {}): ReminderCandidate => ({
    parentId: "alex", playdateId: "p1", title: "Playdate: Mia & Noor", timezone: ZONE, start: START, end: at("2026-11-16", 12, 0, ZONE), confirmedAt: SET,
    who: { organizer: true }, setting: { reminder: "hour", setAt: SET }, url: "/playdates/p1", devices: [device("alex-phone")], ...patch,
  });
  const coming = (answer: "yes" | "no"): Partial<ReminderCandidate> => ({
    parentId: `priya-${answer}`, who: { organizer: false, answer: { kind: answer } }, url: "/invites/i1", devices: [device(`priya-${answer}`)],
  });

  /** Like the database: each reminder can be taken once. */
  function world(candidates: ReminderCandidate[]) {
    const taken = new Set<string>();
    const store: ReminderStore = {
      candidates: vi.fn(async () => candidates),
      claim: vi.fn(async (...key) => !taken.has(JSON.stringify(key)) && !!taken.add(JSON.stringify(key))),
      dropDevices: async () => {},
    };
    const push = recordingPush();
    return { store, push, run: (now: Date) => runReminders({ store, sender: push.sender }, now) };
  }

  it("go at the chosen time, once, even when the tick runs again or twice at once", async () => {
    const { push, run, store } = world([candidate()]);
    expect((await run(new Date(DUE.getTime() - 60_000))).reminders).toBe(0);
    expect(store.claim).not.toHaveBeenCalled(); // not due: nothing is taken
    const both = await Promise.all([run(DUE), run(DUE)]);
    expect(both.map((r) => r.reminders).sort()).toEqual([0, 1]);
    expect((await run(new Date(DUE.getTime() + 60_000))).reminders).toBe(0);
    expect(push.sent.map((s) => s.message)).toEqual([{ title: "Your playdate is coming up", body: "Mia & Noor · Mon, Nov 16, 10 to 12", url: "/playdates/p1" }]);
  });
  it("go to each parent who is coming, to their own page, and not to one who can't make it or has them off", async () => {
    const { push, run } = world([candidate(), candidate(coming("yes")), candidate(coming("no")), candidate({ parentId: "off", setting: { reminder: "off", setAt: SET }, devices: [device("off")] })]);
    expect((await run(DUE)).reminders).toBe(2);
    expect(push.sent.map((s) => [s.target.endpoint.split("/").at(-1), s.message.url])).toEqual([["alex-phone", "/playdates/p1"], ["priya-yes", "/invites/i1"]]);
  });
  it("go again when the playdate is confirmed for another time", async () => {
    const list = [candidate()];
    const { run } = world(list);
    expect((await run(DUE)).reminders).toBe(1);
    list[0] = candidate({ start: at("2026-11-17", 10, 0, ZONE), end: at("2026-11-17", 12, 0, ZONE) });
    expect((await run(at("2026-11-17", 9, 0, ZONE))).reminders).toBe(1);
  });
  it("look a day ahead, the longest reminder", async () => {
    const { run, store } = world([]);
    await run(DUE);
    expect(store.candidates).toHaveBeenCalledWith(DUE, new Date(DUE.getTime() + 24 * 3_600_000));
  });
});
