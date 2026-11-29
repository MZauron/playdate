import { describe, expect, it, vi } from "vitest";
import { createRateLimiter } from "@/platform/rate-limit";
import { isPushEndpoint, isPushOn, turnOffPush, turnOnPush, type PushStore } from "./push";

const endpoint = "https://fcm.googleapis.com/fcm/send/abc:def";
const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
const subscription = { endpoint, expirationTime: null, keys };

function memory() {
  const rows = new Map<string, string>();
  const store: PushStore = {
    save: vi.fn(async (parentId, target) => {
      if ((rows.get(target.endpoint) ?? parentId) !== parentId) return false;
      rows.set(target.endpoint, parentId);
      return true;
    }),
    remove: vi.fn(async (parentId, e) => void (rows.get(e) === parentId && rows.delete(e))),
    has: vi.fn(async (parentId, e) => rows.get(e) === parentId),
  };
  return { store, limiter: createRateLimiter({ max: 3, windowMs: 60_000 }) };
}

describe("where the server may send (T57)", () => {
  it("takes the browsers' own push services", () => {
    for (const ok of [
      endpoint,
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://web.push.apple.com/QAbc",
      "https://wns2-bl2p.notify.windows.com/w/?token=abc",
    ]) expect(isPushEndpoint(ok), ok).toBe(true);
  });
  it("refuses every other address: plain http, ports, sign-ins, look-alikes, this machine and inside networks", () => {
    for (const bad of [
      "",
      "not a url",
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://fcm.googleapis.com:8443/x",
      "https://user:pass@fcm.googleapis.com/x",
      "https://fcm.googleapis.com@evil.example/x",
      "https://fcm.googleapis.com.evil.example/x",
      "https://evilpush.apple.com/x",
      "https://evil.example/?x=.push.apple.com",
      "https://localhost/x",
      "https://127.0.0.1/x",
      "https://169.254.169.254/latest/meta-data",
      `https://fcm.googleapis.com/${"x".repeat(1000)}`,
    ]) expect(isPushEndpoint(bad), bad).toBe(false);
  });
});

describe("turning notifications on and off (T57)", () => {
  it("saves the browser's subscription for the signed-in parent, and only that parent has it", async () => {
    const deps = memory();
    expect(await turnOnPush(deps, "alex", subscription)).toEqual({ ok: true });
    expect(deps.store.save).toHaveBeenCalledWith("alex", { endpoint, ...keys });
    expect(await isPushOn(deps.store, "alex", endpoint)).toBe(true);
    expect(await isPushOn(deps.store, "sam", endpoint)).toBe(false);
  });
  it("refuses a subscription that isn't a browser's, without storing anything", async () => {
    const deps = memory();
    for (const bad of [null, "x", {}, { endpoint }, { ...subscription, endpoint: "https://evil.example/x" }, { endpoint, keys: { ...keys, auth: "short" } }, { endpoint, keys: { ...keys, p256dh: "=".repeat(87) } }])
      expect(await turnOnPush(deps, "alex", bad)).toEqual({ ok: false, code: "PUSH_INVALID" });
    expect(deps.store.save).not.toHaveBeenCalled();
  });
  it("says it can't when the device is another parent's, and limits the tries", async () => {
    const deps = memory();
    await turnOnPush(deps, "alex", subscription);
    expect(await turnOnPush(deps, "sam", subscription)).toEqual({ ok: false, code: "PUSH_INVALID" });
    for (let i = 0; i < 2; i++) await turnOnPush(deps, "sam", subscription);
    expect(await turnOnPush(deps, "sam", subscription)).toEqual({ ok: false, code: "TOO_MANY" });
  });
  it("removes only the parent's own device, always", async () => {
    const deps = memory();
    await turnOnPush(deps, "alex", subscription);
    await turnOffPush(deps.store, "sam", endpoint);
    expect(await isPushOn(deps.store, "alex", endpoint)).toBe(true);
    for (let i = 0; i < 5; i++) await turnOffPush(deps.store, "alex", endpoint);
    expect(await isPushOn(deps.store, "alex", endpoint)).toBe(false);
    for (const bad of [null, {}, "https://evil.example/x"]) {
      await turnOffPush(deps.store, "alex", bad);
      expect(await isPushOn(deps.store, "alex", bad)).toBe(false);
    }
    expect(deps.store.remove).toHaveBeenCalledTimes(6);
  });
});
