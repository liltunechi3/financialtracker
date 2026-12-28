-- Nominal rupiah boleh memakai sen (mis. 20.000,30): kolom uang dari bigint menjadi numeric(16,2).
-- Nilai yang sudah ada tidak berubah (20000 menjadi 20000.00). Cicilan (loans dan loan_installments)
-- tetap bilangan bulat karena jadwalnya dibulatkan per rupiah. View saldo sumber harus dibuat ulang
-- karena bergantung pada kolom yang tipenya berubah.

drop view if exists public.wallet_balances;

alter table public.automations       alter column amount          type numeric(16,2);
alter table public.bill_payments     alter column amount          type numeric(16,2);
alter table public.budgets           alter column monthly_limit   type numeric(16,2);
alter table public.goals             alter column current_value   type numeric(16,2);
alter table public.goals             alter column saved_amount    type numeric(16,2);
alter table public.goals             alter column target_amount   type numeric(16,2);
alter table public.recurring_bills   alter column amount          type numeric(16,2);
alter table public.savings_entries   alter column amount          type numeric(16,2);
alter table public.targets           alter column start_value     type numeric(16,2);
alter table public.transactions      alter column amount          type numeric(16,2);
alter table public.transfers         alter column amount          type numeric(16,2);
alter table public.wallets           alter column opening_balance type numeric(16,2);

create view public.wallet_balances with (security_invoker = true) as
 SELECT id,
    user_id,
    opening_balance + COALESCE(( SELECT sum(
                CASE t.type
                    WHEN 'income'::text THEN t.amount
                    ELSE - t.amount
                END) AS sum
           FROM transactions t
          WHERE t.status = 'posted'::text AND t.occurred_on >= w.opening_date AND t.occurred_on <= (now() AT TIME ZONE 'Asia/Jakarta'::text)::date AND (t.wallet_id = w.id OR t.wallet_id IS NULL AND w.is_default)), 0::numeric)
      + COALESCE(( SELECT sum(x.amount) AS sum
           FROM transfers x
          WHERE x.to_wallet = w.id AND x.occurred_on >= w.opening_date AND x.occurred_on <= (now() AT TIME ZONE 'Asia/Jakarta'::text)::date), 0::numeric)
      - COALESCE(( SELECT sum(x.amount) AS sum
           FROM transfers x
          WHERE x.from_wallet = w.id AND x.occurred_on >= w.opening_date AND x.occurred_on <= (now() AT TIME ZONE 'Asia/Jakarta'::text)::date), 0::numeric) AS balance
   FROM wallets w;
