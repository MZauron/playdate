import { afterEach, describe, expect, it, vi } from "vitest";

const sendNotification = vi.fn();
vi.mock("web-push", () => ({ sendNotification }));
const { livePush } = await import("./live");
const { recordingPush } = await import("./fake");

const vapid = { subject: "https://kindred.test", publicKey: "p", privateKey: "s" };
const target = { endpoint: "https://fcm.googleapis.com/fcm/send/secret-device", p256dh: "k", auth: "a" };
const message = { title: "Alex invited Noor", body: "Sat, Nov 28", url: "/invites/1" };

describe("live push (T57)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sends the message to that device, signed, kept for a day at most, with a time limit", async () => {
    sendNotification.mockResolvedValueOnce({ statusCode: 201 });
    expect(await livePush(vapid).send(target, message)).toBe("sent");
    expect(sendNotification).toHaveBeenCalledWith(
      { endpoint: target.endpoint, keys: { p256dh: "k", auth: "a" } },
      JSON.stringify(message),
      { vapidDetails: vapid, TTL: 86_400, timeout: 10_000 },
    );
  });
  it("says gone when the subscription has ended, failed for anything else, and never throws or logs", async () => {
    const logs = (["log", "info", "warn", "error"] as const).map((name) => vi.spyOn(console, name));
    for (const [statusCode, result] of [[404, "gone"], [410, "gone"], [403, "failed"], [500, "failed"], [undefined, "failed"]] as const) {
      sendNotification.mockRejectedValueOnce(Object.assign(new Error(target.endpoint), { statusCode }));
      expect(await livePush(vapid).send(target, message)).toBe(result);
    }
    for (const log of logs) expect(log).not.toHaveBeenCalled();
  });
});

describe("the fake", () => {
  it("keeps what would have been sent and answers as told", async () => {
    const push = recordingPush(() => "gone");
    expect(await push.sender.send(target, message)).toBe("gone");
    expect(push.sent).toEqual([{ target, message }]);
  });
});

describe("which one (PUSH_MODE)", () => {
  const all = { PUSH_MODE: "live", VAPID_SUBJECT: "https://kindred.test", VAPID_PUBLIC_KEY: "p", VAPID_PRIVATE_KEY: "s" };
  async function publicKeyWith(env: object) {
    vi.resetModules();
    vi.doMock("@/env", () => ({ env }));
    return (await import("./index")).pushPublicKey();
  }
  it("is live only with all three VAPID settings; otherwise Account gets no key and offers nothing", async () => {
    expect(await publicKeyWith(all)).toBe("p");
    expect(await publicKeyWith({ ...all, PUSH_MODE: "fake" })).toBeNull();
    for (const name of ["VAPID_SUBJECT", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"]) expect(await publicKeyWith({ ...all, [name]: undefined })).toBeNull();
  });
});
