// 0033 찌릿 난투전: open a room (3/5/10 min), join by its code (up to 6, not after the start, not while in a running brawl),
// leaving, the host starts with 3 or more, the 8-second countdown, everyone's points from live_catches in the window only, ranks
// (ties share a place), watching, the prize by place (once, 2 fishers, 3 a day), the rematch, my record, calling off, expiry.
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
await db.exec(`grant all on all tables in schema public to anon, authenticated;`);
await db.exec(`revoke all on public.zp_wallets, public.zp_ledger, public.zp_items, public.zp_owned, public.game_scores, public.live_catches, public.live_dex, public.live_scores from anon, authenticated;
  grant select on public.zp_wallets, public.zp_ledger, public.zp_owned, public.game_scores to authenticated; grant select on public.zp_items to anon, authenticated;`);
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222', C = '33333333-3333-3333-3333-333333333333', D = '44444444-4444-4444-4444-444444444444', E = '55555555-5555-5555-5555-555555555555';
await q(`insert into auth.users values ($1),($2),($3),($4),($5)`, [A, B, C, D, E]);
let ok = 0, bad = 0; const check = (c, m) => { if (c) ok++; else { bad++; console.log('  ✗', m); } };
const asRole = async (role, uid, fn) => { await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid || ''}', false);`); try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); } };
const as = (uid, fn) => asRole('authenticated', uid, fn);
const fails = async fn => { try { await fn(); return null; } catch (e) { return e.message.split('\n')[0]; } };
const J = JSON.stringify;
// A, B, C have profiles; D has none; E is A's phone (a linked device)
await q(`insert into public.anglers (id, data) values ($1, $2), ($3, $4), ($5, $6)`, [A, J({ nick: 'Ann', catches: [] }), B, J({ nick: 'Bob', catches: [] }), C, J({ nick: 'Cat', catches: [] })]);
await q(`insert into private.links (member, owner) values ($1, $2)`, [E, A]);
const U = n => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`;
const F = U(10), G = U(11), H = U(12), I = U(13), K = U(14);
await q(`insert into auth.users values ($1),($2),($3),($4),($5)`, [F, G, H, I, K]);
await q(`insert into public.anglers (id, data) values ($1, $2), ($3, $4), ($5, $6), ($7, $8), ($9, $10)`, [F, J({ nick: 'Fin', catches: [] }), G, J({ nick: 'Gil', catches: [] }), H, J({ nick: 'Hal', catches: [] }), I, J({ nick: 'Ivy', catches: [] }), K, J({ nick: 'Kim', catches: [] })]);
const rpc = (uid, sql, params) => as(uid, async () => (await q(sql, params)).rows[0].r);
const mk = (uid, mins = 5, of = null) => rpc(uid, `select public.brawl_new($1, $2) r`, [mins, of]);
const get = (uid, code) => rpc(uid, `select public.brawl_get($1) r`, [code]);
const join = (uid, code) => rpc(uid, `select public.brawl_join($1) r`, [code]);
const leave = (uid, code) => rpc(uid, `select public.brawl_leave($1) r`, [code]);
const start = (uid, code) => rpc(uid, `select public.brawl_start($1) r`, [code]);
const claim = (uid, code) => rpc(uid, `select public.brawl_claim($1) r`, [code]);
const mine = uid => rpc(uid, `select public.brawl_mine() r`);
const SP = (await q(`select id, tier from public.live_species order by id limit 1`)).rows[0];
const fish = (acct, score, sec) => q(`insert into public.live_catches (acct, sp, cm, tier, score, pts, onsite, gx, gy, wk, created_at) values ($1, $2, 30, $3, $4, 1, false, 1, 1, private.zp_week(), now() + make_interval(secs => $5))`, [acct, SP.id, SP.tier, score, sec]);
const fishIn = (acct, score, code, sec) => q(`insert into public.live_catches (acct, sp, cm, tier, score, pts, onsite, gx, gy, wk, created_at) select $1, $2, 30, $3, $4, 1, false, 1, 1, private.zp_week(), b.start_at + make_interval(secs => $5) from private.brawls b where b.code = $6`, [acct, SP.id, SP.tier, score, sec, code]);
const shift = async (code, sec) => {
  await q(`update public.live_catches set created_at = created_at + make_interval(secs => $1) where created_at >= (select made_at from private.brawls where code = $2) and acct in (select acct from private.brawl_people where code = $2)`, [sec, code]);
  await q(`update private.brawl_people set joined_at = joined_at + make_interval(secs => $2) where code = $1`, [code, sec]);
  return q(`update private.brawls set start_at = start_at + make_interval(secs => $2), end_at = end_at + make_interval(secs => $2), made_at = made_at + make_interval(secs => $2) where code = $1`, [code, sec]);
};
const who = c => c.ppl.map(p => p.a);

// ---------- who may ask ----------
{
  check(/permission denied|not_signed_in/.test(await fails(() => asRole('anon', '', () => q(`select public.brawl_mine()`))) || ''), 'a visitor who is not signed in cannot ask');
  check(/permission denied/.test(await fails(() => as(A, () => q(`select * from private.brawls`))) || ''), 'the room table is private');
  check(/permission denied/.test(await fails(() => as(A, () => q(`select * from private.brawl_people`))) || ''), 'the people table is private');
  check(/permission denied/.test(await fails(() => as(A, () => q(`select private.brawl_card('ABCDEF', $1)`, [A]))) || ''), 'nobody calls the inner functions');
  const m = await mine(A); check(m.rec.n === 0 && m.list.length === 0 && m.live === null, 'at first: no brawls, no record');
}

// ---------- opening a room, coming in, leaving ----------
let R1;
{
  check((await mk(D)).err === 'no_profile', 'no profile: no room');
  check((await mk(A, 7)).err === 'bad_mins', 'only 3, 5 or 10 minutes');
  const a = await mk(A, 5);
  check(/^[A-Z2-9]{6}$/.test(a.code) && a.state === 'open' && a.me === true && a.mins === 5 && a.max === 6 && J(who(a)) === J([A]), 'a room: a 6-letter code, open, I am in it');
  const b = await mk(A, 3); check(b.state === 'open' && (await get(A, a.code)).state === 'gone', 'a new room calls my older open one off');
  R1 = b.code;
  check((await get(E, R1)).me === true, 'my linked phone is me');
  check((await join(E, R1)).code === R1 && (await get(A, R1)).ppl.length === 1, 'joining from my phone does not add a second me');
  check((await get(C, 'nope')).err === 'none', 'a wrong code: none');
  check((await join(D, R1)).err === 'no_profile', 'no profile: cannot come in');
  for (const u of [B, C, F, G]) await join(u, R1);
  let g = await get(C, R1);
  check(J(who(g)) === J([A, B, C, F, G]) && g.state === 'open' && g.rank === null, 'five in the room, in the order they came');
  check((await join(B, R1)).ppl.length === 5, 'coming in twice is harmless');
  const x = await join(H, R1); check(x.ppl.length === 6, 'the sixth comes in');
  check((await join(K, R1)).err === 'full', 'a seventh cannot come in: full');
  check((await leave(A, R1)).err === 'none', 'the host does not leave (they call it off)');
  check((await leave(H, R1)).ok && (await get(A, R1)).ppl.length === 5, 'someone steps out before the start');
  check((await leave(H, R1)).err === 'none', 'stepping out twice: none');
  // coming into another room takes me out of this one; opening my own does too
  const other = (await mk(H, 5)).code;
  check((await join(G, other)).ppl.length === 2 && !(await get(A, R1)).ppl.some(p => p.a === G), 'coming into another room takes me out of the first');
  await join(G, R1); check(!(await get(H, other)).ppl.some(p => p.a === G), 'and back again');
  check((await start(B, R1)).err === 'not_host', 'only the host starts');
}

// ---------- starting, the countdown, the clock ----------
{
  const small = (await mk(H, 5)).code; await join(K, small);
  check((await start(H, small)).err === 'few', 'two in a room: too few to start (3 or more)');
  await rpc(H, `select public.brawl_cancel($1) r`, [small]);
  const s = await start(A, R1);
  check(s.state === 'ready' && s.end - s.start === 3 * 60e3 && s.start - s.now > 6000 && s.start - s.now <= 8000, 'started: an 8-second countdown, then 3 minutes');
  check((await start(A, R1)).err === 'started', 'starting twice: no');
  check((await join(H, R1)).err === 'started', 'nobody comes in after the start');
  check((await leave(B, R1)).err === 'none', 'nobody steps out after the start');
  check((await get(D, R1)).me === false && (await get(D, R1)).state === 'ready', 'anyone with the code can watch');
  check((await mk(B)).err === 'busy', 'in a running brawl: no new room');
  const o2 = (await mk(H, 5)).code; check((await join(C, o2)).err === 'busy', 'in a running brawl: cannot come into another');
  await fish(A, 999, 2);  // lands during the countdown
  await shift(R1, -30);   // began 22 seconds ago
  await fish(A, 120, 0); await fish(A, 80, -5); await fish(B, 300, -1); await fish(C, 200, -2); await fish(F, 200, -3); await fish(H, 900, -1); // H is not in the room
  const g = await get(A, R1);
  check(g.state === 'on' && J(g.ppl.map(p => [p.s, p.n])) === J([[300, 1], [200, 2], [200, 1], [200, 1], [0, 0]]), 'while it runs: only the room\'s fish in the window count, ranked (' + J(g.ppl.map(p => [p.s, p.n])) + ')');
  check(J(g.ppl.map(p => p.rank)) === J([1, 2, 3, 3, 5]) && g.rank === 2, 'points then fish; equal points and fish share a place');
  check(g.ppl[0].a === B && g.ppl[0].best.cm === 30 && g.ppl[4].best === null, 'each one\'s best fish');
  check(g.feed.length === 5 && !g.feed.some(f => f.a === H), 'the feed: the room\'s fish only');
  check(g.pay === 0 && (await claim(A, R1)).err === 'not_done', 'no prize before the end');
}

// ---------- the end, the prize by place ----------
{
  await shift(R1, -170); // ended 12 seconds ago
  await fish(G, 900, 0); // after the end: does not count
  const g = await get(G, R1);
  check(g.state === 'done' && g.ppl[4].a === G && g.ppl[4].s === 0, 'done: a fish after the end does not count');
  check(g.pay === 0 && (await claim(G, R1)).err === 'no_fish', 'no fish: no prize');
  check((await get(B, R1)).pay === 40 && (await get(A, R1)).pay === 25 && (await get(C, R1)).pay === 15 && (await get(F, R1)).pay === 15, '1st 40P, 2nd 25P, a shared 3rd 15P each');
  check((await claim(D, R1)).err === 'not_yours', 'a watcher gets no prize');
  const c1 = await claim(B, R1); check(c1.ok && c1.pts === 40 && c1.rank === 1, 'the winner takes 40P');
  check((await claim(B, R1)).err === 'already', 'once');
  check((await claim(E, R1)).pts === 25 && (await claim(A, R1)).err === 'already', 'my phone takes my prize; then not again');
  check((await get(A, R1)).got === true, 'the card knows it was taken');
  const m = await mine(A); check(m.rec.n === 1 && m.rec.w === 0 && m.rec.p === 1 && m.list[0].code === R1 && m.list[0].rank === 2 && m.list[0].of === 5 && m.list[0].s === 200 && m.list[0].top === B, 'my record: played 1, a podium (' + J(m) + ')');
  check((await mine(B)).rec.w === 1, 'the winner\'s record: one win');
}

// ---------- the rematch ----------
let R2;
{
  const r = await mk(C, 10, R1); R2 = r.code;
  check(r.of === R1 && r.mins === 10, 'a rematch points at the old room');
  const old = await get(A, R1); check(old.next === R2 && old.nextBy === C, 'the old room shows the rematch');
  await join(A, R2); await join(B, R2); const s = await start(C, R2); check(s.state === 'ready' && s.ppl.length === 3, 'the rematch fills and starts');
  check((await get(A, R1)).next === null, 'a started rematch is no longer offered');
  const x = await mk(K, 5, R1); check(x.of === null, 'a rematch of a room I was not in is a plain room');
}

// ---------- 2 fishers needed, the day cap ----------
{
  await shift(R2, -2 * 3600);
  await fishIn(A, 100, R2, 20);
  let g = await get(A, R2); check(g.state === 'done' && g.rank === 1 && g.pay === 0, 'only one fisher in the room: no prizes');
  const play = async (hrs, scores) => { const c = (await mk(A, 3)).code; await join(B, c); await join(C, c); await start(A, c); await shift(c, -hrs * 3600); let k = 0; for (const [u, s, at] of scores) await fishIn(u, s, c, at != null ? at : 10 + k++); return c; };
  const r3 = await play(3, [[A, 50], [B, 60]]); check((await claim(A, r3)).pts === 25, 'second place: 25P (2nd prize brawl today)');
  const r4 = await play(4, [[A, 90], [C, 10]]); check((await claim(A, r4)).pts === 40, 'third prize brawl today');
  const r5 = await play(5, [[A, 90], [C, 10], [C, 500, 181]]);
  const r5b = (await get(A, r5)); check(r5b.ppl.find(p => p.a === C).s === 10, 'a fish after the last second does not count');
  check((await claim(A, r5)).err === 'day_cap', 'at most 3 prize brawls a day');
  check((await claim(C, r5)).pts === 25, 'the cap is each angler\'s own');
  const m = await mine(A); check(m.rec.n === 5 && m.rec.w === 3 && m.rec.p === 5 && m.list.length === 5, 'my record adds up (' + J(m.rec) + ')');
}

// ---------- called off, expired, the live room ----------
{
  const o = (await mk(F, 5)).code; await join(G, o);
  check((await rpc(G, `select public.brawl_cancel($1) r`, [o])).err === 'none', 'only the host calls it off');
  check((await rpc(F, `select public.brawl_cancel($1) r`, [o])).ok, 'the host calls an open room off');
  check((await join(H, o)).err === 'gone' && (await get(G, o)).state === 'gone', 'a called-off room cannot be joined');
  const p = (await mk(F, 5)).code; await shift(p, -31 * 60);
  check((await get(G, p)).state === 'expired' && (await join(G, p)).err === 'expired', 'not started in 30 minutes: expired');
  check((await start(F, p)).err === 'expired', 'an expired room cannot start');
  const q1 = (await mk(F, 5)).code; await join(G, q1);
  const lv = await mine(G); check(lv.live && lv.live.code === q1 && lv.live.state === 'open', 'the room I am in shows on my list');
  // someone in the room is in a running brawl elsewhere by the time the host starts: they step out
  const r6 = (await mk(H, 3)).code; await join(K, r6); await join(I, r6);
  await q(`insert into private.brawl_people (code, acct) values ($1, $2)`, [r6, A]); // A came in earlier (as if before A's other room started)
  const busyRoom = (await mk(G, 3)).code; // G leaves q1 for its own room
  await join(B, busyRoom); await join(C, busyRoom); await q(`insert into private.brawl_people (code, acct) values ($1, $2) on conflict do nothing`, [busyRoom, A]); await start(G, busyRoom);
  await shift(busyRoom, -10); // running now
  const st = await start(H, r6);
  check(st.state === 'ready' && !st.ppl.some(p => p.a === A), 'at the start, someone busy in another running brawl steps out of this one');
}

// ---------- leaving the app ----------
{
  await q(`delete from auth.users where id = $1`, [H]);
  check((await q(`select count(*)::int n from private.brawls where host = $1`, [H])).rows[0].n === 0 && (await q(`select count(*)::int n from private.brawl_people where acct = $1`, [H])).rows[0].n === 0, 'a deleted account takes its rooms and places with it');
}

console.log(`${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
