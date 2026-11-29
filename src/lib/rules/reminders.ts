// KD-21 (Q42, the owner's answer 2026-11-20; T59): a parent who asked for it gets one reminder before each confirmed playdate they
// are going to. This decides when it is due; that it goes once per start time is the database's job (claim_reminder). Pure.
import { mayCheckIn, type CheckInPoster, type CheckInTarget } from "./checkins";
import { REMINDER_HOURS } from "./config";

export const REMINDERS = ["off", "hour", "day"] as const;
export type Reminder = (typeof REMINDERS)[number];

export type ReminderTarget = CheckInTarget & { confirmedAt: Date | null };

/**
 * Due from the chosen time before the start until the start, for the organizer and the parents who are coming (KD-18's reading).
 * Never when that moment had already passed as the playdate was confirmed or the parent chose the reminder: "1 day before" must
 * not arrive three hours before.
 */
export function reminderDue(target: ReminderTarget, parent: CheckInPoster, setting: { reminder: Reminder; setAt: Date }, now: Date): boolean {
  if (setting.reminder === "off" || target.status !== "confirmed" || !target.finalStart || !target.confirmedAt) return false;
  const due = new Date(target.finalStart.getTime() - REMINDER_HOURS[setting.reminder] * 3_600_000);
  return now >= due && now < target.finalStart && target.confirmedAt <= due && setting.setAt <= due && mayCheckIn(target, parent);
}
