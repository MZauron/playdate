// Chooses push by env (PUSH_MODE). Live without its three VAPID settings behaves like fake, and Account doesn't offer notifications.
import "server-only";
import { env } from "@/env";
import { fakePush } from "./fake";
import { livePush, type VapidDetails } from "./live";
import type { PushSender } from "./types";

export type { PushMessage, PushResult, PushSender, PushTarget } from "./types";

function vapid(): VapidDetails | null {
  const { PUSH_MODE, VAPID_SUBJECT: subject, VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = env;
  return PUSH_MODE === "live" && subject && publicKey && privateKey ? { subject, publicKey, privateKey } : null;
}

let live: PushSender | undefined;

export function pushSender(): PushSender {
  const details = vapid();
  return details ? (live ??= livePush(details)) : fakePush;
}

/** The public key a browser needs to turn notifications on (made to be shared); null when push is off here. */
export function pushPublicKey(): string | null {
  return vapid()?.publicKey ?? null;
}
