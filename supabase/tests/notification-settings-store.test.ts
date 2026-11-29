// T59 (migration 0019): notification choices and reminders. Server only; a save changes only what it names; Replies reach the organizer
// only while on; a reminder is taken once per start time, and the tick run twice in a row sends it once. Through the local API.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runReminders } from "@/lib/domain/reminders";
import { recordingPush } from "@/lib/integrations/push/fake";
import { apiEnabled, closeDb, enabled, failsAs, q } from "./helpers";

const DENIED = "42501";
const users: string[] = [];
const KEYS = { p256dh: "B".repeat(87), auth: "a".repeat(22) };

async function parent(name = "Alex"): Promise<string> {
  const id = randomUUID();
  users.push(id);
  await q("insert into auth.users (id, phone) values ($1, $2)", [id, `1${Math.floor(1_000_000_000 + Math.random() * 9_000_000_000)}`]);
  await q("insert into profiles (id, first_name, phone_hash) values ($1, $2, $3)", [id, name, `own-${id}`]);
  return id;
}
async function device(parentId: string): Promise<string> {
  const endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;
  await q("insert into push_subscriptions (parent_id, endpoint, p256dh, auth) values ($1, $2, $3, $4)", [parentId, endpoint, KEYS.p256dh, KEYS.auth]);
  return endpoint;
}
/** A playdate confirmed for 2031-03-10 15:00 UTC, four days before. */
const START = new Date("2031-03-10T15:00:00Z");
async function confirmed(organizerId: string): Promise<string> {
  const [p] = await q<{ id: string }>(
    `insert into playdates (organizer_id, title, mode, start_at, end_at, final_start_at, final_end_at, confirmed_at, status, message, links_expire_at)
     values ($1, 'Playdate: Mia & Noor', 'set_time', $2, $3, $2, $3, '2031-03-06 15:00+00', 'confirmed', 'Secret words', '2031-03-11 05:00+00') returning id`,
    [organizerId, START, new Date("2031-03-10T17:00:00Z")],
  );
  return p!.id;
}
async function invite(ownerId: string, playdateId: string, account: string | null, answer?: { kind: "yes" | "no"; version?: number }): Promise<string> {
  const [f] = await q<{ id: string }>(
    "insert into friends (owner_id, parent_name, label, phone_hash, kindred_user_id) values ($1, 'Priya Shah', 'Friend', $2, $3) returning id",
    [ownerId, `h-${randomUUID()}`, account],
  );
  const [i] = await q<{ id: string }>(
    "insert into invites (playdate_id, organizer_id, friend_id, channel, token_hash, invitee_user_id) values ($1, $2, $3, $4, $5, $6) returning id",
    [playdateId, ownerId, f!.id, account ? "app" : "text", `t-${randomUUID()}`, account],
  );
  if (answer)
    await q("insert into answers (invite_id, kind, reason, time_version) values ($1, $2, $3, $4)", [i!.id, answer.kind, answer.kind === "no" ? "busy" : null, answer.version ?? 1]);
  return i!.id;
}
const claim = async (parentId: string, playdateId: string, start: Date) =>
  (await q<{ ok: boolean }>("select claim_reminder($1, $2, $3) as ok", [parentId, playdateId, start]))[0]!.ok;

afterAll(async () => {
  if (users.length) await q("delete from playdates where organizer_id = any($1)", [users]); // organizers first (see NEXT.md T24)
  if (users.length) await q("delete from auth.users where id = any($1)", [users]);
  await closeDb();
});

describe.skipIf(!enabled)("notification choices and reminders in the database (T59)", () => {
  it("can't be read or written by anon or a signed-in parent, even their own; the function is server only", async () => {
    const alex = await parent();
    const playdate = await confirmed(alex);
    await q("insert into notification_settings (parent_id) values ($1)", [alex]);
    await claim(alex, playdate, START);
    for (const who of ["anon", { userId: alex }] as const) {
      for (const table of ["notification_settings", "reminders_sent"]) {
        expect(await failsAs(who, `select * from ${table}`)).toBe(DENIED);
        expect(await failsAs(who, `delete from ${table} where parent_id = '${alex}'`)).toBe(DENIED);
      }
      expect(await failsAs(who, `insert into notification_settings (parent_id) values ('${alex}')`)).toBe(DENIED);
      expect(await failsAs(who, `update notification_settings set replies = true`)).toBe(DENIED);
      expect(await failsAs(who, `select claim_reminder('${alex}', '${playdate}', now())`)).toBe(DENIED);
    }
  });

  it("starts with new invites on, replies off and no reminder, and refuses another reminder", async () => {
    const alex = await parent();
    await q("insert into notification_settings (parent_id) values ($1)", [alex]);
    expect(await q("select new_invites, replies, reminder from notification_settings where parent_id = $1", [alex])).toEqual([{ new_invites: true, replies: false, reminder: "off" }]);
    await expect(q("update notification_settings set reminder = 'week' where parent_id = $1", [alex])).rejects.toThrow();
  });

  it("takes a reminder once per parent and start time, only while confirmed for that start", async () => {
    const [alex, priya] = [await parent(), await parent("Priya")];
    const playdate = await confirmed(alex);
    const other = new Date("2031-03-12T15:00:00Z");
    expect(await claim(alex, playdate, other)).toBe(false);
    expect((await Promise.all([1, 2, 3].map(() => claim(alex, playdate, START)))).filter(Boolean)).toHaveLength(1);
    expect(await claim(priya, playdate, START)).toBe(true);
    await q("update playdates set final_start_at = $2, final_end_at = $3 where id = $1", [playdate, other, new Date("2031-03-12T17:00:00Z")]);
    expect([await claim(alex, playdate, START), await claim(alex, playdate, other), await claim(alex, playdate, other)]).toEqual([false, true, false]);
    await q("update playdates set status = 'cancelled', cancelled_at = now(), final_start_at = null, final_end_at = null, confirmed_at = null where id = $1", [playdate]);
    expect(await claim(priya, playdate, other)).toBe(false);
  });

  it("goes with the account, and the reminders with the playdate", async () => {
    const [alex, priya] = [await parent(), await parent("Priya")];
    const playdate = await confirmed(alex);
    await q("insert into notification_settings (parent_id) values ($1)", [priya]);
    await claim(priya, playdate, START);
    await claim(alex, playdate, START);
    await q("delete from auth.users where id = $1", [priya]);
    expect(await q("select 1 from notification_settings where parent_id = $1", [priya])).toEqual([]);
    expect(await q("select parent_id from reminders_sent where playdate_id = $1", [playdate])).toEqual([{ parent_id: alex }]);
    await q("delete from playdates where id = $1", [playdate]);
    expect(await q("select 1 from reminders_sent where playdate_id = $1", [playdate])).toEqual([]);
  });
});

