"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { enCA } from "@/lib/i18n/en-CA";
import { currentInstallOffer, dismissInstall, promptInstall, subscribeInstall, type InstallOffer } from "./install";

const t = enCA.install;

/** T56: Home's one offer to add Kindred to the Home Screen. Only the browser knows whether it applies, so the server draws nothing. */
export function InstallCard() {
  const offer = useSyncExternalStore(subscribeInstall, currentInstallOffer, () => null);
  return offer && <InstallOfferCard offer={offer} onAdd={promptInstall} onDismiss={dismissInstall} />;
}

/** iPhone: the steps. Elsewhere: a button that opens the browser's install prompt. Teal: Plan stays Home's one coral action. */
export function InstallOfferCard({ offer, onAdd, onDismiss }: { offer: InstallOffer; onAdd: () => void; onDismiss: () => void }) {
  return (
    <Card>
      <section aria-labelledby="install-title" className="flex flex-col gap-3">
        <div>
          <h2 id="install-title" className="text-base font-bold tracking-tight">
            {t.title}
          </h2>
          <p className="mt-0.5 text-[14px] text-muted">{t.note}</p>
        </div>
        {offer === "steps" && (
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-[15px]">
            {t.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}
        <div className="flex gap-2">
          <Button compact onClick={onDismiss} className={offer === "steps" ? "flex-1" : "shrink-0 whitespace-nowrap"}>
            {offer === "steps" ? t.done : t.notNow}
          </Button>
          {offer === "prompt" && (
            <Button compact onClick={onAdd} className="flex-1 whitespace-nowrap">
              {t.add}
            </Button>
          )}
        </div>
      </section>
    </Card>
  );
}
