// 0032 찌릿 듀얼: open a duel (3/5/10 min), join by its code (not your own, not a taken or old one, not while in another),
// the countdown and the clock, both sides' points from live_catches in the window only, the winner (points, then fish,
// then a draw), watching with the code, the prize (once, both must land a fish, 3 a day), the rematch, my record.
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
const rpc = (uid, sql, params) => as(uid, async () => (await q(sql, params)).rows[0].r);
const mk = (uid, mins = 5, of = null) => rpc(uid, `select public.duel_new($1, $2) r`, [mins, of]);
const get = (uid, code) => rpc(uid, `select public.duel_get($1) r`, [code]);
const join = (uid, code) => rpc(uid, `select public.duel_join($1) r`, [code]);
const claim = (uid, code) => rpc(uid, `select public.duel_claim($1) r`, [code]);
const mine = uid => rpc(uid, `select public.duel_mine() r`);
const SP = (await q(`select id, tier from public.live_species order by id limit 1`)).rows[0];
// a landed fish at a moment (seconds from now)
const fish = (acct, score, sec) => q(`insert into public.live_catches (acct, sp, cm, tier, score, pts, onsite, gx, gy, wk, created_at) values ($1, $2, 30, $3, $4, 1, false, 1, 1, private.zp_week(), now() + make_interval(secs => $5))`, [acct, SP.id, SP.tier, score, sec]);
// a landed fish some seconds after a duel's start
const fishIn = (acct, score, code, sec) => q(`insert into public.live_catches (acct, sp, cm, tier, score, pts, onsite, gx, gy, wk, created_at) select $1, $2, 30, $3, $4, 1, false, 1, 1, private.zp_week(), d.start_at + make_interval(secs => $5) from private.duels d where d.code = $6`, [acct, SP.id, SP.tier, score, sec, code]);
// move a duel's clock (seconds: negative = it began that long ago)
// (the fish already landed move with it, so they stay where they were in the duel)
const shift = async (code, sec) => { await q(`update public.live_catches set created_at = created_at + make_interval(secs => $1) where created_at >= (select made_at from private.duels where code = $2)`, [sec, code]); return q(`update private.duels set start_at = start_at + make_interval(secs => $2), end_at = end_at + make_interval(secs => $2), made_at = made_at + make_interval(secs => $2) where code = $1`, [code, sec]); };

// ---------- who may ask ----------
{
  check(/permission denied|not_signed_in/.test(await fails(() => asRole('anon', '', () => q(`select public.duel_mine()`))) || ''), 'a visitor who is not signed in cannot ask');
  check(/permission denied/.test(await fails(() => as(A, () => q(`select * from private.duels`))) || ''), 'the duel table is private');
  check(/permission denied/.test(await fails(() => as(A, () => q(`select private.duel_card('ABCDEF', $1)`, [A]))) || ''), 'nobody calls the inner functions');
  const m = await mine(A); check(m.rec.w === 0 && m.list.length === 0 && m.live === null, 'at first: no duels, no record');
}

// ---------- opening one ----------
let D1;
{
  check((await mk(D)).err === 'no_profile', 'no profile: no duel');
  check((await mk(A, 7)).err === 'bad_mins', 'only 3, 5 or 10 minutes');
  const a = await mk(A, 5); D1 = a.code;
  check(/^[A-Z2-9]{6}$/.test(a.code) && a.state === 'open' && a.me === 'h' && a.mins === 5 && a.guest === null, 'a duel: a 6-letter code, open, I am the host');
  const b = await mk(A, 3); check(b.state === 'open' && (await get(A, a.code)).state === 'gone', 'a new one closes my older open one');
  D1 = b.code;
  check((await get(E, D1)).me === 'h', 'my linked phone is the same host');
  check((await join(E, D1)).err === 'host', 'I cannot join my own duel (not even from my phone)');
  check((await get(C, 'nope')).err === 'none', 'a wrong code: none');
  check((await get(C, D1.toLowerCase())).code === D1, 'the code is read in any case');
}

// ---------- joining, the countdown, the clock ----------
{
  check((await join(D, D1)).err === 'no_profile', 'no profile: cannot join');
  const j = await join(B, D1);
  check(j.state === 'ready' && j.me === 'g' && j.guest === B && j.end - j.start === 3 * 60e3 && j.start - j.now > 6000 && j.start - j.now <= 8000, 'joined: an 8-second countdown, then 3 minutes');
  check((await join(C, D1)).err === 'taken', 'a third angler cannot join a taken duel');
  check((await join(B, D1)).code === D1, 'joining twice is harmless');
  check((await get(C, D1)).me === null && (await get(C, D1)).state === 'ready', 'anyone with the code can watch');
  check((await mk(B)).err === 'busy' && (await mk(A)).err === 'busy', 'in a duel: no new duel until it ends');
  const other = await mk(C); check((await join(A, other.code)).err === 'busy', 'in a duel: cannot join another');
  // the clock runs: fish before the start do not count
  await fish(A, 999, 2); // lands during the countdown
  await shift(D1, -30); // the duel began 22 seconds ago
  await fish(A, 120, 0); await fish(A, 80, -5); await fish(B, 150, -1); await fish(C, 500, -2);
  const g = await get(A, D1);
  check(g.state === 'on' && g.h.s === 200 && g.h.n === 2 && g.g.s === 150 && g.g.n === 1, 'while it runs: only both sides\' fish in the window count (' + J([g.h, g.g]) + ')');
  check(g.win === null && g.pay === 0, 'no winner while it runs');
  check(g.feed.length === 3 && g.feed.every(f => ['h', 'g'].includes(f.w)) && g.h.best.cm === 30, 'the feed: the fish of the two, the best fish');
  check((await claim(A, D1)).err === 'not_done', 'no prize before the end');
}

