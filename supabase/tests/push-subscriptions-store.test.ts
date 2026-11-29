// push_subscriptions and save_push_subscription (migration 0018, T57): server only; one row per device; another parent takes over a
// device only with its own keys; the 10 newest are kept; gone with the account. The store runs through the local API.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { apiEnabled, closeDb, enabled, failsAs, q } from "./helpers";

const DENIED = "42501";
const users: string[] = [];
const key = (letter: string) => ({ p256dh: letter.repeat(87), auth: letter.repeat(22) });
const device = () => `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;

async function parent(): Promise<string> {
  const id = randomUUID();
  users.push(id);
  await q("insert into auth.users (id, phone) values ($1, $2)", [id, `1${Math.floor(1_000_000_000 + Math.random() * 9_000_000_000)}`]);
  await q("insert into profiles (id, first_name, phone_hash) values ($1, 'Alex', $2)", [id, `own-${id}`]);
  return id;
}
const save = async (parentId: string, endpoint: string, { p256dh, auth } = key("A")) =>
  (await q<{ ok: boolean }>("select save_push_subscription($1, $2, $3, $4) as ok", [parentId, endpoint, p256dh, auth]))[0]!.ok;
const devices = async (parentId: string) =>
  (await q<{ endpoint: string }>("select endpoint from push_subscriptions where parent_id = $1 order by created_at", [parentId])).map((r) => r.endpoint);

afterAll(async () => {
  if (users.length) await q("delete from auth.users where id = any($1)", [users]);
  await closeDb();
});

describe.skipIf(!enabled)("push subscriptions (T57)", () => {
  it("can't be read or written by anon or a signed-in parent, even their own; the function is server only", async () => {
    const alex = await parent();
    await save(alex, device());
    for (const who of ["anon", { userId: alex }] as const) {
      expect(await failsAs(who, "select id from push_subscriptions")).toBe(DENIED);
      expect(await failsAs(who, `insert into push_subscriptions (parent_id, endpoint, p256dh, auth) values ('${alex}', '${device()}', '${key("B").p256dh}', '${key("B").auth}')`)).toBe(DENIED);
      expect(await failsAs(who, `update push_subscriptions set auth = '${key("B").auth}'`)).toBe(DENIED);
      expect(await failsAs(who, `delete from push_subscriptions where parent_id = '${alex}'`)).toBe(DENIED);
      expect(await failsAs(who, `select save_push_subscription('${alex}', '${device()}', '${key("B").p256dh}', '${key("B").auth}')`)).toBe(DENIED);
    }
  });

  it("keeps one row per device, with the newest keys", async () => {
    const alex = await parent();
    const phone = device();
    expect(await save(alex, phone)).toBe(true);
    expect(await save(alex, phone, key("B"))).toBe(true);
    expect(await q("select p256dh, auth from push_subscriptions where endpoint = $1", [phone])).toEqual([key("B")]);
  });

  it("moves a device to another parent only with that browser's keys", async () => {
    const [alex, sam] = [await parent(), await parent()];
    const phone = device();
    await save(alex, phone);
    expect(await save(sam, phone, key("B"))).toBe(false);
    expect(await save(sam, phone, { ...key("A"), auth: key("B").auth })).toBe(false);
    expect(await devices(alex)).toEqual([phone]);
    expect(await save(sam, phone)).toBe(true);
    expect(await devices(alex)).toEqual([]);
    expect(await devices(sam)).toEqual([phone]);
  });

  it("keeps a parent's 10 newest devices, and leaves other parents' alone", async () => {
    const [alex, sam] = [await parent(), await parent()];
    const others = device();
    await save(sam, others);
    const all = Array.from({ length: 12 }, device);
    for (const phone of all) await save(alex, phone);
    expect(await devices(alex)).toEqual(all.slice(2));
    expect(await devices(sam)).toEqual([others]);
  });

  it("refuses an address that isn't https or is too long, and keys of the wrong shape", async () => {
    const alex = await parent();
    for (const [endpoint, keys] of [
      ["http://fcm.googleapis.com/x", key("A")],
      [`https://fcm.googleapis.com/${"x".repeat(1000)}`, key("A")],
      [device(), { ...key("A"), p256dh: "short" }],
      [device(), { ...key("A"), auth: "=".repeat(22) }],
    ] as const) await expect(save(alex, endpoint, keys)).rejects.toThrow();
  });

  it("goes with the account", async () => {
    const alex = await parent();
    const phone = device();
    await save(alex, phone);
    await q("delete from auth.users where id = $1", [alex]);
    expect(await q("select id from push_subscriptions where endpoint = $1", [phone])).toEqual([]);
  });
});

describe.skipIf(!apiEnabled)("the push store (T57)", () => {
  it("saves, finds and removes only the parent's own device", async () => {
    const { pushStore } = await import("@/lib/db/push");
    const [alex, sam] = [await parent(), await parent()];
    const phone = device();
    expect(await pushStore.save(alex, { endpoint: phone, ...key("A") })).toBe(true);
    expect(await pushStore.save(sam, { endpoint: phone, ...key("B") })).toBe(false);
    expect(await pushStore.has(alex, phone)).toBe(true);
    expect(await pushStore.has(sam, phone)).toBe(false);
    await pushStore.remove(sam, phone);
    expect(await pushStore.has(alex, phone)).toBe(true);
    await pushStore.remove(alex, phone);
    expect(await pushStore.has(alex, phone)).toBe(false);
  });
});
