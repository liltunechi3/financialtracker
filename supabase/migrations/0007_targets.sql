-- Target generik: emas (gram), total tabungan, satu tabungan tertentu, dan target lain dengan progres manual.
create table public.targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) > 0),
  kind text not null check (kind in ('gold', 'savings', 'goal', 'manual')),
  unit text not null default 'Rp' check (length(unit) between 1 and 20),
  target_value numeric(16, 3) not null check (target_value > 0),
  year int not null check (year between 2000 and 2100),
  goal_id uuid references public.goals on delete cascade,
  start_value bigint not null default 0 check (start_value >= 0),
  start_on date,
  current_value numeric(16, 3) not null default 0 check (current_value >= 0),
  created_at timestamptz not null default now(),
  check ((kind = 'goal') = (goal_id is not null))
);

alter table public.targets enable row level security;
create policy "owner full access" on public.targets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Pindahkan target tahunan yang sudah ada. Tabel year_targets tidak dipakai lagi (dibiarkan, tidak dihapus).
insert into public.targets (user_id, name, kind, unit, target_value, year)
select user_id, 'Emas', 'gold', 'gram', gold_grams, year from public.year_targets where gold_grams is not null;

insert into public.targets (user_id, name, kind, unit, target_value, year, start_value, start_on)
select user_id, 'Tabungan', 'savings', 'Rp', savings_amount, year, savings_start, savings_start_on
from public.year_targets where savings_amount is not null;