describe.skipIf(!apiEnabled)("the stores (T59)", () => {
  let stores: typeof import("@/lib/db/notification-settings");
  beforeAll(async () => {
    stores = await import("@/lib/db/notification-settings");
  });
  const CHOSEN = new Date("2031-03-05T12:00:00Z");

  it("saves only what is named, on the first save and after, and dates only the reminder", async () => {
    const [alex, sam] = [await parent(), await parent("Sam")];
    const { settingsStore } = stores;
    expect(await settingsStore.read(alex)).toEqual({ newInvites: true, replies: false, reminder: "off" });
    await settingsStore.save(alex, { reminder: "day" }, CHOSEN);
    await settingsStore.save(alex, { replies: true }, new Date("2031-03-09T12:00:00Z"));
    await settingsStore.save(alex, { newInvites: false }, new Date("2031-03-09T12:00:00Z"));
    expect(await settingsStore.read(alex)).toEqual({ newInvites: false, replies: true, reminder: "day" });
    expect(await q("select reminder_set_at from notification_settings where parent_id = $1", [alex])).toEqual([{ reminder_set_at: CHOSEN }]);
    expect(await settingsStore.read(sam)).toEqual({ newInvites: true, replies: false, reminder: "off" });
  });

  it("a reply reaches the organizer's devices only while their Replies switch is on", async () => {
    const [alex, priya] = [await parent(), await parent("Priya")];
    const [phone] = [await device(alex), await device(priya)];
    const playdate = await confirmed(alex);
    const inviteId = await invite(alex, playdate, priya);
    expect(await stores.replyStore.load(inviteId)).toBeNull();
    await stores.settingsStore.save(alex, { replies: true }, CHOSEN);
    const reply = await stores.replyStore.load(inviteId);
    expect(reply).toMatchObject({ playdateId: playdate, title: "Playdate: Mia & Noor", friendName: "Priya Shah" });
    expect(reply!.devices.map((d) => d.target.endpoint)).toEqual([phone]);
    expect(JSON.stringify(reply)).not.toContain("Secret words");
    await stores.settingsStore.save(alex, { replies: false }, CHOSEN);
    expect(await stores.replyStore.load(inviteId)).toBeNull();
  });

  it("the tick run twice in a row reminds each parent who is coming and asked for it, once", async () => {
    const people = { alex: await parent(), yes: await parent("Yes"), no: await parent("No"), stale: await parent("Stale"), off: await parent("Off") };
    const playdate = await confirmed(people.alex);
    const yesInvite = await invite(people.alex, playdate, people.yes, { kind: "yes" });
    await invite(people.alex, playdate, people.no, { kind: "no" });
    await invite(people.alex, playdate, people.stale, { kind: "yes", version: 2 }); // not this time version (KD-10)
    await invite(people.alex, playdate, people.off, { kind: "yes" });
    await invite(people.alex, playdate, null, { kind: "yes" }); // a text friend
    const devices: Record<string, string> = {};
    for (const [name, id] of Object.entries(people)) {
      devices[await device(id)] = name;
      if (name !== "off") await stores.settingsStore.save(id, { reminder: "hour" }, CHOSEN);
    }

    const push = recordingPush();
    // Other tests' playdates may be due too: only this playdate's parents are counted.
    const tick = () => runReminders({ store: stores.reminderStore, sender: push.sender }, new Date("2031-03-10T14:00:00Z"));
    const mine = () => push.sent.flatMap((s) => (devices[s.target.endpoint] ? [[devices[s.target.endpoint], s.message.url]] : [])).sort();
    await tick();
    const once = [["alex", `/playdates/${playdate}`], ["yes", `/invites/${yesInvite}`]];
    expect(mine()).toEqual(once);
    await tick();
    expect(mine()).toEqual(once);
  });
});
