-- 0020_cancel_confirmed: a confirmed playdate can be cancelled (KD-15). 0001 allowed the final time and confirmed_at only while
-- confirmed, but cancelling keeps them, so the cancellation can name the day; every cancellation of a confirmed playdate was refused
-- (23514). A cancelled playdate may now have them or not; a collecting or confirmed one follows the same rule as before (KD-01, KD-09).
alter table playdates drop constraint playdates_check1;
alter table playdates add constraint playdates_final_time_check check (
  status = 'cancelled'
  or (status = 'confirmed') = (final_start_at is not null and final_end_at is not null and confirmed_at is not null)
);
