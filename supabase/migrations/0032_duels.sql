-- 0032: 찌릿 듀얼 (a 1:1 fishing duel with a friend).
-- Someone opens a duel (3, 5 or 10 minutes) and sends the link. The first other angler who opens it and taps 「도전 받기」
-- joins; after an 8-second countdown the clock runs, and both fish anywhere in 찌릿 라이브 as usual. Everything each of
-- them lands in that window adds up (the server's own live_catches: the same points as the weekly board). The higher
-- total wins (a tie goes to more fish, then it is a draw). Anyone with the code can watch.
-- Prizes, once per duel and only when both landed at least one fish: the winner 30P, the other 10P, a draw 15P each,
-- at most 3 prize duels a day (Korean date) for each angler. A rematch is a new duel that points at the old one.
-- Only adds: tables and functions. Nothing is removed; a host who calls a duel off marks it, it is not deleted.

/* ---------- 1. the table (private: read only through the functions below) ---------- */
create table if not exists private.duels (
  code text primary key check (code ~ '^[A-Z2-9]{6}$'),
  host uuid not null references auth.users(id) on delete cascade,
  guest uuid references auth.users(id) on delete cascade,
  mins int not null check (mins in (3, 5, 10)),
  of text,                                              -- a rematch of this duel
  made_at timestamptz not null default clock_timestamp(),
  start_at timestamptz,                                 -- set when the guest joins (8 seconds later)
  end_at timestamptz,
  gone boolean not null default false                   -- called off by the host before anyone joined
);
create index if not exists duels_host on private.duels (host, made_at desc);
create index if not exists duels_guest on private.duels (guest, made_at desc);
create index if not exists duels_of on private.duels (of) where of is not null;
create index if not exists live_catches_acct_at on public.live_catches (acct, created_at);
alter table private.duels enable row level security;   -- read only through the functions below

/* ---------- 2. small helpers ---------- */
create or replace function private.duel_code(p text) returns text language sql immutable set search_path = '' as $$
  select left(upper(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9]', '', 'g')), 6);
$$;
create or replace function private.duel_ms(p timestamptz) returns bigint language sql immutable set search_path = '' as $$
  select case when p is null then null else floor(extract(epoch from p) * 1000)::bigint end;
$$;
create or replace function private.duel_state(d private.duels) returns text language sql stable set search_path = '' as $$
  select case when d.gone then 'gone'
              when d.guest is null and d.made_at < now() - interval '30 minutes' then 'expired'
              when d.guest is null then 'open'
              when now() < d.start_at then 'ready'
              when now() < d.end_at then 'on'
              else 'done' end;
$$;
-- one side's tally in the duel's window: points, fish, the best fish
create or replace function private.duel_side(p_acct uuid, p_a timestamptz, p_b timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('s', coalesce(sum(c.score), 0)::int, 'n', count(c.id)::int,
    'best', (select jsonb_build_object('sp', x.sp, 'cm', x.cm, 'tier', x.tier, 'big', x.big) from public.live_catches x
             where x.acct = p_acct and x.created_at >= p_a and x.created_at < p_b order by x.score desc, x.id limit 1))
  from public.live_catches c where p_acct is not null and p_a is not null and c.acct = p_acct and c.created_at >= p_a and c.created_at < p_b;
$$;
-- who won: h (host), g (guest), d (draw); null while it runs
create or replace function private.duel_win(h jsonb, g jsonb) returns text language sql immutable set search_path = '' as $$
  select case when (h->>'s')::int > (g->>'s')::int then 'h' when (g->>'s')::int > (h->>'s')::int then 'g'
              when (h->>'n')::int > (g->>'n')::int then 'h' when (g->>'n')::int > (h->>'n')::int then 'g' else 'd' end;
$$;
-- what the app sees of a duel
create or replace function private.duel_card(p_code text, p_me uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d private.duels%rowtype; v_st text; h jsonb; g jsonb; v_win text; v_side text; v_pay int;
begin
  select * into d from private.duels x where x.code = p_code;
  if not found then return null; end if;
  v_st := private.duel_state(d);
  h := private.duel_side(d.host, d.start_at, least(d.end_at, now()));
  g := private.duel_side(d.guest, d.start_at, least(d.end_at, now()));
  v_win := case when v_st = 'done' then private.duel_win(h, g) end;
  v_side := case when p_me = d.host then 'h' when p_me = d.guest then 'g' end;
  v_pay := case when v_st <> 'done' or v_side is null or (h->>'n')::int = 0 or (g->>'n')::int = 0 then 0
                when v_win = 'd' then 15 when v_win = v_side then 30 else 10 end;
  return jsonb_build_object('code', d.code, 'host', d.host, 'guest', d.guest, 'mins', d.mins, 'state', v_st, 'of', d.of,
    'now', private.duel_ms(now()), 'start', private.duel_ms(d.start_at), 'end', private.duel_ms(d.end_at), 'made', private.duel_ms(d.made_at),
    'me', v_side, 'h', h, 'g', g, 'win', v_win, 'pay', v_pay,
    'got', p_me is not null and exists (select 1 from public.zp_ledger l where l.acct = p_me and l.reason = 'prize' and l.ref = 'duel:' || d.code),
    'feed', coalesce((select jsonb_agg(jsonb_build_object('w', case when f.acct = d.host then 'h' else 'g' end, 'sp', f.sp, 'cm', f.cm, 'tier', f.tier, 'big', f.big, 'score', f.score, 'at', private.duel_ms(f.created_at)) order by f.id desc)
      from (select c.* from public.live_catches c where d.start_at is not null and c.acct in (d.host, d.guest) and c.created_at >= d.start_at and c.created_at < least(d.end_at, now()) order by c.id desc limit 12) f), '[]'::jsonb),
    'next', (select n.code from private.duels n where n.of = d.code and not n.gone and n.guest is null and n.made_at > now() - interval '30 minutes' order by n.made_at desc limit 1),
    'nextBy', (select n.host from private.duels n where n.of = d.code and not n.gone and n.guest is null and n.made_at > now() - interval '30 minutes' order by n.made_at desc limit 1));
end $$;
-- the duel I am in right now (waiting for a friend, counting down or running), if any
create or replace function private.duel_live(p_acct uuid) returns text language sql stable security definer set search_path = '' as $$
  select d.code from private.duels d where (d.host = p_acct or d.guest = p_acct) and not d.gone
    and ((d.guest is null and d.made_at > now() - interval '30 minutes') or (d.guest is not null and d.end_at > now()))
  order by (d.guest is not null) desc, d.made_at desc limit 1;
$$;

/* ---------- 3. what the app calls ---------- */
-- open a duel: 3, 5 or 10 minutes; a rematch points at a finished duel I was in. My other open duels close.
create or replace function public.duel_new(p_mins int, p_of text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text; v_of text := nullif(private.duel_code(p_of), '');
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  if not private.zp_profile_ok(v_acct) then return jsonb_build_object('err', 'no_profile'); end if;
  if p_mins is null or p_mins not in (3, 5, 10) then return jsonb_build_object('err', 'bad_mins'); end if;
  if exists (select 1 from private.duels d where (d.host = v_acct or d.guest = v_acct) and d.guest is not null and not d.gone and d.end_at > now())
    then return jsonb_build_object('err', 'busy'); end if;
  if (select count(*) from private.duels d where d.host = v_acct and d.made_at > now() - interval '1 day') >= 20 then return jsonb_build_object('err', 'slow'); end if;
  if v_of is not null and not exists (select 1 from private.duels d where d.code = v_of and (d.host = v_acct or d.guest = v_acct) and d.guest is not null and d.end_at <= now())
    then v_of := null; end if;
  update private.duels d set gone = true where d.host = v_acct and d.guest is null and not d.gone;
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from private.duels d where d.code = v_code);
  end loop;
  insert into private.duels (code, host, mins, of) values (v_code, v_acct, p_mins, v_of);
  return private.duel_card(v_code, v_acct);
end $$;

-- a duel by its code (anyone signed in who has the code may watch)
create or replace function public.duel_get(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v jsonb;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  v := private.duel_card(private.duel_code(p_code), v_acct);
  return coalesce(v, jsonb_build_object('err', 'none'));
end $$;

-- take up the challenge: the first other angler with a profile; the clock starts 8 seconds later
create or replace function public.duel_join(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text := private.duel_code(p_code); d private.duels%rowtype;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  select * into d from private.duels x where x.code = v_code for update;
  if not found then return jsonb_build_object('err', 'none'); end if;
  if d.host = v_acct then return jsonb_build_object('err', 'host'); end if;
  if d.guest = v_acct then return private.duel_card(v_code, v_acct); end if;
  if d.gone then return jsonb_build_object('err', 'gone'); end if;
  if d.guest is not null then return jsonb_build_object('err', 'taken'); end if;
  if d.made_at < now() - interval '30 minutes' then return jsonb_build_object('err', 'expired'); end if;
  if not private.zp_profile_ok(v_acct) then return jsonb_build_object('err', 'no_profile'); end if;
  if exists (select 1 from private.duels x where (x.host = v_acct or x.guest = v_acct) and x.guest is not null and not x.gone and x.end_at > now())
    then return jsonb_build_object('err', 'busy'); end if;
  update private.duels x set guest = v_acct, start_at = now() + interval '8 seconds', end_at = now() + interval '8 seconds' + make_interval(mins => d.mins) where x.code = v_code;
  update private.duels x set gone = true where x.host = v_acct and x.guest is null and not x.gone;  -- my own open duels close
  return private.duel_card(v_code, v_acct);
end $$;

-- call it off (the host, before anyone joined)
create or replace function public.duel_cancel(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct();
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  update private.duels d set gone = true where d.code = private.duel_code(p_code) and d.host = v_acct and d.guest is null and not d.gone;
  if not found then return jsonb_build_object('err', 'none'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- the prize for a finished duel (once, only if both landed a fish, at most 3 a day)
create or replace function public.duel_claim(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text := private.duel_code(p_code); c jsonb; v_pay int; v_day date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  perform 1 from private.duels d where d.code = v_code for update;
  c := private.duel_card(v_code, v_acct);
  if c is null then return jsonb_build_object('err', 'none'); end if;
  if c->>'me' is null then return jsonb_build_object('err', 'not_yours'); end if;
  if c->>'state' <> 'done' then return jsonb_build_object('err', 'not_done'); end if;
  if (c->>'got')::boolean then return jsonb_build_object('err', 'already'); end if;
  v_pay := (c->>'pay')::int;
  if v_pay <= 0 then return jsonb_build_object('err', 'no_fish'); end if;
  if (select count(*) from public.zp_ledger l where l.acct = v_acct and l.reason = 'prize' and l.ref like 'duel:%'
        and (l.created_at at time zone 'Asia/Seoul')::date = v_day) >= 3 then return jsonb_build_object('err', 'day_cap'); end if;
  if not private.zp_add(v_acct, v_pay, 'prize', 'duel:' || v_code, case when c->>'win' = 'd' then 'duel draw' when c->>'win' = c->>'me' then 'duel win' else 'duel' end)
    then return jsonb_build_object('err', 'already'); end if;
  return jsonb_build_object('ok', true, 'pts', v_pay, 'bal', (select w.bal from public.zp_wallets w where w.acct = v_acct));
end $$;

-- my duels: the one running now, my record (wins, losses, draws) and the last 8 finished ones
create or replace function public.duel_mine() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_w int := 0; v_l int := 0; v_d int := 0; v_list jsonb := '[]'::jsonb; r record; h jsonb; g jsonb; v_win text; v_side text; v_k int := 0;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  for r in select * from private.duels d where (d.host = v_acct or d.guest = v_acct) and d.guest is not null and not d.gone and d.end_at <= now()
           order by d.end_at desc limit 200 loop
    h := private.duel_side(r.host, r.start_at, r.end_at); g := private.duel_side(r.guest, r.start_at, r.end_at);
    v_win := private.duel_win(h, g); v_side := case when r.host = v_acct then 'h' else 'g' end;
    if v_win = 'd' then v_d := v_d + 1; elsif v_win = v_side then v_w := v_w + 1; else v_l := v_l + 1; end if;
    if v_k < 8 then
      v_list := v_list || jsonb_build_array(jsonb_build_object('code', r.code, 'mins', r.mins, 'end', private.duel_ms(r.end_at), 'me', v_side, 'win', v_win,
        'opp', case when v_side = 'h' then r.guest else r.host end, 'my', case when v_side = 'h' then h->'s' else g->'s' end, 'their', case when v_side = 'h' then g->'s' else h->'s' end));
      v_k := v_k + 1;
    end if;
  end loop;
  return jsonb_build_object('rec', jsonb_build_object('w', v_w, 'l', v_l, 'd', v_d), 'list', v_list,
    'live', (select private.duel_card(x, v_acct) from private.duel_live(v_acct) x where x is not null));
end $$;

/* ---------- 4. who may call what ---------- */
revoke all on table private.duels from public, anon, authenticated;
revoke all on function private.duel_code(text), private.duel_ms(timestamptz), private.duel_state(private.duels), private.duel_side(uuid, timestamptz, timestamptz),
  private.duel_win(jsonb, jsonb), private.duel_card(text, uuid), private.duel_live(uuid) from public, anon, authenticated;
revoke all on function public.duel_new(int, text), public.duel_get(text), public.duel_join(text), public.duel_cancel(text), public.duel_claim(text), public.duel_mine() from public, anon;
grant execute on function public.duel_new(int, text), public.duel_get(text), public.duel_join(text), public.duel_cancel(text), public.duel_claim(text), public.duel_mine() to authenticated;
