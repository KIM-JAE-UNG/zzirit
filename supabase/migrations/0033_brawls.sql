-- 0033: 찌릿 난투전 (a fishing brawl for 3 to 6 anglers).
-- Someone opens a room (3, 5 or 10 minutes) and sends the link. Up to five others join from the link; when at least three
-- are in, the host taps 「시작」. After an 8-second countdown the clock runs and everyone fishes anywhere in 찌릿 라이브 as
-- usual. Everything each of them lands in that window adds up (the server's own live_catches: the same points as the weekly
-- board). The board ranks by points, then fish; equal points and fish share a place. Anyone with the code can watch.
-- Prizes, once per brawl and only when the angler landed a fish and at least two in the room did: 1st 40P, 2nd 25P, 3rd 15P,
-- everyone else 5P, at most 3 prize brawls a day (Korean date) for each angler. A rematch is a new room that points at the old.
-- Only adds: tables and functions. A host who calls a room off marks it; leaving a room before it starts takes only you out.

/* ---------- 1. the tables (private: read only through the functions below) ---------- */
create table if not exists private.brawls (
  code text primary key check (code ~ '^[A-Z2-9]{6}$'),
  host uuid not null references auth.users(id) on delete cascade,
  mins int not null check (mins in (3, 5, 10)),
  of text,                                              -- a rematch of this brawl
  made_at timestamptz not null default clock_timestamp(),
  start_at timestamptz,                                 -- set when the host starts (8 seconds later)
  end_at timestamptz,
  gone boolean not null default false                   -- called off by the host before it started
);
create table if not exists private.brawl_people (
  code text not null references private.brawls(code) on delete cascade,
  acct uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default clock_timestamp(),
  primary key (code, acct)
);
create index if not exists brawls_host on private.brawls (host, made_at desc);
create index if not exists brawls_of on private.brawls (of) where of is not null;
create index if not exists brawl_people_acct on private.brawl_people (acct, joined_at desc);
create index if not exists live_catches_acct_at on public.live_catches (acct, created_at);
alter table private.brawls enable row level security;          -- read only through the functions below
alter table private.brawl_people enable row level security;

/* ---------- 2. small helpers ---------- */
create or replace function private.brawl_state(b private.brawls) returns text language sql stable set search_path = '' as $$
  select case when b.gone then 'gone'
              when b.start_at is null and b.made_at < now() - interval '30 minutes' then 'expired'
              when b.start_at is null then 'open'
              when now() < b.start_at then 'ready'
              when now() < b.end_at then 'on'
              else 'done' end;
