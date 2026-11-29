-- T57 (Q11 default): the browsers a parent turned notifications on in, one row per parent and device. Server only (no client access):
-- whoever holds an endpoint and its keys can send to that device. A row goes when the parent turns notifications off or signs out
-- there, when the push service says the device is gone (T58), and with the account.
create table push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid not null references profiles (id) on delete cascade,
  endpoint   text not null unique check (endpoint like 'https://%' and length(endpoint) <= 1000),
  p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'), -- 65 bytes, base64url
  auth       text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),   -- 16 bytes, base64url
  created_at timestamptz not null default now()
);
create index push_subscriptions_parent_idx on push_subscriptions (parent_id, created_at desc);
alter table push_subscriptions enable row level security;
revoke all on table push_subscriptions from anon, authenticated;

-- Saves this device for the parent. A device has one endpoint, so when another parent turns notifications on in the same browser the
-- row moves to them, but only with that browser's own keys (knowing the endpoint is not enough): false otherwise. A parent keeps
-- their 10 newest devices.
create function save_push_subscription(p_parent_id uuid, p_endpoint text, p_p256dh text, p_auth text)
returns boolean
language plpgsql set search_path = public as $$
begin
  insert into push_subscriptions as s (parent_id, endpoint, p256dh, auth)
  values (p_parent_id, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set parent_id = excluded.parent_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now()
    where s.parent_id = excluded.parent_id or (s.p256dh = excluded.p256dh and s.auth = excluded.auth);
  if not found then
    return false;
  end if;
  delete from push_subscriptions
  where parent_id = p_parent_id and endpoint <> p_endpoint
    and id not in (
      select id from push_subscriptions where parent_id = p_parent_id and endpoint <> p_endpoint order by created_at desc, id limit 9
    );
  return true;
end $$;

revoke all on function save_push_subscription(uuid, text, text, text) from public, anon, authenticated;
grant execute on function save_push_subscription(uuid, text, text, text) to service_role;
