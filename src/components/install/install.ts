// Add Kindred to your Home Screen (T56): whether to offer it on this phone, and how. The browser's own install prompt (Android, desktop
// Chrome) comes as an event that may fire on any screen before Home is open, so it is kept here until Home's offer asks for it.

export type InstallOffer = "steps" | "prompt";

export type InstallFacts = {
  /** Already opened from the Home Screen. */
  installed: boolean;
  /** Not now, or added, on this phone. */
  dismissed: boolean;
  /** iPhone and iPad have no install prompt: Kindred shows the steps. */
  apple: boolean;
  /** The browser has given us its install prompt. */
  canPrompt: boolean;
};

/** `steps` on iPhone and iPad, `prompt` where the browser can install, null when there is nothing to offer. */
export function installOffer({ installed, dismissed, apple, canPrompt }: InstallFacts): InstallOffer | null {
  if (installed || dismissed) return null;
  if (apple) return "steps";
  return canPrompt ? "prompt" : null;
}

/** An iPhone or iPad (an iPad says it is a Mac, but a Mac has no touch screen). */
export function isApple(userAgent: string, touchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
}

/** Chrome's `beforeinstallprompt` event (not in TypeScript's DOM types). */
type InstallPromptEvent = Event & { prompt(): Promise<unknown> };

const KEY = "kindred:install-dismissed";
let promptEvent: InstallPromptEvent | null = null;
let dismissedHere = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

export function subscribeInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Browser storage can be missing or blocked (private mode): then Not now lasts until the page is reloaded. */
function dismissed(): boolean {
  if (dismissedHere) return true;
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

/** For good, on this phone. */
export function dismissInstall(): void {
  dismissedHere = true;
  try {
    localStorage.setItem(KEY, "1");
  } catch {}
  changed();
}

export function currentInstallOffer(): InstallOffer | null {
  const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  return installOffer({
    installed,
    dismissed: dismissed(),
    apple: isApple(navigator.userAgent, navigator.maxTouchPoints),
    canPrompt: promptEvent !== null,
  });
}

/** Opens the browser's install prompt. It works once, so the offer goes whatever the parent answers there. */
export async function promptInstall(): Promise<void> {
  const event = promptEvent;
  promptEvent = null;
  try {
    await event?.prompt();
  } catch {
    // The browser refused to show it; its own menu can still install Kindred.
  }
  dismissInstall();
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // Home offers it, after the first playdate.
    promptEvent = event as InstallPromptEvent;
    changed();
  });
  window.addEventListener("appinstalled", dismissInstall);
}
