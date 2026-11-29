// PUSH_MODE=fake: nothing leaves the server. Tests use recordingPush to see what would have been sent.
import type { PushMessage, PushResult, PushSender, PushTarget } from "./types";

export const fakePush: PushSender = { send: async () => "sent" };

export function recordingPush(result: (target: PushTarget) => PushResult = () => "sent") {
  const sent: { target: PushTarget; message: PushMessage }[] = [];
  const sender: PushSender = {
    async send(target, message) {
      sent.push({ target, message });
      return result(target);
    },
  };
  return { sender, sent };
}
