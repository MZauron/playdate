"use server";

import { redirect } from "next/navigation";
import { sessionClient } from "@/lib/auth/supabase-server";
import { pushStore } from "@/lib/db/push";
import { turnOffPush } from "@/lib/domain/push";

/**
 * Sign out: ends this device's session (the session cookies are cleared) and goes back to sign-in. T57: the parent's notifications
 * stop on this device too (`pushEndpoint` is theirs or nothing happens), and a failure there never keeps them signed in.
 */
export async function signOutAction(pushEndpoint: unknown): Promise<void> {
  const supabase = await sessionClient();
  if (typeof pushEndpoint === "string") {
    try {
      const { data } = await supabase.auth.getUser();
      if (data.user) await turnOffPush(pushStore, data.user.id, pushEndpoint);
    } catch {
      console.info("push_off at sign-out failed");
    }
  }
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}
