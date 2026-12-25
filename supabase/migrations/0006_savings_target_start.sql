-- Titik mulai target tabungan: saldo pada tanggal tertentu, lalu ditambah setoran bersih sesudahnya.
alter table public.year_targets
  add column savings_start bigint not null default 0 check (savings_start >= 0),
  add column savings_start_on date;
