import { describe, expect, it } from "vitest";
import { parseEnv } from "@/env";

const valid = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54521",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  PHONE_HASH_KEY: "k".repeat(32),
  PUBLIC_LINK_BASE: "https://kindred.test",
};

describe("parseEnv", () => {
  it("defaults NODE_ENV to development", () => {
    expect(parseEnv(valid).NODE_ENV).toBe("development");
  });

  it("fails fast and names the bad variable, not its value", () => {
    expect(() => parseEnv({ ...valid, NODE_ENV: "secret-value" })).toThrow(/NODE_ENV/);
    expect(() => parseEnv({ ...valid, NODE_ENV: "secret-value" })).not.toThrow(/secret-value/);
  });

  it("names every missing variable", () => {
    expect(() => parseEnv({})).toThrow(/NEXT_PUBLIC_SUPABASE_URL.*NEXT_PUBLIC_SUPABASE_ANON_KEY.*SUPABASE_SERVICE_ROLE_KEY.*PHONE_HASH_KEY.*PUBLIC_LINK_BASE/);
  });

  it("refuses a phone hash key shorter than 32 characters, without printing it", () => {
    const short = "short-key-value";
    expect(() => parseEnv({ ...valid, PHONE_HASH_KEY: short })).toThrow(/PHONE_HASH_KEY/);
    expect(() => parseEnv({ ...valid, PHONE_HASH_KEY: short })).not.toThrow(new RegExp(short));
  });

  it("drops a trailing slash from the link base and defaults the AI to the built-in suggestions", () => {
    const env = parseEnv({ ...valid, PUBLIC_LINK_BASE: "https://kindred.test/" });
    expect(env.PUBLIC_LINK_BASE).toBe("https://kindred.test");
    expect(env.AI_MODE).toBe("fake");
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
  });

  it("defaults push to fake, treats empty VAPID settings as none, and never prints a bad key (T57)", () => {
    expect(parseEnv({ ...valid, VAPID_SUBJECT: "", VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "" })).toMatchObject({ PUSH_MODE: "fake", VAPID_PRIVATE_KEY: undefined });
    expect(parseEnv({ ...valid, VAPID_SUBJECT: "mailto:hello@kindred.test" }).VAPID_SUBJECT).toBe("mailto:hello@kindred.test");
    expect(() => parseEnv({ ...valid, VAPID_SUBJECT: "http://localhost" })).toThrow(/VAPID_SUBJECT/);
    expect(() => parseEnv({ ...valid, VAPID_PRIVATE_KEY: "short-secret" })).toThrow(/VAPID_PRIVATE_KEY/);
    expect(() => parseEnv({ ...valid, VAPID_PRIVATE_KEY: "short-secret" })).not.toThrow(/short-secret/);
  });

  it("defaults places to the fake list and treats an empty places key as none (T17)", () => {
    expect(parseEnv(valid).PLACES_MODE).toBe("fake");
    expect(parseEnv({ ...valid, PLACES_MODE: "live", PLACES_API_KEY: "" }).PLACES_API_KEY).toBeUndefined();
    expect(() => parseEnv({ ...valid, PLACES_MODE: "google" })).toThrow(/PLACES_MODE/);
  });

  it("treats an empty SITE_PASSWORD as no curtain and refuses one shorter than 8 characters", () => {
    expect(parseEnv({ ...valid, SITE_PASSWORD: "" }).SITE_PASSWORD).toBeUndefined();
    expect(parseEnv({ ...valid, SITE_PASSWORD: "long-enough" }).SITE_PASSWORD).toBe("long-enough");
    expect(() => parseEnv({ ...valid, SITE_PASSWORD: "short" })).toThrow(/SITE_PASSWORD/);
  });

  it("takes an optional CRON_SECRET of 32+ characters", () => {
    expect(parseEnv({ ...valid, CRON_SECRET: "" }).CRON_SECRET).toBeUndefined();
    expect(parseEnv({ ...valid, CRON_SECRET: "c".repeat(32) }).CRON_SECRET).toBe("c".repeat(32));
    expect(() => parseEnv({ ...valid, CRON_SECRET: "short" })).toThrow(/CRON_SECRET/);
  });
});
