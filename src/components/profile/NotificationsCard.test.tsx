import { renderToStaticMarkup as html } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/profile/push-actions", () => ({ turnOnPushAction: vi.fn(), turnOffPushAction: vi.fn(), isPushOnAction: vi.fn() }));
const { NotificationsPanel } = await import("./NotificationsCard");
const { leaveDevice, subscribe } = await import("@/components/push/browser");

const panel = (state: Parameters<typeof NotificationsPanel>[0]["state"], error: string | null = null) =>
  html(<NotificationsPanel state={state} pending={false} error={error} onTurnOn={() => {}} onTurnOff={() => {}} />);

describe("Notifications on Account (T57)", () => {
  it("offers Turn on notifications, or says they're on with Turn off", () => {
    expect(panel("off")).toContain(">Turn on notifications<");
    expect(panel("on")).toContain("✓ On for this device");
    expect(panel("on")).toContain(">Turn off<");
    for (const state of ["on", "off"] as const) expect(panel(state)).toMatch(/h-11/);
    expect(panel("off")).not.toContain("bg-accent");
  });
  it("has no button while checking or when this browser can't, and says what to do", () => {
    for (const state of ["checking", "blocked", "unsupported", "needs_home_screen"] as const) expect(panel(state)).not.toContain("<button");
    expect(panel("needs_home_screen")).toContain("add Kindred to your Home Screen");
    expect(panel("blocked")).toContain("blocked");
  });
  it("announces an error", () => {
    expect(panel("off", "Try again")).toContain('role="alert"');
  });
});

describe("this browser", () => {
  afterEach(() => vi.unstubAllGlobals());

  function browser({ permission = "granted", subscription = null as unknown, subscribeWith = vi.fn() } = {}) {
    const pushManager = { getSubscription: vi.fn(async () => subscription), subscribe: subscribeWith };
    const registration = { pushManager };
    const register = vi.fn(async () => registration);
    vi.stubGlobal("window", { PushManager: class {}, Notification: class {} });
    vi.stubGlobal("Notification", { requestPermission: vi.fn(async () => permission) });
    vi.stubGlobal("navigator", { serviceWorker: { register, getRegistration: async () => registration, ready: Promise.resolve(registration) } });
    return { pushManager, register };
  }

  it("doesn't subscribe when the parent says no", async () => {
    const { pushManager, register } = browser({ permission: "denied" });
    expect(await subscribe("key")).toBeNull();
    expect(register).not.toHaveBeenCalled();
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });
  it("starts again when it was subscribed with an older key", async () => {
    const old = { unsubscribe: vi.fn(async () => true) };
    const fresh = { endpoint: "new" };
    const subscribeWith = vi.fn().mockRejectedValueOnce(new Error("InvalidStateError")).mockResolvedValueOnce(fresh);
    browser({ subscription: old, subscribeWith });
    expect(await subscribe("key")).toBe(fresh);
    expect(old.unsubscribe).toHaveBeenCalled();
    expect(subscribeWith).toHaveBeenLastCalledWith({ userVisibleOnly: true, applicationServerKey: "key" });
  });
  it("signing out ends this browser's notifications and names the device", async () => {
    const subscription = { endpoint: "https://push.example/me", unsubscribe: vi.fn(async () => true) };
    browser({ subscription });
    expect(await leaveDevice()).toBe("https://push.example/me");
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });
  it("signing out never waits on the browser, and works without notifications", async () => {
    browser({ subscription: { endpoint: "https://push.example/me", unsubscribe: () => new Promise(() => {}) } });
    expect(await leaveDevice(5)).toBe("https://push.example/me");
    vi.stubGlobal("navigator", {});
    expect(await leaveDevice()).toBeNull();
  });
});
