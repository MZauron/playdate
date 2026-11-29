import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup as html } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import manifest from "@/app/manifest";
import { InstallOfferCard } from "./InstallCard";
import { installOffer, isApple } from "./install";

const facts = { installed: false, dismissed: false, apple: false, canPrompt: false };

describe("whether Home offers it (T56)", () => {
  it("shows the steps on iPhone, the browser's prompt where there is one, nothing elsewhere", () => {
    expect(installOffer({ ...facts, apple: true })).toBe("steps");
    expect(installOffer({ ...facts, canPrompt: true })).toBe("prompt");
    expect(installOffer(facts)).toBeNull();
  });
  it("never once it is installed or dismissed", () => {
    for (const apple of [true, false]) {
      expect(installOffer({ ...facts, apple, canPrompt: true, installed: true })).toBeNull();
      expect(installOffer({ ...facts, apple, canPrompt: true, dismissed: true })).toBeNull();
    }
  });
  it("knows an iPad that says it is a Mac by its touch screen", () => {
    expect(isApple("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5)).toBe(true);
    expect(isApple("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
    expect(isApple("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
    expect(isApple("Mozilla/5.0 (Linux; Android 15)", 5)).toBe(false);
  });
});

describe("in the browser", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  /** A browser with this storage; `fire` sends an event to what install.ts listens for. */
  async function browser(storage: Pick<Storage, "getItem" | "setItem">) {
    const heard = new Map<string, (event: unknown) => void>();
    vi.stubGlobal("window", {
      addEventListener: (type: string, listener: (event: unknown) => void) => heard.set(type, listener),
      matchMedia: () => ({ matches: false }),
    });
    vi.stubGlobal("navigator", { userAgent: "Android", maxTouchPoints: 5 });
    vi.stubGlobal("localStorage", storage);
    vi.resetModules();
    const install = await import("./install");
    return { install, fire: (type: string, event: unknown = {}) => heard.get(type)!(event) };
  }
  const memory = () => {
    const kept = new Map<string, string>();
    return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  };

  it("keeps the browser's prompt for Home, and the offer is gone for good after it, also after a reload", async () => {
    const storage = memory();
    const first = await browser(storage);
    const changed = vi.fn();
    first.install.subscribeInstall(changed);
    expect(first.install.currentInstallOffer()).toBeNull();
    const event = { preventDefault: vi.fn(), prompt: vi.fn(async () => {}) };
    first.fire("beforeinstallprompt", event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(first.install.currentInstallOffer()).toBe("prompt");
    await first.install.promptInstall();
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(first.install.currentInstallOffer()).toBeNull();

    const reloaded = await browser(storage);
    reloaded.fire("beforeinstallprompt", event);
    expect(reloaded.install.currentInstallOffer()).toBeNull();
  });
  it("Not now works even when storage is blocked", async () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    const { install, fire } = await browser({ getItem: blocked, setItem: blocked });
    fire("beforeinstallprompt", { preventDefault: () => {}, prompt: async () => {} });
    expect(install.currentInstallOffer()).toBe("prompt");
    install.dismissInstall();
    expect(install.currentInstallOffer()).toBeNull();
  });
});

describe("the offer", () => {
  const card = (offer: "steps" | "prompt") => html(<InstallOfferCard offer={offer} onAdd={() => {}} onDismiss={() => {}} />);
  it("lists the iPhone steps, with Got it", () => {
    const markup = card("steps");
    expect(markup).toContain("Add Kindred to your Home Screen");
    expect(markup.match(/<li/g)).toHaveLength(3);
    expect(markup).toContain("Got it");
    expect(markup.match(/<button/g)).toHaveLength(1);
  });
  it("has Add to Home Screen and Not now elsewhere, teal and 44 px", () => {
    const markup = card("prompt");
    expect(markup).toContain(">Add to Home Screen<");
    expect(markup).toContain(">Not now<");
    expect(markup).not.toContain("<li");
    expect(markup).not.toContain("bg-accent");
    expect(markup.match(/h-11/g)).toHaveLength(2);
  });
});

describe("the installable app", () => {
  it("has PNG icons of the sizes it says (192, 512 and a maskable one)", () => {
    const icons = manifest().icons!;
    expect(icons.map((i) => `${i.sizes} ${i.purpose}`)).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
    for (const icon of icons) {
      const png = readFileSync(`public${icon.src}`);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
    }
    expect(existsSync("public/icons/apple-touch-icon.png")).toBe(true);
  });
  it("has a service worker that stores nothing and answers no request", () => {
    const worker = readFileSync("public/sw.js", "utf8");
    expect(worker).not.toMatch(/caches\.|addEventListener\("fetch"|indexedDB/);
  });
  it("is not set up on a friend's link, the preview or a friend link page", () => {
    for (const layout of ["src/app/layout.tsx", "src/app/r/[token]/page.tsx"]) expect(readFileSync(layout, "utf8")).not.toContain("InstallReady");
  });
});
