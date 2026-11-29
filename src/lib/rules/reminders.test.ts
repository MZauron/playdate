import { describe, expect, it } from "vitest";
import { reminderDue, type Reminder, type ReminderTarget } from "./reminders";
import { MON, NOW, range, t } from "./test-fixtures";
import type { AnswerKind, Range } from "./types";

const confirmed: ReminderTarget = { status: "confirmed", finalStart: t(MON, 10), finalEnd: t(MON, 12), confirmedAt: NOW };
const organizer = { organizer: true as const };
const setting = (reminder: Reminder, setAt = NOW) => ({ reminder, setAt });
const SUN = "2026-11-15";
const friend = (answer: { kind: AnswerKind; pick?: Range } | null) => ({ organizer: false as const, answer });

describe("KD-21 reminders", () => {
  it("KD-21a 1 hour: a minute early, then on time", () => {
    expect(reminderDue(confirmed, organizer, setting("hour"), t(MON, 8, 59))).toBe(false);
    expect(reminderDue(confirmed, organizer, setting("hour"), t(MON, 9))).toBe(true);
  });
  it("KD-21b 1 day: a minute early, then on time", () => {
    expect(reminderDue(confirmed, organizer, setting("day"), t(SUN, 9, 59))).toBe(false);
    expect(reminderDue(confirmed, organizer, setting("day"), t(SUN, 10))).toBe(true);
  });
  it("KD-21c off", () => {
    expect(reminderDue(confirmed, organizer, setting("off"), t(MON, 9, 30))).toBe(false);
  });
  it("KD-21d a late tick: a minute before the start, then at the start", () => {
    expect(reminderDue(confirmed, organizer, setting("day"), t(MON, 9, 59))).toBe(true);
    expect(reminderDue(confirmed, organizer, setting("day"), t(MON, 10))).toBe(false);
  });
  it("KD-21e not confirmed, or cancelled", () => {
    expect(reminderDue({ status: "collecting", finalStart: null, finalEnd: null, confirmedAt: null }, organizer, setting("hour"), t(MON, 9))).toBe(false);
    expect(reminderDue({ ...confirmed, status: "cancelled" }, organizer, setting("hour"), t(MON, 9))).toBe(false);
  });
  it("KD-21f a friend who said yes, no, or nothing", () => {
    const due = (answer: Parameters<typeof friend>[0]) => reminderDue(confirmed, friend(answer), setting("hour"), t(MON, 9));
    expect([due({ kind: "yes" }), due({ kind: "no" }), due(null)]).toEqual([true, false, false]);
  });
  it("KD-21g availability: a pick that overlaps the confirmed time, and one that doesn't", () => {
    const due = (pick: ReturnType<typeof range>) => reminderDue(confirmed, friend({ kind: "pick", pick }), setting("hour"), t(MON, 9));
    expect([due(range(MON, [11, 0], [12, 30])), due(range(MON, [12, 0], [13, 0]))]).toEqual([true, false]);
  });
  it("KD-21h confirmed right when the reminder was due, then after it", () => {
    expect(reminderDue({ ...confirmed, confirmedAt: t(SUN, 10) }, organizer, setting("day"), t(SUN, 10))).toBe(true);
    expect(reminderDue({ ...confirmed, confirmedAt: t(MON, 7) }, organizer, setting("day"), t(MON, 7))).toBe(false);
  });
  it("KD-21i the reminder chosen right when it was due, then after it", () => {
    expect(reminderDue(confirmed, organizer, setting("hour", t(MON, 9)), t(MON, 9, 5))).toBe(true);
    expect(reminderDue(confirmed, organizer, setting("hour", t(MON, 9, 1)), t(MON, 9, 5))).toBe(false);
  });
});
