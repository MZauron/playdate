// T57: notifications in this browser. Nothing here asks anything on its own: the browser's question comes only when the parent taps
// Turn on notifications. Web Push needs https (or localhost), and on iPhone Kindred opened from the Home Screen.

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** This browser's subscription, if it has one. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Asks the browser (call it straight from a tap), then subscribes; null when the parent didn't allow it. */
export async function subscribe(publicKey: string): Promise<PushSubscription | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: publicKey };
  try {
    return await pushManager.subscribe(options);
  } catch (error) {
    // Subscribed with another key (Kindred's key changed): that one can't be used any more, so start again.
    const old = await pushManager.getSubscription();
    if (!old) throw error;
    await old.unsubscribe();
    return pushManager.subscribe(options);
  }
}

/** Sign out: ends this browser's notifications and says which device it was, for the server to forget. Never holds up signing out. */
export async function leaveDevice(waitMs = 2000): Promise<string | null> {
  let endpoint: string | null = null;
  const leave = async () => {
    const subscription = await currentSubscription();
    endpoint = subscription?.endpoint ?? null;
    await subscription?.unsubscribe();
  };
  await Promise.race([leave().catch(() => {}), new Promise((done) => setTimeout(done, waitMs))]);
  return endpoint;
}
