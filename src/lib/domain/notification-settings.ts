// T59 (Q42, Q44 default): what a parent wants to be notified about, on all their devices. Pure apart from the ports passed in.
import { z } from "zod";
import { createRateLimiter, type RateLimiter } from "@/platform/rate-limit";
import { REMINDERS, type Reminder } from "@/lib/rules/reminders";

export type NotificationSettings = { newInvites: boolean; replies: boolean; reminder: Reminder };

/** Until a parent changes something (the same defaults as migration 0019). Q44 default: replies off. */
export const DEFAULT_SETTINGS: NotificationSettings = { newInvites: true, replies: false, reminder: "off" };

export type SettingsStore = {
  read(parentId: string): Promise<NotificationSettings>;
  /** Saves only what is in `patch`, so a change on one device never undoes another's. `now` is when a reminder was chosen (KD-21). */
  save(parentId: string, patch: Partial<NotificationSettings>, now: Date): Promise<void>;
};

export const settingsLimiter = createRateLimiter({ max: 60, windowMs: 10 * 60_000 });

const Patch = z
  .strictObject({ newInvites: z.boolean(), replies: z.boolean(), reminder: z.enum(REMINDERS) })
  .partial()
  .refine((patch) => Object.values(patch).some((value) => value !== undefined));

export type SettingsSaved = { ok: true } | { ok: false; code: "SETTINGS_INVALID" | "TOO_MANY" };

export async function saveSettings(deps: { store: SettingsStore; limiter: RateLimiter }, parentId: string, input: unknown, now: Date): Promise<SettingsSaved> {
  const parsed = Patch.safeParse(input);
  if (!parsed.success) return { ok: false, code: "SETTINGS_INVALID" };
  if (!deps.limiter.hit(parentId).ok) return { ok: false, code: "TOO_MANY" };
  await deps.store.save(parentId, parsed.data, now);
  return { ok: true };
}
