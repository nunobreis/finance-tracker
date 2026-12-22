-- Migration: add account_balances()
-- Sums each account's transactions in the database. Fetching the rows and adding
-- them up in the app is wrong past 1,000 rows, PostgREST's default limit.
-- Run once in the Supabase SQL Editor, before deploying the code that calls it.
-- Idempotent — safe to run again.

create or replace function public.account_balances(as_of date default null)
returns table (account_id uuid, tx_sum numeric)
language sql
stable
security invoker  -- row level security applies to the caller
set search_path = ''
as $$
  select a.id, coalesce(sum(t.amount), 0)
  from public.accounts a
  left join public.transactions t
    on t.account_id = a.id
    -- only what happened after the day the account (and its opening balance) was added
    and t.occurred_on > (a.created_at at time zone 'UTC')::date
    and (as_of is null or t.occurred_on <= as_of)
  group by a.id
$$;

-- Make the API see the new function straight away
notify pgrst, 'reload schema';
