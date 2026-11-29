// T57 (Q11 default): Turn on notifications. Keeps the signed-in parent's own devices. Pure apart from the ports passed in.
import { z } from "zod";
import { createRateLimiter, type RateLimiter } from "@/platform/rate-limit";
import type { PushTarget } from "@/lib/integrations/push/types";

export type PushStore = {
  /** false when the endpoint is another parent's and the keys aren't that browser's. */
  save(parentId: string, target: PushTarget): Promise<boolean>;
  remove(parentId: string, endpoint: string): Promise<void>;
  has(parentId: string, endpoint: string): Promise<boolean>;
};

export type PushFailure = "PUSH_INVALID" | "TOO_MANY";
export type PushSaved = { ok: true } | { ok: false; code: PushFailure };

export const pushLimiter = createRateLimiter({ max: 20, windowMs: 10 * 60_000 });

// The browsers' own push services: Chrome and Android, Firefox, Safari, Edge. The server sends to the address the browser gives, so
// any other address is refused: a made-up one could point the server anywhere, inside its own network included.
const PUSH_HOSTS = ["fcm.googleapis.com"];
const PUSH_HOST_ENDINGS = [".push.services.mozilla.com", ".push.apple.com", ".notify.windows.com"];

export function isPushEndpoint(value: string): boolean {
  if (value.length > 1000 || !URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    (PUSH_HOSTS.includes(url.hostname) || PUSH_HOST_ENDINGS.some((ending) => url.hostname.endsWith(ending)))
  );
}

const Endpoint = z.string().refine(isPushEndpoint);
/** A browser's `subscription.toJSON()`. */
const Subscription = z.object({
  endpoint: Endpoint,
  keys: z.object({ p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/), auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/) }),
});

export async function turnOnPush(deps: { store: PushStore; limiter: RateLimiter }, parentId: string, input: unknown): Promise<PushSaved> {
  const parsed = Subscription.safeParse(input);
  if (!parsed.success) return { ok: false, code: "PUSH_INVALID" };
  if (!deps.limiter.hit(parentId).ok) return { ok: false, code: "TOO_MANY" };
  const { endpoint, keys } = parsed.data;
  return (await deps.store.save(parentId, { endpoint, ...keys })) ? { ok: true } : { ok: false, code: "PUSH_INVALID" };
}

/** Never limited: turning off always works. Only the parent's own device is removed. */
export async function turnOffPush(store: PushStore, parentId: string, endpoint: unknown): Promise<void> {
  const parsed = Endpoint.safeParse(endpoint);
  if (parsed.success) await store.remove(parentId, parsed.data);
}

/** Whether this device gets this parent's notifications (someone else may have turned them on in the same browser). */
export async function isPushOn(store: PushStore, parentId: string, endpoint: unknown): Promise<boolean> {
  const parsed = Endpoint.safeParse(endpoint);
  return parsed.success && (await store.has(parentId, parsed.data));
}