$$;
-- everyone in the room with their tally in the window, ranked (points, then fish; equal ones share a place)
create or replace function private.brawl_board(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with b as (select * from private.brawls x where x.code = p_code),
  t as (
    select p.acct, p.joined_at,
      coalesce((select sum(c.score) from public.live_catches c, b where b.start_at is not null and c.acct = p.acct and c.created_at >= b.start_at and c.created_at < least(b.end_at, now())), 0)::int s,
      (select count(*) from public.live_catches c, b where b.start_at is not null and c.acct = p.acct and c.created_at >= b.start_at and c.created_at < least(b.end_at, now()))::int n,
      (select jsonb_build_object('sp', c.sp, 'cm', c.cm, 'tier', c.tier, 'big', c.big) from public.live_catches c, b
        where b.start_at is not null and c.acct = p.acct and c.created_at >= b.start_at and c.created_at < least(b.end_at, now()) order by c.score desc, c.id limit 1) best
    from private.brawl_people p where p.code = p_code),
  r as (select t.*, rank() over (order by t.s desc, t.n desc) rk from t)
  select coalesce(jsonb_agg(jsonb_build_object('a', r.acct, 's', r.s, 'n', r.n, 'best', r.best, 'rank', r.rk, 'at', private.duel_ms(r.joined_at))
    order by r.rk, r.joined_at), '[]'::jsonb) from r;
$$;
create or replace function private.brawl_pay(p_rank int) returns int language sql immutable set search_path = '' as $$
  select case p_rank when 1 then 40 when 2 then 25 when 3 then 15 else 5 end;
$$;
-- what the app sees of a room
create or replace function private.brawl_card(p_code text, p_me uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare b private.brawls%rowtype; v_st text; v_ppl jsonb; v_mine jsonb; v_pay int := 0; v_fishers int;
begin
  select * into b from private.brawls x where x.code = p_code;
  if not found then return null; end if;
  v_st := private.brawl_state(b);
  v_ppl := private.brawl_board(p_code);
  select e into v_mine from jsonb_array_elements(v_ppl) e where (e->>'a')::uuid = p_me;
  select count(*) into v_fishers from jsonb_array_elements(v_ppl) e where (e->>'n')::int > 0;
  if v_st = 'done' and v_mine is not null and (v_mine->>'n')::int > 0 and v_fishers >= 2 then v_pay := private.brawl_pay((v_mine->>'rank')::int); end if;
  return jsonb_build_object('code', b.code, 'host', b.host, 'mins', b.mins, 'state', v_st, 'of', b.of, 'max', 6,
    'now', private.duel_ms(now()), 'start', private.duel_ms(b.start_at), 'end', private.duel_ms(b.end_at), 'made', private.duel_ms(b.made_at),
    'me', v_mine is not null, 'rank', case when v_mine is not null and v_st in ('on', 'done') then (v_mine->>'rank')::int end,
    'ppl', v_ppl, 'pay', v_pay,
    'got', p_me is not null and exists (select 1 from public.zp_ledger l where l.acct = p_me and l.reason = 'prize' and l.ref = 'brawl:' || b.code),
    'feed', coalesce((select jsonb_agg(jsonb_build_object('a', f.acct, 'sp', f.sp, 'cm', f.cm, 'tier', f.tier, 'big', f.big, 'score', f.score, 'at', private.duel_ms(f.created_at)) order by f.id desc)
      from (select c.* from public.live_catches c where b.start_at is not null and c.acct in (select p.acct from private.brawl_people p where p.code = b.code)
              and c.created_at >= b.start_at and c.created_at < least(b.end_at, now()) order by c.id desc limit 12) f), '[]'::jsonb),
    'next', (select n.code from private.brawls n where n.of = b.code and not n.gone and n.start_at is null and n.made_at > now() - interval '30 minutes' order by n.made_at desc limit 1),
    'nextBy', (select n.host from private.brawls n where n.of = b.code and not n.gone and n.start_at is null and n.made_at > now() - interval '30 minutes' order by n.made_at desc limit 1));
end $$;
-- the room I am in right now (waiting, counting down or running), if any
create or replace function private.brawl_live(p_acct uuid) returns text language sql stable security definer set search_path = '' as $$
  select b.code from private.brawls b join private.brawl_people p on p.code = b.code
  where p.acct = p_acct and not b.gone
    and ((b.start_at is null and b.made_at > now() - interval '30 minutes') or (b.start_at is not null and b.end_at > now()))
  order by (b.start_at is not null) desc, p.joined_at desc limit 1;
$$;
create or replace function private.brawl_busy(p_acct uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.brawls b join private.brawl_people p on p.code = b.code where p.acct = p_acct and not b.gone and b.start_at is not null and b.end_at > now());
$$;
-- step out of every room of mine that has not started (rooms I host are called off)
create or replace function private.brawl_leave_open(p_acct uuid, p_keep text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update private.brawls b set gone = true where b.host = p_acct and b.start_at is null and not b.gone and b.code is distinct from p_keep;
  delete from private.brawl_people p using private.brawls b
    where p.code = b.code and p.acct = p_acct and b.start_at is null and b.host <> p_acct and b.code is distinct from p_keep;
end $$;

/* ---------- 3. what the app calls ---------- */
-- open a room: 3, 5 or 10 minutes; a rematch points at a finished brawl I was in
create or replace function public.brawl_new(p_mins int, p_of text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text; v_of text := nullif(private.duel_code(p_of), '');
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  if not private.zp_profile_ok(v_acct) then return jsonb_build_object('err', 'no_profile'); end if;
  if p_mins is null or p_mins not in (3, 5, 10) then return jsonb_build_object('err', 'bad_mins'); end if;
  if private.brawl_busy(v_acct) then return jsonb_build_object('err', 'busy'); end if;
  if (select count(*) from private.brawls b where b.host = v_acct and b.made_at > now() - interval '1 day') >= 20 then return jsonb_build_object('err', 'slow'); end if;
  if v_of is not null and not exists (select 1 from private.brawls b join private.brawl_people p on p.code = b.code
      where b.code = v_of and p.acct = v_acct and b.start_at is not null and b.end_at <= now()) then v_of := null; end if;
  perform private.brawl_leave_open(v_acct, null);
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from private.brawls b where b.code = v_code);
  end loop;
  insert into private.brawls (code, host, mins, of) values (v_code, v_acct, p_mins, v_of);
  insert into private.brawl_people (code, acct) values (v_code, v_acct);
  return private.brawl_card(v_code, v_acct);
end $$;

-- a room by its code (anyone signed in who has the code may watch)
create or replace function public.brawl_get(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v jsonb;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  v := private.brawl_card(private.duel_code(p_code), v_acct);
  return coalesce(v, jsonb_build_object('err', 'none'));
end $$;

-- come in: before it starts, up to 6 in a room, a profile, not while in a running brawl
create or replace function public.brawl_join(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text := private.duel_code(p_code); b private.brawls%rowtype;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  select * into b from private.brawls x where x.code = v_code for update;
  if not found then return jsonb_build_object('err', 'none'); end if;
  if exists (select 1 from private.brawl_people p where p.code = v_code and p.acct = v_acct) then return private.brawl_card(v_code, v_acct); end if;
  if b.gone then return jsonb_build_object('err', 'gone'); end if;
  if b.start_at is not null then return jsonb_build_object('err', 'started'); end if;
  if b.made_at < now() - interval '30 minutes' then return jsonb_build_object('err', 'expired'); end if;
  if (select count(*) from private.brawl_people p where p.code = v_code) >= 6 then return jsonb_build_object('err', 'full'); end if;
  if not private.zp_profile_ok(v_acct) then return jsonb_build_object('err', 'no_profile'); end if;
  if private.brawl_busy(v_acct) then return jsonb_build_object('err', 'busy'); end if;
  perform private.brawl_leave_open(v_acct, v_code);
  insert into private.brawl_people (code, acct) values (v_code, v_acct);
  return private.brawl_card(v_code, v_acct);
end $$;

-- step out before it starts (not the host: the host calls it off)
create or replace function public.brawl_leave(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text := private.duel_code(p_code);
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  delete from private.brawl_people p using private.brawls b
    where p.code = v_code and b.code = v_code and p.acct = v_acct and b.host <> v_acct and b.start_at is null and not b.gone;
  if not found then return jsonb_build_object('err', 'none'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- the host starts it: at least 3 in the room; the clock runs 8 seconds later
create or replace function public.brawl_start(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text := private.duel_code(p_code); b private.brawls%rowtype; v_st text;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  select * into b from private.brawls x where x.code = v_code for update;
  if not found then return jsonb_build_object('err', 'none'); end if;
  if b.host <> v_acct then return jsonb_build_object('err', 'not_host'); end if;
  v_st := private.brawl_state(b);
  if v_st <> 'open' then return jsonb_build_object('err', case when v_st in ('ready', 'on', 'done') then 'started' else v_st end); end if;
  if (select count(*) from private.brawl_people p where p.code = v_code) < 3 then return jsonb_build_object('err', 'few'); end if;
  -- anyone already in a running brawl elsewhere would be fishing for two rooms at once: they step out of this one
  delete from private.brawl_people p where p.code = v_code and p.acct <> v_acct and private.brawl_busy(p.acct);
  if (select count(*) from private.brawl_people p where p.code = v_code) < 3 then return jsonb_build_object('err', 'few'); end if;
  update private.brawls x set start_at = now() + interval '8 seconds', end_at = now() + interval '8 seconds' + make_interval(mins => b.mins) where x.code = v_code;
  return private.brawl_card(v_code, v_acct);
end $$;

-- call it off (the host, before it started)
create or replace function public.brawl_cancel(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct();
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  update private.brawls b set gone = true where b.code = private.duel_code(p_code) and b.host = v_acct and b.start_at is null and not b.gone;
  if not found then return jsonb_build_object('err', 'none'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- the prize for a finished brawl (once; I landed a fish and at least two in the room did; at most 3 a day)
create or replace function public.brawl_claim(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text := private.duel_code(p_code); c jsonb; v_pay int; v_day date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  perform 1 from private.brawls b where b.code = v_code for update;
  c := private.brawl_card(v_code, v_acct);
  if c is null then return jsonb_build_object('err', 'none'); end if;
  if not (c->>'me')::boolean then return jsonb_build_object('err', 'not_yours'); end if;
  if c->>'state' <> 'done' then return jsonb_build_object('err', 'not_done'); end if;
  if (c->>'got')::boolean then return jsonb_build_object('err', 'already'); end if;
  v_pay := (c->>'pay')::int;
  if v_pay <= 0 then return jsonb_build_object('err', 'no_fish'); end if;
  if (select count(*) from public.zp_ledger l where l.acct = v_acct and l.reason = 'prize' and l.ref like 'brawl:%'
        and (l.created_at at time zone 'Asia/Seoul')::date = v_day) >= 3 then return jsonb_build_object('err', 'day_cap'); end if;
  if not private.zp_add(v_acct, v_pay, 'prize', 'brawl:' || v_code, 'brawl #' || (c->>'rank')) then return jsonb_build_object('err', 'already'); end if;
  return jsonb_build_object('ok', true, 'pts', v_pay, 'rank', (c->>'rank')::int, 'bal', (select w.bal from public.zp_wallets w where w.acct = v_acct));
end $$;

-- my brawls: the room I am in now, my record (played, 1st places, podiums) and the last 8 finished ones
create or replace function public.brawl_mine() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_n int := 0; v_w int := 0; v_p int := 0; v_list jsonb := '[]'::jsonb; r record; v_ppl jsonb; v_me jsonb; v_k int := 0;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  for r in select b.* from private.brawls b join private.brawl_people p on p.code = b.code
           where p.acct = v_acct and not b.gone and b.start_at is not null and b.end_at <= now() order by b.end_at desc limit 200 loop
    v_ppl := private.brawl_board(r.code);
    select e into v_me from jsonb_array_elements(v_ppl) e where (e->>'a')::uuid = v_acct;
    v_n := v_n + 1;
    if (v_me->>'rank')::int = 1 then v_w := v_w + 1; end if;
    if (v_me->>'rank')::int <= 3 then v_p := v_p + 1; end if;
    if v_k < 8 then
      v_list := v_list || jsonb_build_array(jsonb_build_object('code', r.code, 'mins', r.mins, 'end', private.duel_ms(r.end_at), 'rank', (v_me->>'rank')::int,
        'of', jsonb_array_length(v_ppl), 's', (v_me->>'s')::int, 'top', v_ppl->0->'a'));
      v_k := v_k + 1;
    end if;
  end loop;
  return jsonb_build_object('rec', jsonb_build_object('n', v_n, 'w', v_w, 'p', v_p), 'list', v_list,
    'live', (select private.brawl_card(x, v_acct) from private.brawl_live(v_acct) x where x is not null));
end $$;

/* ---------- 4. who may call what ---------- */
revoke all on table private.brawls, private.brawl_people from public, anon, authenticated;
revoke all on function private.brawl_state(private.brawls), private.brawl_board(text), private.brawl_pay(int), private.brawl_card(text, uuid), private.brawl_live(uuid),
  private.brawl_busy(uuid), private.brawl_leave_open(uuid, text) from public, anon, authenticated;
revoke all on function public.brawl_new(int, text), public.brawl_get(text), public.brawl_join(text), public.brawl_leave(text), public.brawl_start(text),
  public.brawl_cancel(text), public.brawl_claim(text), public.brawl_mine() from public, anon;
grant execute on function public.brawl_new(int, text), public.brawl_get(text), public.brawl_join(text), public.brawl_leave(text), public.brawl_start(text),
  public.brawl_cancel(text), public.brawl_claim(text), public.brawl_mine() to authenticated;
