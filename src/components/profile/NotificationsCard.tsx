"use client";

import { useEffect, useState } from "react";
import { isPushOnAction, turnOffPushAction, turnOnPushAction } from "@/app/(app)/profile/push-actions";
import { Button } from "@/components/Button";
import { isApple } from "@/components/install/install";
import { currentSubscription, pushSupported, subscribe } from "@/components/push/browser";
import type { NotificationSettings } from "@/lib/domain/notification-settings";
import { enCA } from "@/lib/i18n/en-CA";
import { NotificationChoices } from "./NotificationChoices";

const t = enCA.notifications;

export type NotificationsState = "checking" | "on" | "off" | "blocked" | "unsupported" | "needs_home_screen";

/** What this browser can do, and whether it already gets THIS parent's notifications (the server says). Asks the parent nothing. */
async function readState(): Promise<NotificationsState> {
  if (!pushSupported()) return isApple(navigator.userAgent, navigator.maxTouchPoints) ? "needs_home_screen" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const subscription = Notification.permission === "granted" ? await currentSubscription() : null;
  return subscription && (await isPushOnAction(subscription.endpoint)) ? "on" : "off";
}

/**
 * T57 (Q11): Turn on notifications on Account, for this device only. The browser asks only when the parent taps. Once they're on here,
 * T59's choices, which are for all the parent's devices.
 */
export function NotificationsCard({ publicKey, settings }: { publicKey: string; settings: NotificationSettings }) {
  const [state, setState] = useState<NotificationsState>("checking");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let here = true;
    readState()
      .catch((): NotificationsState => "off")
      .then((read) => here && setState(read));
    return () => {
      here = false;
    };
  }, []);

  async function change(action: () => Promise<void>) {
    setPending(true);
    setError(null);
    try {
      await action();
    } catch {
      setError(t.errors.FAILED);
    }
    setPending(false);
  }

  const turnOn = () =>
    change(async () => {
      const subscription = await subscribe(publicKey);
      if (!subscription) return setState(Notification.permission === "denied" ? "blocked" : "off");
      const result = await turnOnPushAction(subscription.toJSON()).catch(() => ({ ok: false, code: "FAILED" }) as const);
      if (result.ok) return setState("on");
      await subscription.unsubscribe(); // not saved, so this browser must not look as if it were on
      setError(t.errors[result.code]);
    });

  const turnOff = () =>
    change(async () => {
      const subscription = await currentSubscription();
      if (subscription) {
        await turnOffPushAction(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setState("off");
    });

  return <NotificationsPanel state={state} pending={pending} error={error} onTurnOn={turnOn} onTurnOff={turnOff} choices={<NotificationChoices initial={settings} />} />;
}

export function NotificationsPanel({
  state,
  pending,
  error,
  onTurnOn,
  onTurnOff,
  choices,
}: {
  state: NotificationsState;
  pending: boolean;
  error: string | null;
  onTurnOn: () => void;
  onTurnOff: () => void;
  /** Shown while notifications are on for this device. */
  choices?: React.ReactNode;
}) {
  return (
    <section aria-labelledby="notifications-title" className="flex flex-col gap-3">
      <h2 id="notifications-title" className="px-1 text-label font-bold uppercase tracking-wider text-muted">
        {t.title}
      </h2>
      <div className="flex flex-col gap-3 rounded-card bg-card p-4 shadow-card">
        <div aria-live="polite">
          {state === "on" && <p className="font-semibold text-success">{t.on}</p>}
          <p className="text-[15px] text-muted">
            {state === "blocked" || state === "unsupported" || state === "needs_home_screen" ? t.cant[state] : t.note}
          </p>
        </div>
        {error && (
          <p role="alert" className="text-[15px] font-medium text-danger">
            {error}
          </p>
        )}
        {state === "off" && (
          <Button compact fullWidth disabled={pending} onClick={onTurnOn}>
            {pending ? t.turningOn : t.turnOn}
          </Button>
        )}
        {state === "on" && (
          <Button compact fullWidth disabled={pending} onClick={onTurnOff}>
            {t.turnOff}
          </Button>
        )}
        {state === "on" && choices}
      </div>
    </section>
  );
}
