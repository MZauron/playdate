// PUSH_MODE=live: Web Push, straight to the browser's own push service (Apple, Google, Mozilla, Microsoft). Server only.
import "server-only";
import { sendNotification } from "web-push";
import type { PushSender } from "./types";

export type VapidDetails = { subject: string; publicKey: string; privateKey: string };

const TTL_SECONDS = 24 * 60 * 60; // a phone that is off gets it within a day, or not at all
const TIMEOUT_MS = 10_000;

export function livePush(vapidDetails: VapidDetails): PushSender {
  return {
    async send({ endpoint, p256dh, auth }, message) {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), { vapidDetails, TTL: TTL_SECONDS, timeout: TIMEOUT_MS });
        return "sent";
      } catch (error) {
        // The library's error holds the endpoint and the answer: only its status is read, and nothing of it is logged.
        const status = (error as { statusCode?: unknown }).statusCode;
        return status === 404 || status === 410 ? "gone" : "failed";
      }
    },
  };
}
