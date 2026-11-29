// 0031 출조 약속: make a trip (a day within 30 days, a place, no links or phone numbers), open it by its code, answer
// going / maybe / can't (the host is always going, at most 30 going, not after the day), my trips, calling one off.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'fs';
const M = new URL('../../supabase/migrations/', import.meta.url).pathname;
const db = await PGlite.create({ extensions: { pgcrypto } });
const q = async (sql, params) => { try { return await db.query(sql, params); } catch (e) { throw new Error(e.message + '\n  in: ' + sql.slice(0, 160)); } };
await db.exec(`
create schema auth; create schema extensions;
create extension pgcrypto with schema extensions;
create table auth.users (id uuid primary key, is_anonymous boolean not null default true);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public, auth, extensions to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;
create publication supabase_realtime;
create schema vault;
create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text, description text, created_at timestamptz not null default now());
create view vault.decrypted_secrets as select id, name, secret as decrypted_secret, description, created_at from vault.secrets;
create function vault.create_secret(new_secret text, new_name text default null, new_description text default '') returns uuid
  language sql as $$ insert into vault.secrets (name, secret, description) values (new_name, new_secret, new_description) returning id $$;
`);
for (const f of fs.readdirSync(M).sort().filter(f => !f.includes('_schedule'))) {
  try { await db.exec(fs.readFileSync(M + f, 'utf8')); } catch (e) { console.log('FAILED', f, e.message); process.exit(1); }
}
// the table rights Supabase hands out by default (the migrations narrow them)
await db.exec(`grant all on all tables in schema public to anon, authenticated;`);
await db.exec(`revoke all on public.zp_wallets, public.zp_ledger, public.zp_items, public.zp_owned, public.game_scores, public.live_catches, public.live_dex, public.live_scores from anon, authenticated;
  grant select on public.zp_wallets, public.zp_ledger, public.zp_owned, public.game_scores to authenticated; grant select on public.zp_items to anon, authenticated;`);
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222', C = '33333333-3333-3333-3333-333333333333', D = '44444444-4444-4444-4444-444444444444', E = '55555555-5555-5555-5555-555555555555', F = '66666666-6666-6666-6666-666666666666';
await q(`insert into auth.users values ($1),($2),($3),($4),($5),($6)`, [A, B, C, D, E, F]);
let ok = 0, bad = 0; const check = (c, m) => { if (c) ok++; else { bad++; console.log('  ✗', m); } };
const asRole = async (role, uid, fn) => { await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid || ''}', false);`); try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); } };
const as = (uid, fn) => asRole('authenticated', uid, fn);
const fails = async fn => { try { await fn(); return null; } catch (e) { return e.message.split('\n')[0]; } };
const J = JSON.stringify;
// A, B, C, F have profiles; D has none; E is A's phone (a linked device)
await q(`insert into public.anglers (id, data) values ($1, $2), ($3, $4), ($5, $6), ($7, $8)`, [A, J({ nick: 'Ann', catches: [] }), B, J({ nick: 'Bob', catches: [] }), C, J({ nick: 'Cat', catches: [] }), F, J({ nick: 'Fay', catches: [] })]);
await q(`insert into private.links (member, owner) values ($1, $2)`, [E, A]);
const rpc = (uid, sql, params) => as(uid, async () => (await q(sql, params)).rows[0].r);
const today = (await q(`select private.trip_today()::text d`)).rows[0].d;
const addD = n => new Date(Date.parse(today + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const mk = (uid, o = {}) => rpc(uid, `select public.trip_new($1::date, $2, $3, $4, $5, $6, $7) r`, [o.day || addD(3), o.place ?? '기장 방파제', o.lat ?? 35.2345, o.lon ?? 129.2219, !!o.fresh, o.rg || 'KS', o.note ?? '새벽 5시에 만나요']);
const get = (uid, code) => rpc(uid, `select public.trip_get($1) r`, [code]);
const ans = (uid, code, a) => rpc(uid, `select public.trip_answer($1, $2) r`, [code, a]);
const mine = uid => rpc(uid, `select public.trip_mine() r`);

// ---------- who may ask ----------
{
  check(/permission denied|not_signed_in/.test(await fails(() => asRole('anon', '', () => q(`select public.trip_mine()`))) || ''), 'a visitor who is not signed in cannot ask');
  check(/permission denied/.test(await fails(() => as(A, () => q(`select * from private.trips`))) || ''), 'the trip tables are private');
  check(/permission denied/.test(await fails(() => as(A, () => q(`select * from private.trip_who`))) || ''), 'the answers are private');
  check(/permission denied/.test(await fails(() => as(A, () => q(`select private.trip_card('ABCDEFG', $1)`, [A]))) || ''), 'nobody calls the inner functions');
  check((await mine(A)).trips.length === 0 && (await mine(A)).today === today, 'at first: no trips');
}

// ---------- making a trip ----------
let T1;
{
  const r = await mk(A);
  T1 = r.code;
  check(/^[A-Z2-9]{7}$/.test(r.code) && r.day === addD(3) && r.place === '기장 방파제' && r.note === '새벽 5시에 만나요' && r.mine === true && r.me === 'y' && r.y === 1, 'a trip: a 7-letter code, the day, the place, the note ' + J(r).slice(0, 160));
  check(+r.lat === 35.2 && +r.lon === 129.2, 'the spot is kept to 0.1° (about 10 km) only');
  check(r.who.length === 1 && r.who[0].a === A && r.who[0].k === 'y', 'the host is going');
  check((await mk(D)).err === 'no_profile', 'no profile, no trip');
  check((await mk(A, { day: addD(-1) })).err === 'bad_day', 'not a day that has gone');
  check((await mk(A, { day: addD(31) })).err === 'bad_day', 'not more than 30 days on');
  check(!(await mk(A, { day: today })).err, 'today is fine');
  check((await mk(A, { place: '   ' })).err === 'bad_place', 'a place is needed');
  check((await mk(A, { note: '오픈채팅 https://open.kakao.com/x' })).err === 'no_links', 'no links in the note');
  check((await mk(A, { note: '연락 010-1234-5678' })).err === 'no_links', 'no phone numbers in the note');
  check((await mk(A, { place: 'abc.com 앞' })).err === 'no_links', 'no web addresses in the place');
  const long = await mk(A, { place: '가'.repeat(50), note: '<b>나</b>\n'.repeat(30), lat: 999, lon: 5 });
  check(long.place.length === 30 && long.note.length <= 80 && !/[<>\n]/.test(long.note) && long.lat === null && long.lon === null, 'long words are cut, marks taken out, a wrong spot dropped');
  const viaPhone = await mk(E, { place: '송정' });
  check(viaPhone.host === A && viaPhone.mine === true, 'made on A\'s phone (a linked device): the trip is A\'s');
}

// ---------- opening it by the code, answering ----------
{
  const g = await get(B, T1.toLowerCase().slice(0, 4) + '-' + T1.slice(4));
  check(g.code === T1 && g.mine === false && g.me === null && g.y === 1, 'anyone with the code (any case, a dash) sees the trip');
  check((await get(B, 'ZZZZZZZ')).err === 'none', 'a wrong code: nothing');
  let r = await ans(B, T1, 'y');
  check(r.me === 'y' && r.y === 2 && r.who[1].a === B, 'B is going: 2 going, B after the host');
  r = await ans(C, T1, 'm');
  check(r.me === 'm' && r.y === 2 && r.who.length === 3, 'C maybe: still 2 going, 3 answers');
  r = await ans(B, T1, 'n');
  check(r.me === 'n' && r.y === 1, 'B can\'t after all');
  r = await ans(B, T1, 'y');
  check(r.y === 2, 'and then can again');
  check((await ans(A, T1, 'n')).err === 'host' && (await ans(E, T1, 'n')).err === 'host', 'the host (on any device) is always going');
  check((await ans(D, T1, 'y')).err === 'no_profile', 'no profile, no answer');
  check(/bad_input/.test(await fails(() => ans(B, T1, 'x')) || ''), 'only y, m or n');
  check((await ans(B, 'ZZZZZZZ', 'y')).err === 'none', 'no trip, no answer');
}

// ---------- my trips ----------
{
  const a = await mine(A), b = await mine(B), c = await mine(C), f = await mine(F);
  check(a.trips.length === 4 && a.trips[0].day === today, 'the host sees the trips made, nearest first');
  check(b.trips.length === 1 && b.trips[0].code === T1 && b.trips[0].me === 'y', 'B sees the trip B is going to');
  check(c.trips.length === 1 && c.trips[0].me === 'm', 'C sees the maybe too');
  await ans(F, T1, 'n');
  check((await mine(F)).trips.length === 0 && f.trips.length === 0, 'F said no: not in F\'s trips');
}

// ---------- full, past, called off ----------
{
  // 30 going at most
  const ids = []; for (let i = 0; i < 30; i++) ids.push(`aaaaaaaa-0000-0000-0000-${String(i).padStart(12, '0')}`);
  await q(`insert into auth.users select unnest($1::uuid[])`, [ids]);
  await q(`insert into public.anglers (id, data) select x, '{"nick":"N"}'::jsonb from unnest($1::uuid[]) x`, [ids]);
  const T2 = (await mk(C, { place: '을왕리' })).code;
  let last; for (const x of ids) last = await ans(x, T2, 'y');
  check(last.err === 'full', 'at most 30 going: the 30th more is refused');
  check((await get(C, T2)).y === 30, '30 going');
  check(!(await ans(ids[28], T2, 'm')).err && (await ans(ids[29], T2, 'y')).y === 30, 'when one steps back, another can go');
  // the day has gone
  await q(`update private.trips set day = $2::date where code = $1`, [T2, addD(-1)]);
  check((await ans(B, T2, 'y')).err === 'past', 'no answers after the day');
  check((await mine(C)).trips.some(x => x.code === T2), 'a trip of yesterday still shows (for the record of the day)');
  await q(`update private.trips set day = $2::date where code = $1`, [T2, addD(-4)]);
  check(!(await mine(C)).trips.some(x => x.code === T2), 'one from four days ago no longer shows');
  // called off
  check((await rpc(B, `select public.trip_cancel($1) r`, [T1])).err === 'none', 'only the host can call it off');
  check((await rpc(E, `select public.trip_cancel($1) r`, [T1])).ok === true, 'the host (on the phone) calls it off');
  check((await get(B, T1)).gone === true && (await ans(B, T1, 'y')).err === 'gone', 'a called-off trip says so and takes no answers');
  check(!(await mine(B)).trips.some(x => x.code === T1), 'and leaves my trips');
  check((await q(`select count(*)::int n from private.trips where code = $1`, [T1])).rows[0].n === 1, 'it is marked, not deleted');
}

// ---------- too many, leaving ----------
{
  for (let i = 0; i < 5; i++) await mk(A, { place: 'p' + i });
  check((await mk(A, { place: 'one more' })).err === 'too_many', 'at most 8 open trips'); check((await mk(A, { place: 'again', day: addD(1) })).err === 'too_many', 'still'); await q(`update private.trips set gone = true where host = $1`, [A]); check(!(await mk(A, { place: 'ten' })).err && (await mk(A, { place: 'eleven' })).err === 'slow', 'and at most 10 made a day');
  await q(`delete from auth.users where id = $1`, [B]);
  check(!(await q(`select 1 from private.trip_who where acct = $1`, [B])).rows.length, 'when an account goes, its answers go too');
  await q(`delete from auth.users where id = $1`, [C]);
  check(!(await q(`select 1 from private.trips where host = $1`, [C])).rows.length, 'and the trips it made');
}
console.log(`${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
