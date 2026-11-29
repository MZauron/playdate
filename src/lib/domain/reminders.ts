// T59 (Q42): the tick's reminder step. rules/reminders.ts (KD-21) decides when one is due; the store takes each one before it is sent,
// so running the tick again, or two at once, sends nothing more. Pure apart from the ports passed in.
import { enCA, formatShortWhen } from "@/lib/i18n/en-CA";
import type { PushSender } from "@/lib/integrations/push/types";
import type { CheckInPoster } from "@/lib/rules/checkins";
import { REMINDER_HOURS } from "@/lib/rules/config";
import { reminderDue, type Reminder } from "@/lib/rules/reminders";
import type { Zone } from "@/lib/rules/types";
import { sendToDevices, type Device, type DropDevices, type SentCount } from "./send-push";

/** One parent who asked for reminders and one confirmed playdate of theirs: their own, or one they're invited to. */
export type ReminderCandidate = {
  parentId: string;
  playdateId: string;
  title: string;
  timezone: Zone;
  start: Date;
  end: Date;
  confirmedAt: Date;
  /** The organizer, or the invited parent with their current answer (KD-18's "coming"). */
  who: CheckInPoster;
  setting: { reminder: Reminder; setAt: Date };
  /** Their page for it. */
  url: string;
  devices: Device[];
};

export type ReminderStore = {
  /** Confirmed playdates that start after `from`, up to `until`, for each parent with a reminder on and a device. */
  candidates(from: Date, until: Date): Promise<ReminderCandidate[]>;
  /** Takes this reminder: true once only, and only while the playdate is still confirmed for that start. */
  claim(parentId: string, playdateId: string, start: Date): Promise<boolean>;
  dropDevices: DropDevices;
};

const LONGEST_HOURS = Math.max(...Object.values(REMINDER_HOURS));

export async function runReminders(deps: { store: ReminderStore; sender: PushSender }, now: Date): Promise<{ reminders: number } & SentCount> {
  const total = { reminders: 0, sent: 0, gone: 0, failed: 0 };
  for (const c of await deps.store.candidates(now, new Date(now.getTime() + LONGEST_HOURS * 3_600_000))) {
    const target = { status: "confirmed" as const, finalStart: c.start, finalEnd: c.end, confirmedAt: c.confirmedAt };
    if (!reminderDue(target, c.who, c.setting, now) || !(await deps.store.claim(c.parentId, c.playdateId, c.start))) continue;
    const message = { title: enCA.push.reminder, body: `${c.title.replace(/^Playdate:\s*/, "")} · ${formatShortWhen(c.start, c.end, c.timezone)}`, url: c.url };
    const count = await sendToDevices({ sender: deps.sender, dropDevices: deps.store.dropDevices }, c.devices.map((device) => ({ device, message })));
    total.reminders += 1;
    total.sent += count.sent;
    total.gone += count.gone;
    total.failed += count.failed;
  }
  return total;
}
