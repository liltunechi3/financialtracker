-- Menandai saldo awal supaya tidak dihitung sebagai setoran (target tabungan tahunan, ringkasan bulan ini).
alter table public.savings_entries add column opening boolean not null default false;
update public.savings_entries set opening = true where note = 'Saldo awal';