// ---------- the end, the winner, the prize ----------
{
  await shift(D1, -170); // it ended 12 seconds ago
  await fish(B, 900, 0); // after the end: does not count
  const g = await get(B, D1);
  check(g.state === 'done' && g.win === 'h' && g.g.s === 150 && g.pay === 10, 'done: the higher total wins; the other gets 10P (' + J(g) + ')');
  check((await get(A, D1)).pay === 30, 'the winner gets 30P');
  check((await claim(C, D1)).err === 'not_yours', 'a watcher gets no prize');
  const c1 = await claim(A, D1); check(c1.ok && c1.pts === 30, 'the winner takes 30P');
  check((await claim(E, D1)).err === 'already', 'once (not again from my phone)');
  check((await get(A, D1)).got === true, 'the card knows it was taken');
  check((await claim(B, D1)).pts === 10, 'the other takes 10P');
  const m = await mine(A); check(m.rec.w === 1 && m.rec.l === 0 && m.list[0].code === D1 && m.list[0].my === 200 && m.list[0].their === 150 && m.list[0].opp === B, 'my record: 1 win, the last duel');
  check((await mine(B)).rec.l === 1, 'the other\'s record: 1 loss');
}

// ---------- the rematch ----------
let D2;
{
  const r = await mk(B, 10, D1); D2 = r.code;
  check(r.of === D1 && r.mins === 10, 'a rematch points at the old duel');
  const old = await get(A, D1); check(old.next === D2 && old.nextBy === B, 'the old duel shows the rematch to the other');
  const j = await join(A, D2); check(j.state === 'ready' && j.guest === A, 'the rematch is taken up');
  check((await get(A, D1)).next === null, 'a taken rematch is no longer offered');
  const x = await mk(C, 5, D1); check(x.of === null, 'a rematch of a duel I was not in is a plain duel');
}

// ---------- a draw, no fish, the day cap (each duel moved to its own hour in the past) ----------
{
  await shift(D2, -2 * 3600); // ended long ago, nobody fished
  let g = await get(A, D2); check(g.state === 'done' && g.win === 'd' && g.pay === 0, 'nobody caught anything: a draw, no prize');
  check((await claim(A, D2)).err === 'no_fish', 'no fish: no prize');
  // a draw with fish on both sides: 15P each
  const d3 = (await mk(A, 3)).code; await join(B, d3); await shift(d3, -3 * 3600); await fishIn(A, 100, d3, 30); await fishIn(B, 100, d3, 40);
  g = await get(A, d3); check(g.win === 'd' && g.pay === 15, 'same points, same fish: a draw, 15P each');
  check((await claim(A, d3)).pts === 15, 'a draw pays 15P');
  // the same points, more fish wins
  const d4 = (await mk(A, 3)).code; await join(B, d4); await shift(d4, -4 * 3600); await fishIn(A, 60, d4, 30); await fishIn(A, 40, d4, 31); await fishIn(B, 100, d4, 40);
  g = await get(B, d4); check(g.win === 'h' && g.pay === 10, 'the same points: more fish wins');
  check((await claim(A, d4)).pts === 30, 'third prize duel today');
  const d5 = (await mk(A, 3)).code; await join(B, d5); await shift(d5, -5 * 3600); await fishIn(A, 60, d5, 30); await fishIn(B, 10, d5, 40); await fishIn(B, 500, d5, 181);
  check((await get(A, d5)).g.s === 10, 'a fish after the last second does not count');
  check((await claim(A, d5)).err === 'day_cap', 'at most 3 prize duels a day');
  check((await claim(B, d5)).pts === 10, 'the cap is each angler\'s own');
  const m = await mine(A); check(m.rec.w === 3 && m.rec.d === 2 && m.rec.l === 0 && m.list.length === 5, 'my record adds up (' + J(m.rec) + ')');
}

// ---------- old and called-off duels ----------
{
  const o = (await mk(C, 5)).code;
  check((await rpc(C, `select public.duel_cancel($1) r`, [o])).ok, 'the host calls an open duel off');
  check((await join(B, o)).err === 'gone', 'a called-off duel cannot be joined');
  const p = (await mk(C, 5)).code; await shift(p, -31 * 60);
  check((await get(B, p)).state === 'expired' && (await join(B, p)).err === 'expired', 'nobody came in 30 minutes: expired');
  check((await rpc(B, `select public.duel_cancel($1) r`, [D1])).err === 'none', 'only the host, only before anyone joined');
  const q1 = (await mk(C, 5)).code; const live = await mine(C); check(live.live && live.live.code === q1 && live.live.state === 'open', 'my running duel shows on my list');
}

console.log(`${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
