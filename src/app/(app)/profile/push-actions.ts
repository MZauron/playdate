"use server";

import { requireParent } from "@/lib/auth/require-parent";
import { pushStore } from "@/lib/db/push";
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
