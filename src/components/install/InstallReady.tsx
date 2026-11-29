"use client";

import { useEffect } from "react";
import "./install"; // listens for the browser's install prompt, whichever screen it comes on

/** T56: registers the service worker (it keeps nothing, see public/sw.js). Sign-in, Setup and the signed-in screens only, never a friend's link. */
export function InstallReady() {
  useEffect(() => {
    // Missing on plain http (a phone on the laptop's Wi-Fi address); without it Kindred works as before.
    navigator.serviceWorker?.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
