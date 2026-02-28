alter table public.facilities enable row level security;
alter table public.pitches enable row level security;
alter table public.pitch_price_rules enable row level security;
alter table public.reservation_groups enable row level security;
alter table public.reservation_slots enable row level security;
alter table public.cash_expenses enable row level security;

drop policy if exists "tenant isolation facilities" on public.facilities;
create policy "tenant isolation facilities"
on public.facilities
for all
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "tenant isolation pitches" on public.pitches;
create policy "tenant isolation pitches"
on public.pitches
for all
using (facility_id = auth.uid())
with check (facility_id = auth.uid());

drop policy if exists "tenant isolation pitch_price_rules" on public.pitch_price_rules;
create policy "tenant isolation pitch_price_rules"
on public.pitch_price_rules
for all
using (facility_id = auth.uid())
with check (facility_id = auth.uid());

drop policy if exists "tenant isolation reservation_groups" on public.reservation_groups;
create policy "tenant isolation reservation_groups"
on public.reservation_groups
for all
using (facility_id = auth.uid())
with check (facility_id = auth.uid());

drop policy if exists "tenant isolation reservation_slots" on public.reservation_slots;
create policy "tenant isolation reservation_slots"
on public.reservation_slots
for all
using (facility_id = auth.uid())
with check (facility_id = auth.uid());

drop policy if exists "tenant isolation cash_expenses" on public.cash_expenses;
create policy "tenant isolation cash_expenses"
on public.cash_expenses
for all
using (facility_id = auth.uid())
with check (facility_id = auth.uid());
