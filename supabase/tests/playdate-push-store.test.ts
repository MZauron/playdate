// T58: who a playdate's news goes to (src/lib/db/playdate-push.ts), through the local Supabase API: only the organizer's own playdate,
// only invited parents with a Kindred account, with their own devices; no message, place, number or hash; gone devices are dropped.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { apiEnabled, closeDb, q } from "./helpers";

const users: string[] = [];
const KEYS = { p256dh: "B".repeat(87), auth: "a".repeat(22) };

async function parent(name: string): Promise<string> {
  const id = randomUUID();
  users.push(id);
  await q("insert into auth.users (id, phone) values ($1, $2)", [id, `1${Math.floor(1_000_000_000 + Math.random() * 9_000_000_000)}`]);
  await q("insert into profiles (id, first_name, phone_hash) values ($1, $2, $3)", [id, name, `own-${id}`]);
  return id;
}
async function device(parentId: string) {
  const endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;
  const [row] = await q<{ id: string }>("insert into push_subscriptions (parent_id, endpoint, p256dh, auth) values ($1, $2, $3, $4) returning id", [parentId, endpoint, KEYS.p256dh, KEYS.auth]);
  return { id: row!.id, target: { endpoint, ...KEYS } };
}
/** A friend of `ownerId` invited to the playdate: on Kindred when `account` is given, else a text friend. */
async function invite(ownerId: string, playdateId: string, account: string | null) {
  const [f] = await q<{ id: string }>(
    "insert into friends (owner_id, parent_name, label, phone_hash, kindred_user_id) values ($1, 'Private Surname', 'Friend', $2, $3) returning id",
    [ownerId, `friend-hash-${randomUUID()}`, account],
  );
  const [i] = await q<{ id: string }>(
    "insert into invites (playdate_id, organizer_id, friend_id, channel, token_hash, invitee_user_id) values ($1, $2, $3, $4, $5, $6) returning id",
    [playdateId, ownerId, f!.id, account ? "app" : "text", `token-hash-${randomUUID()}`, account],
  );
  return { inviteId: i!.id, friendId: f!.id };
}

describe.skipIf(!apiEnabled)("playdate news (T58)", () => {
  let newsStore: typeof import("@/lib/db/playdate-push").newsStore;
  beforeAll(async () => {
    ({ newsStore } = await import("@/lib/db/playdate-push"));
  });
  afterAll(async () => {
    await q("delete from playdates where organizer_id = any($1)", [users]); // organizers first (see NEXT.md T24)
    await q("delete from auth.users where id = any($1)", [users]);
    await closeDb();
  });

  it("finds the invited Kindred parents and their devices, for the organizer only, and nothing private", async () => {
    const [alex, priya, maya, sam] = [await parent("Alex"), await parent("Priya"), await parent("Maya"), await parent("Sam")];
    const [p] = await q<{ id: string }>(
      `insert into playdates (organizer_id, title, mode, start_at, end_at, message, place_name, links_expire_at)
       values ($1, 'Playdate: Mia & Noor', 'set_time', '2030-11-15 19:00+00', '2030-11-15 21:00+00', 'Secret words', 'Secret park', '2030-11-16 09:00+00') returning id`,
      [alex],
    );
    const toPriya = await invite(alex, p!.id, priya);
    const toMaya = await invite(alex, p!.id, maya);
    await invite(alex, p!.id, null); // a text friend
    const [phone, tablet] = [await device(priya), await device(priya)];
    await device(alex);
    await device(sam); // not invited

    await q("insert into notification_settings (parent_id, new_invites) values ($1, false)", [maya]); // T59

    const news = await newsStore.load(alex, p!.id);
    expect(news).toMatchObject({ organizerFirstName: "Alex", title: "Playdate: Mia & Noor", start: new Date("2030-11-15T19:00:00Z"), end: new Date("2030-11-15T21:00:00Z") });
    expect(news!.invites).toHaveLength(2);
    expect(news!.invites).toEqual(expect.arrayContaining([
      { ...toPriya, newInvites: true, devices: expect.arrayContaining([phone, tablet]) },
      { ...toMaya, newInvites: false, devices: [] },
    ]));
    expect(JSON.stringify(news)).not.toMatch(/Secret|Private Surname|hash/);
    expect(await newsStore.load(sam, p!.id)).toBeNull();
    expect(await newsStore.load(priya, p!.id)).toBeNull();

    // Once confirmed, the final time.
    await q("update playdates set status = 'confirmed', confirmed_at = now(), final_start_at = '2030-11-15 20:00+00', final_end_at = '2030-11-15 21:00+00' where id = $1", [p!.id]);
    expect((await newsStore.load(alex, p!.id))!.start).toEqual(new Date("2030-11-15T20:00:00Z"));
  });

  it("drops gone devices, but not one turned on again with new keys meanwhile", async () => {
    const priya = await parent("Priya");
    const [gone, renewed, kept] = [await device(priya), await device(priya), await device(priya)];
    await q("update push_subscriptions set auth = $2 where id = $1", [renewed.id, "z".repeat(22)]);
    await newsStore.dropDevices([gone, renewed]);
    const left = await q<{ id: string }>("select id from push_subscriptions where parent_id = $1", [priya]);
    expect(left.map((r) => r.id).sort()).toEqual([renewed.id, kept.id].sort());
  });
});
