-- T59 (Q42, Q44 default): what each parent wants to be notified about, on all their devices, and the reminders already sent. Server
-- only (no client access). No row = the defaults: new invites on, replies off, no reminder.
create table notification_settings (
  parent_id       uuid primary key references profiles (id) on delete cascade,
  new_invites     boolean not null default true,
  replies         boolean not null default false,
  reminder        text not null default 'off' check (reminder in ('off', 'hour', 'day')),
  reminder_set_at timestamptz not null default now() -- a reminder already past when it was chosen is not sent (KD-21)
);
alter table notification_settings enable row level security;
revoke all on table notification_settings from anon, authenticated;

-- One row per parent, playdate and start time: a playdate moved to a new time gets a new reminder, the same time never a second one.
-- Its own id, not those three columns, is the primary key: a key made of both foreign keys would make the API (PostgREST) read this
-- table as a second link between playdates and profiles, and every "playdate with its organizer" lookup would be ambiguous (PGRST201).
create table reminders_sent (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid not null references profiles (id) on delete cascade,
  playdate_id uuid not null references playdates (id) on delete cascade,
  starts_at   timestamptz not null,
  sent_at     timestamptz not null default now(),
  unique (parent_id, playdate_id, starts_at)
);
create index reminders_sent_playdate_idx on reminders_sent (playdate_id);
alter table reminders_sent enable row level security;
revoke all on table reminders_sent from anon, authenticated;

-- Takes one reminder before it is sent, so repeated or overlapping ticks send it once: true only for the first, and only while the
-- playdate is still confirmed for that start. (A tick that stops between this and the push loses that reminder; it never doubles it.)
create function claim_reminder(p_parent_id uuid, p_playdate_id uuid, p_starts_at timestamptz)
returns boolean
language plpgsql set search_path = public as $$
begin
  insert into reminders_sent (parent_id, playdate_id, starts_at)
  select p_parent_id, p.id, p.final_start_at
  from playdates p
  where p.id = p_playdate_id and p.status = 'confirmed' and p.final_start_at = p_starts_at
  on conflict do nothing;
  return found;
end $$;

revoke all on function claim_reminder(uuid, uuid, timestamptz) from public, anon, authenticated;
grant execute on function claim_reminder(uuid, uuid, timestamptz) to service_role;
