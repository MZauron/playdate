"use server";

import { requireParent } from "@/lib/auth/require-parent";
import { settingsStore } from "@/lib/db/notification-settings";
import { pushStore } from "@/lib/db/push";
import { saveSettings, settingsLimiter, type SettingsSaved } from "@/lib/domain/notification-settings";
import { isPushOn, pushLimiter, turnOffPush, turnOnPush, type PushSaved } from "@/lib/domain/push";

/** T57: saves this device for the signed-in parent. The address and keys come from their browser and are checked; never logged. */
export async function turnOnPushAction(subscription: unknown): Promise<PushSaved> {
  const { user } = await requireParent();
  const result = await turnOnPush({ store: pushStore, limiter: pushLimiter }, user.id, subscription);
  if (!result.ok) console.info(`push_on failed code=${result.code}`);
  return result;
}

export async function turnOffPushAction(endpoint: unknown): Promise<void> {
  const { user } = await requireParent();
  await turnOffPush(pushStore, user.id, endpoint);
}

export async function isPushOnAction(endpoint: unknown): Promise<boolean> {
  const { user } = await requireParent();
  return isPushOn(pushStore, user.id, endpoint);
}

/** T59: saves the signed-in parent's own choices, only the ones named. */
export async function saveNotificationSettingsAction(patch: unknown): Promise<SettingsSaved> {
  const { user } = await requireParent();
  const result = await saveSettings({ store: settingsStore, limiter: settingsLimiter }, user.id, patch, new Date());
  if (!result.ok) console.info(`notification_settings failed code=${result.code}`);
  return result;
}
