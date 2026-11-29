-- 0031: 출조 약속 (fishing trips with friends).
-- Someone picks a day and a place (from the week planner) and makes a trip; it gets a 7-letter code that goes in a link.
-- Whoever opens the link answers 「갈래요」 (going), 「고민 중」 (maybe) or 「못 가요」 (can't). The app shows who is coming,
-- counts down to the day, and on the day adds up what the people going have caught (their catches are public already).
-- Only the people with the code see a trip. The place is the words the host typed; the spot is kept to 0.1° (about 10 km),
-- only so everyone sees the same weather for the day. Links and phone numbers are refused in the words.
-- Only adds: tables and functions. Nothing is removed; a host who calls a trip off marks it, it is not deleted.

/* ---------- 1. the tables (private: read only through the functions below) ---------- */
create table if not exists private.trips (
  code text primary key check (code ~ '^[A-Z2-9]{7}$'),
  host uuid not null references auth.users(id) on delete cascade,
  day date not null,
  place text not null,
  lat numeric(4,1), lon numeric(4,1),                 -- about 10 km: for the day's weather only
  fresh boolean not null default false,
  rg text,
  note text not null default '',
  gone boolean not null default false,                -- called off by the host
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists trips_host on private.trips (host, created_at desc);
create table if not exists private.trip_who (
  code text not null references private.trips(code) on delete cascade,
  acct uuid not null references auth.users(id) on delete cascade,
  ans text not null check (ans in ('y', 'm', 'n')),
  at timestamptz not null default clock_timestamp(),
  primary key (code, acct)
);
create index if not exists trip_who_acct on private.trip_who (acct);

/* ---------- 2. small helpers ---------- */
create or replace function private.trip_today() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Seoul')::date;
$$;
create or replace function private.trip_clean(p text, n int) returns text language sql immutable set search_path = '' as $$
  select left(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[<>\r\n\t]', ' ', 'g'), '\s+', ' ', 'g')), n);
$$;
-- web addresses and phone numbers are not allowed in a trip's words
create or replace function private.trip_linky(p text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p, '') ~* '(https?://|www\.|[a-z0-9-]+\.(com|net|org|kr|io|me|ly|gg|co|app|link|xyz)(\W|$))' or coalesce(p, '') ~ '\d[\d\s.-]{7,}\d';
$$;
-- what the app sees of a trip: the answers in order (the host first), at most 60
create or replace function private.trip_card(p_code text, p_me uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', t.code, 'host', t.host, 'day', t.day, 'place', t.place, 'lat', t.lat, 'lon', t.lon, 'fresh', t.fresh, 'rg', t.rg,
    'note', t.note, 'gone', t.gone, 'today', private.trip_today(), 'mine', t.host = p_me,
    'me', (select w.ans from private.trip_who w where w.code = t.code and w.acct = p_me),
    'y', (select count(*) from private.trip_who w where w.code = t.code and w.ans = 'y'),
    'who', coalesce((select jsonb_agg(jsonb_build_object('a', x.acct, 'k', x.ans) order by x.h desc, x.at) from
      (select w.acct, w.ans, w.at, w.acct = t.host as h from private.trip_who w where w.code = t.code order by (w.acct = t.host) desc, w.at limit 60) x), '[]'::jsonb))
  from private.trips t where t.code = p_code;
$$;
create or replace function private.trip_code(p text) returns text language sql immutable set search_path = '' as $$
  select left(upper(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9]', '', 'g')), 7);
$$;

/* ---------- 3. what the app calls ---------- */
-- make a trip: a day from today to 30 days on, a place (1–30 letters), a short note (up to 80)
create or replace function public.trip_new(p_day date, p_place text, p_lat numeric, p_lon numeric, p_fresh boolean, p_rg text, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text; v_place text := private.trip_clean(p_place, 30); v_note text := private.trip_clean(p_note, 80);
  v_geo boolean := p_lat is not null and p_lon is not null and p_lat between -85 and 85 and p_lon between -180 and 180;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  if not private.zp_profile_ok(v_acct) then return jsonb_build_object('err', 'no_profile'); end if;
  if p_day is null or p_day < private.trip_today() or p_day > private.trip_today() + 30 then return jsonb_build_object('err', 'bad_day'); end if;
  if v_place = '' then return jsonb_build_object('err', 'bad_place'); end if;
  if private.trip_linky(v_place || ' ' || v_note) then return jsonb_build_object('err', 'no_links'); end if;
  if (select count(*) from private.trips t where t.host = v_acct and t.created_at > now() - interval '1 day') >= 10 then return jsonb_build_object('err', 'slow'); end if;
  if (select count(*) from private.trips t where t.host = v_acct and not t.gone and t.day >= private.trip_today()) >= 8 then return jsonb_build_object('err', 'too_many'); end if;
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 7));
    exit when not exists (select 1 from private.trips t where t.code = v_code);
  end loop;
  insert into private.trips (code, host, day, place, lat, lon, fresh, rg, note)
    values (v_code, v_acct, p_day, v_place, case when v_geo then round(p_lat, 1) end, case when v_geo then round(p_lon, 1) end,
            coalesce(p_fresh, false), case when p_rg ~ '^[A-Z]{2}$' then p_rg end, v_note);
  insert into private.trip_who (code, acct, ans) values (v_code, v_acct, 'y');
  return private.trip_card(v_code, v_acct);
end $$;

-- a trip by its code (anyone signed in who has the code)
create or replace function public.trip_get(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v jsonb;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  v := private.trip_card(private.trip_code(p_code), v_acct);
  return coalesce(v, jsonb_build_object('err', 'none'));
end $$;

-- answer: y (going), m (maybe), n (can't). The host is always going; at most 30 going; not after the day
create or replace function public.trip_answer(p_code text, p_ans text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text := private.trip_code(p_code); t private.trips%rowtype;
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  select * into t from private.trips x where x.code = v_code for update;
  if not found then return jsonb_build_object('err', 'none'); end if;
  if t.gone then return jsonb_build_object('err', 'gone'); end if;
  if t.day < private.trip_today() then return jsonb_build_object('err', 'past'); end if;
  if p_ans is null or p_ans not in ('y', 'm', 'n') then raise exception 'bad_input'; end if;
  if t.host = v_acct then return jsonb_build_object('err', 'host'); end if;
  if not private.zp_profile_ok(v_acct) then return jsonb_build_object('err', 'no_profile'); end if;
  if p_ans = 'y' and not exists (select 1 from private.trip_who w where w.code = v_code and w.acct = v_acct and w.ans = 'y')
     and (select count(*) from private.trip_who w where w.code = v_code and w.ans = 'y') >= 30 then return jsonb_build_object('err', 'full'); end if;
  if (select count(*) from private.trip_who w where w.code = v_code) >= 60 and not exists (select 1 from private.trip_who w where w.code = v_code and w.acct = v_acct)
    then return jsonb_build_object('err', 'full'); end if;
  insert into private.trip_who as w (code, acct, ans) values (v_code, v_acct, p_ans)
    on conflict (code, acct) do update set ans = excluded.ans, at = case when w.ans = excluded.ans then w.at else clock_timestamp() end;
  return private.trip_card(v_code, v_acct);
end $$;

-- my trips: the ones I made or said I'd go (or maybe) to, from three days ago on, nearest first (at most 12)
create or replace function public.trip_mine() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_acct uuid := public.acct();
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  return jsonb_build_object('today', private.trip_today(), 'trips', coalesce((select jsonb_agg(private.trip_card(x.code, v_acct) order by x.day, x.created_at) from (
    select t.code, t.day, t.created_at from private.trips t join private.trip_who w on w.code = t.code and w.acct = v_acct and w.ans in ('y', 'm')
    where not t.gone and t.day >= private.trip_today() - 3 order by t.day, t.created_at limit 12) x), '[]'::jsonb));
end $$;

-- call it off (the host only)
create or replace function public.trip_cancel(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_acct uuid := public.acct(); v_code text := private.trip_code(p_code);
begin
  if auth.uid() is null or v_acct is null then raise exception 'not_signed_in'; end if;
  update private.trips t set gone = true where t.code = v_code and t.host = v_acct;
  if not found then return jsonb_build_object('err', 'none'); end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on table private.trips, private.trip_who from public, anon, authenticated;
revoke all on function private.trip_today(), private.trip_clean(text, int), private.trip_linky(text), private.trip_card(text, uuid), private.trip_code(text) from public, anon, authenticated;
revoke all on function public.trip_new(date, text, numeric, numeric, boolean, text, text), public.trip_get(text), public.trip_answer(text, text), public.trip_mine(), public.trip_cancel(text) from public, anon;
grant execute on function public.trip_new(date, text, numeric, numeric, boolean, text, text), public.trip_get(text), public.trip_answer(text, text), public.trip_mine(), public.trip_cancel(text) to authenticated;
