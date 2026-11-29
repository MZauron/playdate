// T58: who gets a playdate's news, and on which devices. Server only, scoped to the organizer's own playdate. It selects no message,
// place, phone number or hash; the devices' addresses and keys go only to the push port.
import "server-only";
import type { NewsStore } from "@/lib/domain/playdate-push";
import { adminClient } from "./admin";
import { devicesOf, dropDevices } from "./devices";
import { parentsWithoutNewInvites } from "./notification-settings";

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
    const userIds = invites.map((i) => i.userId);
    const [devices, withoutInvites] = await Promise.all([devicesOf(userIds), parentsWithoutNewInvites(userIds)]);
    return {
      organizerFirstName: p.profiles?.first_name ?? "",
      title: p.title,
      timezone: p.timezone,
      start: date(p.final_start_at ?? p.start_at),
      end: date(p.final_end_at ?? p.end_at),
      invites: invites.map((i) => ({ inviteId: i.id, friendId: i.friend_id, newInvites: !withoutInvites.has(i.userId), devices: devices.get(i.userId) ?? [] })),
    };
  },

  dropDevices,
};
