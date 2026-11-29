// How every notification goes out (T58, T59): each one once, to one device, and the devices that are gone are forgotten.
import type { PushMessage, PushSender, PushTarget } from "@/lib/integrations/push/types";

export type Device = { id: string; target: PushTarget };

/** Removes devices the push service says are gone: only if they still have that address and those keys. */
export type DropDevices = (devices: readonly Device[]) => Promise<void>;

export type SentCount = { sent: number; gone: number; failed: number };

export async function sendToDevices(
  deps: { sender: PushSender; dropDevices: DropDevices },
  pushes: readonly { device: Device; message: PushMessage }[],
): Promise<SentCount> {
  const count: SentCount = { sent: 0, gone: 0, failed: 0 };
  const gone: Device[] = [];
  await Promise.all(
    pushes.map(async ({ device, message }) => {
      const result = await deps.sender.send(device.target, message);
      count[result] += 1;
      if (result === "gone") gone.push(device);
    }),
  );
  if (gone.length) await deps.dropDevices(gone);
  return count;
}
