// T57: the devices a parent turned notifications on in (push_subscriptions, migration 0018). Server only, scoped to that parent.
import "server-only";
import type { PushStore } from "@/lib/domain/push";
import { adminClient } from "./admin";

export const pushStore: PushStore = {
  async save(parentId, { endpoint, p256dh, auth }) {
    const { data, error } = await adminClient().rpc("save_push_subscription", { p_parent_id: parentId, p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth });
    if (error) throw new Error(`save_push_subscription failed: ${error.code}`);
    return data === true;
  },
  async remove(parentId, endpoint) {
    const { error } = await adminClient().from("push_subscriptions").delete().eq("parent_id", parentId).eq("endpoint", endpoint);
    if (error) throw new Error(`remove push subscription failed: ${error.code}`);
  },
  async has(parentId, endpoint) {
    const { data, error } = await adminClient().from("push_subscriptions").select("id").eq("parent_id", parentId).eq("endpoint", endpoint).maybeSingle();
    if (error) throw new Error(`read push subscription failed: ${error.code}`);
    return data !== null;
  },
};
