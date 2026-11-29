// public/sw.js run on its own (T57): what a push shows, and which page a tap opens.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const ORIGIN = "https://kindred.test";

function worker(windows: { focus: () => Promise<void>; navigate: (url: string) => Promise<void> }[] = []) {
  const heard = new Map<string, (event: unknown) => void>();
  const showNotification = vi.fn(async () => {});
  const openWindow = vi.fn(async () => {});
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, listener: (event: unknown) => void) => heard.set(type, listener),
    registration: { showNotification },
    clients: { matchAll: async () => windows, openWindow, claim: vi.fn() },
    skipWaiting: vi.fn(),
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL });
  async function fire(type: string, event: object) {
    let work: Promise<unknown> | undefined;
    heard.get(type)!({ ...event, waitUntil: (promise: Promise<unknown>) => (work = promise) });
    await work;
  }
  const tap = (url: unknown) => fire("notificationclick", { notification: { close: vi.fn(), data: { url } } });
  return { fire, tap, showNotification, openWindow, heard };
}

describe("the service worker's notifications", () => {
  it("shows the title and text, with the page to open", async () => {
    const w = worker();
    await w.fire("push", { data: { json: () => ({ title: "Alex invited Noor", body: "Sat, Nov 28", url: "/invites/1" }) } });
    expect(w.showNotification).toHaveBeenCalledWith("Alex invited Noor", { body: "Sat, Nov 28", icon: "/icons/icon-192.png", data: { url: "/invites/1" } });
  });
  it("still shows Kindred for a push it can't read", async () => {
    const w = worker();
    await w.fire("push", { data: null });
    expect(w.showNotification).toHaveBeenCalledWith("Kindred", { body: "", icon: "/icons/icon-192.png", data: { url: "/" } });
  });
  it("opens the page, in the open window when there is one", async () => {
    const closed = worker();
    await closed.tap("/invites/1");
    expect(closed.openWindow).toHaveBeenCalledWith(`${ORIGIN}/invites/1`);
    const open = { focus: vi.fn(async () => {}), navigate: vi.fn(async () => {}) };
    const w = worker([open]);
    await w.tap("/playdates/2");
    expect(open.focus).toHaveBeenCalled();
    expect(open.navigate).toHaveBeenCalledWith(`${ORIGIN}/playdates/2`);
    expect(w.openWindow).not.toHaveBeenCalled();
  });
  it("opens Home instead of any page that isn't Kindred's", async () => {
    for (const url of ["https://evil.example/x", "//evil.example/x", "javascript:alert(1)"]) {
      const w = worker();
      await w.tap(url);
      expect(w.openWindow, url).toHaveBeenCalledWith(`${ORIGIN}/`);
    }
  });
  it("answers no request", () => {
    expect([...worker().heard.keys()].sort()).toEqual(["activate", "install", "notificationclick", "push"]);
  });
});
