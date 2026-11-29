"use client";

import { useState } from "react";
import { saveNotificationSettingsAction } from "@/app/(app)/profile/push-actions";
import { Chip } from "@/components/Chip";
import { cx } from "@/components/cx";
import type { NotificationSettings } from "@/lib/domain/notification-settings";
import { enCA } from "@/lib/i18n/en-CA";
import { REMINDERS } from "@/lib/rules/reminders";

const t = enCA.notifications.choices;

/** T59 (Q42): what to be notified about, on all the parent's devices. Each change is saved at once, and goes back if it can't be. */
export function NotificationChoices({ initial }: { initial: NotificationSettings }) {
  const [settings, setSettings] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function change<K extends keyof NotificationSettings>(key: K, value: NotificationSettings[K]) {
    const before = settings[key];
    if (value === before) return; // the same reminder again must not count as choosing it now (KD-21)
    const put = (v: NotificationSettings[K]) => setSettings((now) => ({ ...now, [key]: v }));
    setError(null);
    put(value);
    const result = await saveNotificationSettingsAction({ [key]: value }).catch(() => ({ ok: false, code: "FAILED" }) as const);
    if (result.ok) return;
    put(before);
    setError(enCA.notifications.errors[result.code]);
  }

  return (
    <div className="flex flex-col gap-1 border-t border-line pt-3">
      <p className="text-[14px] text-muted">{t.note}</p>
      <Switch label={t.newInvites} note={t.newInvitesNote} on={settings.newInvites} onChange={(on) => change("newInvites", on)} />
      <Switch label={t.replies} note={t.repliesNote} on={settings.replies} onChange={(on) => change("replies", on)} />
      <div role="group" aria-labelledby="reminder-label" className="flex flex-col gap-2 pt-2">
        <p id="reminder-label" className="font-semibold">
          {t.reminder}
        </p>
        <div className="flex flex-wrap gap-2">
          {REMINDERS.map((reminder) => (
            <Chip key={reminder} selected={settings.reminder === reminder} onClick={() => change("reminder", reminder)}>
              {t.reminders[reminder]}
            </Chip>
          ))}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-[15px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** A 44 px row: the name and what it does on the left, the switch on the right. */
function Switch({ label, note, on, onChange }: { label: string; note: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-12 w-full items-center gap-3 rounded-xl py-1.5 text-left focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        <span className="block text-[14px] text-muted">{note}</span>
      </span>
      <span aria-hidden="true" className={cx("flex h-7 w-12 shrink-0 items-center rounded-full p-0.5", on ? "justify-end bg-primary" : "justify-start bg-muted/60")}>
        <span className="size-6 rounded-full bg-white shadow-card" />
      </span>
    </button>
  );
}
