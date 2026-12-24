#!/usr/bin/env bash
# Runs every check: database rules (PGlite), the website against a fake Supabase, the Claude page against a fake runtime.
# Needs Node 18+, Python 3 and Playwright with Chromium (`require('playwright')` must work).
# Screenshots land in tests/out/ (not committed). Exit code is non-zero if anything fails.
set -u
cd "$(dirname "$0")"
# a server left over from another run would answer with its old data
for p in 8768 8766; do if curl -s -o /dev/null --max-time 2 "http://127.0.0.1:$p/"; then echo "SOMETHING IS ALREADY RUNNING ON PORT $p: stop it first"; exit 1; fi; done
[ -d node_modules/@electric-sql/pglite ] && [ -d node_modules/leaflet ] && [ -d node_modules/qrcode-generator ] || npm install --no-audit --no-fund --silent
(cd .. && python3 build.py) || exit 1
# both pages must at least parse (a stray quote in a translation once broke the whole website)
node -e 'const fs=require("fs");let bad=0;for(const f of ["../index.html","../artifact.html"]){const h=fs.readFileSync(f,"utf8");for(const m of h.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)){try{new Function(m[1])}catch(e){console.log("SYNTAX ERROR in "+f+": "+e.message);bad=1}}}process.exit(bad)' || { echo "SOME CHECKS FAILED (the built page does not parse)"; exit 1; }
fail=0
echo "== database rules"; node db/rules.test.mjs | tail -3; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== live database before the reset"; node db/before-reset.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== phone notices: database"; node db/push.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== phone notices: encryption (RFC 8291)"; node push/webpush.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== morning notice: database"; node db/morning.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== live chat, 1:1, leaving: database"; node db/chat.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== points, weekly board, lure shop: database"; node db/points.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== 찌릿 라이브: database"; node db/live.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== daily missions and the streak: database"; node db/daily.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== fish-book sets and titles: database"; node db/sets.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== legendary monster raid: database"; node db/raid.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== raid record and raid titles: database"; node db/raidrec.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== sea turf and the club war: database"; node db/turf.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== fishing trips with friends: database"; node db/trips.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== 찌릿 듀얼: database"; node db/duels.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== 찌릿 난투전: database"; node db/brawls.test.mjs | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== the game: its rules, played by robots"; node game/rules.test.mjs | tail -4; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
node web/server.js > out-web-server.log 2>&1 & WS=$!
node claude/server.js > out-claude-server.log 2>&1 & CS=$!
trap 'kill $WS $CS 2>/dev/null; rm -f out-web-server.log out-claude-server.log' EXIT
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && curl -s -o /dev/null http://127.0.0.1:8766/_test.html && break; sleep 0.3; done
echo "== website"; node web/run.js > out-web.txt 2>&1; grep -v 'Failed to load resource' out-web.txt | grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED'; grep -q 'ALL PASSED' out-web.txt || fail=1
echo "== Claude page"; node claude/run.js > out-claude.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-claude.txt; grep -q 'ALL PASSED' out-claude.txt || fail=1
# registering a catch on a phone (incl. logging in halfway): on a fresh fake server, where these photos are new
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== phone: registering a catch"; node web/phone-scan.js > out-phone.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-phone.txt; grep -q 'ALL PASSED' out-phone.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== the game: the first page of the app"; node web/play.js > out-play.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-play.txt; grep -q 'ALL PASSED' out-play.txt || fail=1
# several people at once: the open chat, 1:1, 찌릿 라이브 on the real map, the operator's board tools, leaving — on a fresh fake server
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== live: chat, 찌릿 라이브, board, leaving"; node web/live.js > out-live.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-live.txt; grep -q 'ALL PASSED' out-live.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== points: prizes, the lure shop, the bank option"; node web/shop.js > out-shop.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-shop.txt; grep -q 'ALL PASSED' out-shop.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== the legendary raid and the year in review"; node web/raid.js > out-raid.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-raid.txt; grep -q 'ALL PASSED' out-raid.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== the week planner"; node web/planner.js > out-planner.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-planner.txt; grep -q 'ALL PASSED' out-planner.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== gyotaku and measuring in the photo"; node web/gyotaku.js > out-gyotaku.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-gyotaku.txt; grep -q 'ALL PASSED' out-gyotaku.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== my fishing journey on the map"; node web/journey.js > out-journey.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-journey.txt; grep -q 'ALL PASSED' out-journey.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== sea turf and the club war"; node web/turf.js > out-turf.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-turf.txt; grep -q 'ALL PASSED' out-turf.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== fishing trips with friends"; node web/trip.js > out-trip.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-trip.txt; grep -q 'ALL PASSED' out-trip.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== the wind and wave map, the tailwind cast"; node web/windmap.js > out-windmap.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-windmap.txt; grep -q 'ALL PASSED' out-windmap.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== 찌릿 듀얼"; node web/duel.js > out-duel.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-duel.txt; grep -q 'ALL PASSED' out-duel.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== 찌릿 난투전"; node web/brawl.js > out-brawl.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-brawl.txt; grep -q 'ALL PASSED' out-brawl.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== 찌릿 낚시 비서"; node web/advisor.js > out-advisor.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-advisor.txt; grep -q 'ALL PASSED' out-advisor.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== 찌릿 아쿠아리움"; node web/aquarium.js > out-aquarium.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-aquarium.txt; grep -q 'ALL PASSED' out-aquarium.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== 찌릿 물고기 퀴즈, the helper's weather"; node web/quiz.js > out-quiz.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-quiz.txt; grep -q 'ALL PASSED' out-quiz.txt || fail=1
kill $WS 2>/dev/null; sleep 0.3; node web/server.js > out-web-server.log 2>&1 & WS=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8768/index.html && break; sleep 0.3; done
echo "== 찌릿 매듭 교실"; node web/knot.js > out-knot.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-knot.txt; grep -q 'ALL PASSED' out-knot.txt || fail=1
echo "== the new 찌릿 on the real map (play/)"; node play/run.js > out-newplay.txt 2>&1; grep -E '✗|CRASH|PAGEERROR|ALL PASSED|FAILED' out-newplay.txt; grep -q 'ALL PASSED' out-newplay.txt || fail=1
mkdir -p out && mv -f out-newplay.txt out-play.txt out-knot.txt out-quiz.txt out-aquarium.txt out-advisor.txt out-brawl.txt out-duel.txt out-windmap.txt out-trip.txt out-web.txt out-claude.txt out-phone.txt out-live.txt out-shop.txt out-raid.txt out-planner.txt out-gyotaku.txt out-journey.txt out-turf.txt out/ 2>/dev/null
[ $fail = 0 ] && echo "ALL CHECKS PASSED" || echo "SOME CHECKS FAILED (details in tests/out/)"
exit $fail
