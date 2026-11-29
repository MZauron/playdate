// The devices notifications go to (push_subscriptions). Server only: their addresses and keys go only to the push port.
import "server-only";
import type { Device, DropDevices } from "@/lib/domain/send-push";
import { adminClient } from "./admin";

/** Each of these parents' devices, by parent id. */
export async function devicesOf(parentIds: readonly string[]): Promise<Map<string, Device[]>> {
  const devices = new Map<string, Device[]>();
  if (!parentIds.length) return devices;
  const { data, error } = await adminClient()
    .from("push_subscriptions")
    .select("id, parent_id, endpoint, p256dh, auth")
    .in("parent_id", [...new Set(parentIds)]);
  if (error) throw new Error(`load devices failed: ${error.code}`);
  for (const { id, parent_id, ...target } of data) devices.set(parent_id, [...(devices.get(parent_id) ?? []), { id, target }]);
  return devices;
}

export const dropDevices: DropDevices = async (devices) => {
  // The address and keys too: a device whose notifications were turned on again while this was being sent stays.
  await Promise.all(
    devices.map(async ({ id, target }) => {
      const { error } = await adminClient().from("push_subscriptions").delete().match({ id, ...target });
      if (error) throw new Error(`drop device failed: ${error.code}`);
    }),
  );
};
