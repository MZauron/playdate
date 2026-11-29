// T59: each parent's notification choices (notification_settings, migration 0019), the organizer a reply goes to, and the reminders
// that may be due. Server only. A parent's choices are read and saved by their own id; no row means the defaults.
import "server-only";
import { DEFAULT_SETTINGS, type SettingsStore } from "@/lib/domain/notification-settings";
import type { ReminderCandidate, ReminderStore } from "@/lib/domain/reminders";
import type { ReplyStore } from "@/lib/domain/replies";
import type { CheckInPoster } from "@/lib/rules/checkins";
import type { Reminder } from "@/lib/rules/reminders";
import type { AnswerKind } from "@/lib/rules/types";
import { adminClient } from "./admin";
import { devicesOf, dropDevices } from "./devices";

export const settingsStore: SettingsStore = {
  async read(parentId) {
    const { data, error } = await adminClient().from("notification_settings").select("new_invites, replies, reminder").eq("parent_id", parentId).maybeSingle();
    if (error) throw new Error(`read notification settings failed: ${error.code}`);
    return data ? { newInvites: data.new_invites, replies: data.replies, reminder: data.reminder as Reminder } : DEFAULT_SETTINGS;
  },
  async save(parentId, patch, now) {
    // Only the columns named here are written; a first save takes the table's defaults for the others.
    const { error } = await adminClient()
      .from("notification_settings")
      .upsert(
        {
          parent_id: parentId,
          ...(patch.newInvites !== undefined && { new_invites: patch.newInvites }),
          ...(patch.replies !== undefined && { replies: patch.replies }),
          ...(patch.reminder !== undefined && { reminder: patch.reminder, reminder_set_at: now.toISOString() }),
        },
        { onConflict: "parent_id" },
      );
    if (error) throw new Error(`save notification settings failed: ${error.code}`);
  },
};

/** Which of these parents turned New invites off. */
export async function parentsWithoutNewInvites(parentIds: readonly string[]): Promise<Set<string>> {
  if (!parentIds.length) return new Set();
  const { data, error } = await adminClient().from("notification_settings").select("parent_id").in("parent_id", [...new Set(parentIds)]).eq("new_invites", false);
  if (error) throw new Error(`read new invites settings failed: ${error.code}`);
  return new Set(data.map((r) => r.parent_id));
}

export const replyStore: ReplyStore = {
  async load(inviteId) {
    const { data, error } = await adminClient()
      .from("invites")
      .select("organizer_id, playdate_id, playdates(title), friends(parent_name)")
      .eq("id", inviteId)
      .maybeSingle();
    if (error) throw new Error(`load reply failed: ${error.code}`);
    if (!data?.playdates || !data.friends || !(await settingsStore.read(data.organizer_id)).replies) return null;
    const devices = (await devicesOf([data.organizer_id])).get(data.organizer_id) ?? [];
    return { playdateId: data.playdate_id, title: data.playdates.title, friendName: data.friends.parent_name, devices };
  },
  dropDevices,
};

type PlaydateRow = {
  id: string;
  organizer_id: string;
  title: string;
  timezone: string;
  final_start_at: string;
  final_end_at: string;
  confirmed_at: string;
  time_version: number;
  invites: {
    id: string;
    invitee_user_id: string | null;
    answers: { kind: AnswerKind; pick_start_at: string | null; pick_end_at: string | null; time_version: number } | null;
  }[];
};

export const reminderStore: ReminderStore = {
  async candidates(from, until) {
    const db = adminClient();
    const { data: playdates, error } = await db
      .from("playdates")
      .select("id, organizer_id, title, timezone, final_start_at, final_end_at, confirmed_at, time_version, invites(id, invitee_user_id, answers(kind, pick_start_at, pick_end_at, time_version))")
      .eq("status", "confirmed")
      .gt("final_start_at", from.toISOString())
      .lte("final_start_at", until.toISOString())
      .overrideTypes<PlaydateRow[], { merge: false }>();
    if (error) throw new Error(`load reminders failed: ${error.code}`);

    const parentIds = [...new Set(playdates.flatMap((p) => [p.organizer_id, ...p.invites.flatMap((i) => i.invitee_user_id ?? [])]))];
    if (!parentIds.length) return [];
    const { data: rows, error: settingsError } = await db
      .from("notification_settings")
      .select("parent_id, reminder, reminder_set_at")
      .in("parent_id", parentIds)
      .neq("reminder", "off");
    if (settingsError) throw new Error(`load reminder settings failed: ${settingsError.code}`);
    const settings = new Map(rows.map((r) => [r.parent_id, { reminder: r.reminder as Reminder, setAt: new Date(r.reminder_set_at) }]));
    const devices = await devicesOf([...settings.keys()]);

    return playdates.flatMap((p) => {
      const candidate = (parentId: string | null, who: CheckInPoster, url: string): ReminderCandidate[] => {
        const setting = parentId && settings.get(parentId);
        const own = parentId && devices.get(parentId);
        if (!parentId || !setting || !own) return [];
        const [start, end, confirmedAt] = [new Date(p.final_start_at), new Date(p.final_end_at), new Date(p.confirmed_at)];
        return [{ parentId, playdateId: p.id, title: p.title, timezone: p.timezone, start, end, confirmedAt, who, setting, url, devices: own }];
      };
      return [
        ...candidate(p.organizer_id, { organizer: true }, `/playdates/${p.id}`),
        ...p.invites.flatMap((i) => {
          const a = i.answers?.time_version === p.time_version ? i.answers : null; // an answer for an older time doesn't count (KD-10)
          const pick = a?.pick_start_at && a.pick_end_at ? { start: new Date(a.pick_start_at), end: new Date(a.pick_end_at) } : null;
          return candidate(i.invitee_user_id, { organizer: false, answer: a && { kind: a.kind, pick } }, `/invites/${i.id}`);
        }),
      ];
    });
  },
  async claim(parentId, playdateId, start) {
    const { data, error } = await adminClient().rpc("claim_reminder", { p_parent_id: parentId, p_playdate_id: playdateId, p_starts_at: start.toISOString() });
    if (error) throw new Error(`claim_reminder failed: ${error.code}`);
    return data === true;
  },
  dropDevices,
};
