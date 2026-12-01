-- Lag reports from the 3D game (MW Test, 2026-12-01): every minute a player's game
-- sends a short summary of how smooth it ran (frame rate, slow frames, the worst
-- hitches with what was going on at that moment: where you were, what you were
-- doing, which part of the game took the time, the phone). Claude reads these with
-- SQL to find and fix lag. Nothing personal beyond the in-game name and career id.
-- Same rules as the other rfg tables: RLS on, no policies, writes go through the
-- function below, and only the database owner (dashboard / Claude) can read.
-- Safe to run again.

create table if not exists public.rfg_lag (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  sid text not null,                 -- one game session (a launch of the app)
  uid text,                          -- career id when the player has one
  name text,                         -- in-game name
  build text,                        -- which version of the game sent it
  kind text not null,                -- 'sess' (device, once), 'min' (a minute of play), 'note' (Send lag report button)
  data jsonb not null
);
create index if not exists rfg_lag_at on public.rfg_lag(at desc);
create index if not exists rfg_lag_sid on public.rfg_lag(sid, at);
alter table public.rfg_lag enable row level security;

create or replace function public.rfg_lag_report(p_rows jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare n int := 0; r jsonb; s text; recent int;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 20 then return 0; end if;
  s := left(coalesce(p_rows->0->>'sid', ''), 40);
  if s = '' then return 0; end if;
  -- at most ~3 rows a minute per session on average
  select count(*) into recent from rfg_lag where sid = s and at > now() - interval '10 minutes';
  if recent > 40 then return 0; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    if length(r::text) > 24000 then continue; end if;
    insert into rfg_lag(sid, uid, name, build, kind, data)
    values (s, left(r->>'uid', 64), left(r->>'name', 40), left(r->>'build', 64),
            left(coalesce(r->>'kind', 'min'), 12), coalesce(r->'data', '{}'::jsonb));
    n := n + 1;
  end loop;
  -- keep it small: forget reports older than 45 days now and then
  if random() < 0.02 then delete from rfg_lag where at < now() - interval '45 days'; end if;
  return n;
end $$;
revoke all on function public.rfg_lag_report(jsonb) from public;
grant execute on function public.rfg_lag_report(jsonb) to anon, authenticated;
