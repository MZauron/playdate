// T58: who gets a playdate's news, and on which devices. Server only, scoped to the organizer's own playdate. It selects no message,
// place, phone number or hash; the devices' addresses and keys go only to the push port.
import "server-only";
import type { Device, NewsStore } from "@/lib/domain/playdate-push";
import { adminClient } from "./admin";

const date = (value: string | null) => (value ? new Date(value) : null);

export const newsStore: NewsStore = {
  async load(organizerId, playdateId) {
    const db = adminClient();
    const { data: p, error } = await db
      .from("playdates")
      .select("title, timezone, start_at, end_at, final_start_at, final_end_at, profiles(first_name), invites(id, friend_id, invitee_user_id)")
      .eq("id", playdateId)
      .eq("organizer_id", organizerId)
      .maybeSingle();
    if (error) throw new Error(`load playdate news failed: ${error.code}`);
    if (!p) return null;

    // Only parents with a Kindred account (never the organizer: nobody is their own friend, 0001).
    const invites = p.invites.flatMap((i) => (i.invitee_user_id ? [{ ...i, userId: i.invitee_user_id }] : []));
    const devices = new Map<string, Device[]>();
    if (invites.length) {
      const { data: rows, error: devicesError } = await db
        .from("push_subscriptions")
        .select("id, parent_id, endpoint, p256dh, auth")
        .in("parent_id", [...new Set(invites.map((i) => i.userId))]);
      if (devicesError) throw new Error(`load devices failed: ${devicesError.code}`);
      for (const { id, parent_id, ...target } of rows) devices.set(parent_id, [...(devices.get(parent_id) ?? []), { id, target }]);
    }
    return {
      organizerFirstName: p.profiles?.first_name ?? "",
      title: p.title,
      timezone: p.timezone,
      start: date(p.final_start_at ?? p.start_at),
      end: date(p.final_end_at ?? p.end_at),
      invites: invites.map((i) => ({ inviteId: i.id, friendId: i.friend_id, devices: devices.get(i.userId) ?? [] })),
    };
  },

  async dropDevices(devices) {
    // The address and keys too: a device whose notifications were turned on again while this was being sent stays.
    await Promise.all(
      devices.map(async ({ id, target }) => {
        const { error } = await adminClient().from("push_subscriptions").delete().match({ id, ...target });
        if (error) throw new Error(`drop device failed: ${error.code}`);
      }),
    );
  },
};
