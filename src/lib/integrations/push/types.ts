// The push port (CLAUDE.md "Integrations", T57): one notification to one device a parent turned notifications on in.

/** What the browser gave when the parent turned notifications on. Secret: whoever holds it can send to that device. Never logged. */
export type PushTarget = { endpoint: string; p256dh: string; auth: string };

/** Encrypted for the device. `url` is the Kindred page a tap opens, as a path ("/playdates/…"). */
export type PushMessage = { title: string; body: string; url: string };

/** `gone`: the device's subscription has ended, so it should be removed. `failed`: anything else; nothing is retried. */
export type PushResult = "sent" | "gone" | "failed";

/** Never throws: a notification that can't be sent must not undo what the parent just did. */
export type PushSender = { send(target: PushTarget, message: PushMessage): Promise<PushResult> };
