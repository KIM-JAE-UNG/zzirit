/* ===== 찌릿 — painted pictures for the game's sea: the boat 찌릿호, the glowing float, the bait, treasure, wrecks.
   All drawn here by code on one sheet (the atlas), so nothing has to be downloaded. DART.R tells where each one is. ===== */
const DART = (() => {
  const W = 2048, H = 1024, R = { boat: [0, 0, 1200, 600], man: [1216, 0, 400, 440], chest: [1632, 0, 256, 208], chestO: [1632, 224, 256, 240], shrimp: [1216, 460, 256, 128], bulb: [1488, 456, 112, 208], wreck: [0, 620, 1180, 400], anchor: [1900, 0, 140, 220], buoy: [1900, 240, 120, 220], sub: [1200, 700, 640, 300], bones: [1640, 480, 400, 200] };
  const uv = Object.fromEntries(Object.entries(R).map(([k, [x, y, w, h]]) => [k, [x / W, y / H, (x + w) / W, (y + h) / H]]));
  const lg = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach(([k, c]) => q.addColorStop(k, c)); return q; };
  const path = (g, P) => { g.beginPath(); P.forEach((p, i) => { if (!i) g.moveTo(p[0], p[1]); else if (p.length === 2) g.lineTo(p[0], p[1]); else if (p.length === 4) g.quadraticCurveTo(...p); else g.bezierCurveTo(...p); }); };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };

  function boat(g) { // 1200 × 600, the bow to the right, water line at y = 452
    const O = 'rgba(9,20,40,.85)';
    // the far rail
    g.strokeStyle = '#8fa1b8'; g.lineWidth = 5; g.beginPath(); g.moveTo(560, 292); g.quadraticCurveTo(860, 286, 1090, 238); g.stroke(); for (let i = 0; i < 6; i++) { const x = 600 + i * 92; g.beginPath(); g.moveTo(x, 290 - i * 7.5); g.lineTo(x - 4, 352 - i * 9); g.stroke(); }
    // the cabin
    path(g, [[196, 344], [212, 156], [226, 138, 254, 138], [472, 138], [500, 140, 510, 164], [560, 344]]); g.closePath(); g.fillStyle = lg(g, 0, 138, 0, 344, [0, '#ffffff'], [.6, '#e4ecf5'], [1, '#b9c8d9']); g.fill(); g.lineWidth = 5; g.strokeStyle = O; g.stroke();
    path(g, [[180, 142], [186, 118, 214, 116], [486, 116], [520, 118, 528, 142]]); g.closePath(); g.fillStyle = lg(g, 0, 114, 0, 146, [0, '#2b5fa6'], [1, '#12305f']); g.fill(); g.stroke();
    const glass = lg(g, 230, 170, 420, 280, [0, '#bfe6fb'], [.45, '#5aa7d8'], [.5, '#8fd0f0'], [1, '#1d4f86']); for (const P of [[[238, 172], [330, 172], [330, 262], [230, 262]], [[350, 172], [440, 172], [440, 262], [350, 262]], [[458, 172], [488, 172], [519, 262], [458, 262]]]) { path(g, P); g.closePath(); g.fillStyle = glass; g.fill(); g.lineWidth = 6; g.strokeStyle = '#16315a'; g.stroke(); }
    // mast, light, aerials
    g.strokeStyle = '#c9d3e0'; g.lineWidth = 8; g.beginPath(); g.moveTo(352, 116); g.lineTo(352, 26); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(318, 60); g.lineTo(390, 60); g.moveTo(262, 116); g.lineTo(240, 4); g.moveTo(446, 116); g.lineTo(462, 20); g.stroke(); g.fillStyle = '#eef6ff'; rr(g, 334, 8, 36, 24, 8); g.fill(); g.lineWidth = 4; g.strokeStyle = O; g.stroke(); g.fillStyle = '#e4ecf5'; rr(g, 380, 84, 74, 26, 13); g.fill(); g.stroke();
    // the hull
    path(g, [[40, 352], [560, 356], [880, 352, 1168, 262], [1120, 356, 1022, 452], [980, 514, 880, 516], [150, 516], [84, 512, 66, 452]]); g.closePath(); g.save(); g.fillStyle = lg(g, 0, 262, 0, 516, [0, '#ffffff'], [.42, '#eef3f9'], [.74, '#c4d1e0'], [1, '#8fa2ba']); g.fill(); g.clip();
    g.fillStyle = lg(g, 0, 452, 0, 516, [0, '#0d2547'], [1, '#06132b']); g.fillRect(0, 452, 1200, 80);
    path(g, [[30, 384], [560, 390], [890, 388, 1180, 286], [1180, 318], [900, 424, 560, 424], [30, 418]]); g.closePath(); g.fillStyle = lg(g, 0, 300, 0, 424, [0, '#1f56a4'], [1, '#0f2f63']); g.fill();
    // the line of the logo with its spark
    g.strokeStyle = '#dff1ff'; g.lineWidth = 5; g.lineJoin = 'round'; path(g, [[60, 402], [500, 406], [520, 378], [540, 430], [560, 398], [574, 408], [860, 402, 1100, 320]]); g.stroke(); g.fillStyle = 'rgba(255,255,255,.22)'; path(g, [[40, 356], [560, 360], [880, 356, 1168, 266], [1160, 280], [880, 372, 560, 372], [40, 368]]); g.closePath(); g.fill(); g.restore();
    path(g, [[40, 352], [560, 356], [880, 352, 1168, 262], [1120, 356, 1022, 452], [980, 514, 880, 516], [150, 516], [84, 512, 66, 452]]); g.closePath(); g.lineWidth = 6; g.strokeStyle = O; g.stroke();
    g.font = '700 44px "IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif'; g.fillStyle = '#0f2f63'; g.textAlign = 'center'; g.save(); g.transform(1, 0, -.16, 1, 0, 0); g.fillText('찌릿호', 428, 322); g.restore();
    // deck edge, near rail
    g.strokeStyle = '#0f2a52'; g.lineWidth = 9; g.beginPath(); g.moveTo(40, 352); g.lineTo(560, 356); g.quadraticCurveTo(880, 352, 1168, 262); g.stroke();
    // a life ring and a box for the catch
    g.lineWidth = 15; g.strokeStyle = '#f4f8fc'; g.beginPath(); g.arc(150, 304, 28, 0, 7); g.stroke(); g.strokeStyle = '#2b6fc0'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(150, 304, 28, i * Math.PI / 2 - .3, i * Math.PI / 2 + .3); g.stroke(); }
    rr(g, 610, 296, 128, 62, 9); g.fillStyle = lg(g, 0, 296, 0, 358, [0, '#7cc4ff'], [1, '#2a78c4']); g.fill(); g.lineWidth = 5; g.strokeStyle = O; g.stroke(); rr(g, 602, 284, 144, 20, 8); g.fillStyle = '#f2f8ff'; g.fill(); g.stroke();
  }
  function chest(g, open) { // 256 × 208 (closed) or 256 × 240 (open)
    const y = open ? 92 : 60, w = lg(g, 0, y, 0, y + 130, [0, '#5b7391'], [1, '#22344f']), band = lg(g, 0, y, 0, y + 130, [0, '#e8f3ff'], [.5, '#8fb2d3'], [1, '#54759a']);
    if (open) { path(g, [[34, 92], [30, 14], [120, -20, 226, 14], [222, 92]]); g.closePath(); g.fillStyle = '#182842'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#0a1626'; g.stroke(); const s = g.createRadialGradient(128, 92, 4, 128, 92, 110); s.addColorStop(0, 'rgba(255,255,255,1)'); s.addColorStop(.3, 'rgba(160,220,255,.85)'); s.addColorStop(1, 'rgba(120,200,255,0)'); g.fillStyle = s; g.fillRect(0, 0, 256, 130); for (let i = 0; i < 15; i++) { const x = 50 + (i * 47) % 156, yy = 78 + (i * 29) % 24; g.fillStyle = i % 3 ? '#cfe9ff' : '#ffe9a8'; g.beginPath(); g.arc(x, yy, 12, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = '#4c6d90'; g.stroke(); } }
    else { path(g, [[28, 84], [30, 20, 128, 16], [226, 20, 228, 84]]); g.closePath(); g.fillStyle = lg(g, 0, 16, 0, 84, [0, '#7f9abb'], [1, '#3a5273']); g.fill(); g.lineWidth = 6; g.strokeStyle = '#0a1626'; g.stroke(); }
    rr(g, 28, y + 20, 200, 116, 8); g.fillStyle = w; g.fill(); g.lineWidth = 6; g.strokeStyle = '#0a1626'; g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(8,18,34,.45)'; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(30, y + 20 + i * 29); g.lineTo(226, y + 20 + i * 29); g.stroke(); }
    for (const x of [50, 184]) { rr(g, x, open ? y + 18 : 26, 22, open ? 120 : 172 - 24, 4); g.fillStyle = band; g.fill(); g.lineWidth = 3; g.strokeStyle = '#1a2f49'; g.stroke(); } rr(g, 108, y + 22, 40, 44, 7); g.fillStyle = band; g.fill(); g.lineWidth = 4; g.strokeStyle = '#1a2f49'; g.stroke(); g.fillStyle = '#12233b'; g.beginPath(); g.arc(128, y + 40, 7, 0, 7); g.fill(); g.fillRect(125, y + 42, 6, 15);
  }
  function shrimp(g) { // 256 × 128: a krill on the hook
    g.lineCap = 'round'; const B = [[196, 40], [168, 26, 128, 34], [86, 44, 66, 84]]; g.strokeStyle = '#ffd7cf'; g.lineWidth = 34; path(g, B); g.stroke(); g.strokeStyle = lg(g, 60, 0, 200, 0, [0, '#ff8f8a'], [.5, '#ffb7ae'], [1, '#ff9d98']); g.lineWidth = 27; path(g, B); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 6; g.beginPath(); g.moveTo(186, 32); g.quadraticCurveTo(140, 20, 104, 42); g.stroke();
    g.strokeStyle = 'rgba(190,60,70,.55)'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { const t = i / 7, x = 176 - t * 104, y = 26 + t * t * 46; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 4, y + 16, x + 8, y + 27); g.stroke(); } g.strokeStyle = '#ff9d98'; g.lineWidth = 4; for (let i = 0; i < 6; i++) { const x = 172 - i * 17, y = 52 + i * i * 1.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y + 14, x - 4, y + 25); g.stroke(); }
    g.lineWidth = 3; g.strokeStyle = '#ffb7ae'; for (const [a, b] of [[250, 6], [252, 36], [240, 66]]) { g.beginPath(); g.moveTo(206, 40); g.quadraticCurveTo(230, (a + b) / 8, a, b); g.stroke(); } path(g, [[70, 84], [40, 94, 26, 120], [60, 116, 78, 96]]); g.closePath(); g.fillStyle = '#ff9d98'; g.fill(); g.fillStyle = '#10151f'; g.beginPath(); g.arc(202, 36, 8, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(204, 33, 2.6, 0, 7); g.fill();
    g.strokeStyle = '#dfe9f4'; g.lineWidth = 6; g.beginPath(); g.moveTo(126, 2); g.lineTo(126, 78); g.quadraticCurveTo(124, 112, 96, 108); g.quadraticCurveTo(82, 104, 84, 88); g.stroke();
  }
  function bulb(g) { // 112 × 208: the glowing float (케미): a glass capsule with a light in it
    const s = g.createRadialGradient(56, 104, 6, 56, 104, 56); s.addColorStop(0, 'rgba(255,255,255,.95)'); s.addColorStop(.35, 'rgba(150,222,255,.8)'); s.addColorStop(1, 'rgba(90,190,255,0)'); g.fillStyle = s; g.fillRect(0, 40, 112, 130);
    rr(g, 34, 46, 44, 116, 22); g.fillStyle = lg(g, 34, 0, 78, 0, [0, '#78cfff'], [.35, '#ffffff'], [.7, '#c5ecff'], [1, '#4aa8ec']); g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(10,40,80,.8)'; g.stroke(); g.fillStyle = 'rgba(255,255,255,.95)'; rr(g, 43, 58, 8, 80, 4); g.fill();
    for (const [y, h] of [[32, 22], [154, 22]]) { rr(g, 38, y, 36, h, 6); g.fillStyle = lg(g, 38, 0, 74, 0, [0, '#7f93ab'], [.4, '#f4f8fc'], [1, '#64788f']); g.fill(); g.lineWidth = 3.5; g.strokeStyle = 'rgba(10,24,46,.9)'; g.stroke(); } g.strokeStyle = '#dfe9f4'; g.lineWidth = 5; g.beginPath(); g.arc(56, 24, 8, 0, 7); g.stroke(); g.beginPath(); g.arc(56, 186, 8, 0, 7); g.stroke();
  }
  function wreck(g) { // 1180 × 400: an old ship lying on its ledge
    const c = lg(g, 0, 0, 0, 400, [0, '#6b7f8f'], [.5, '#3e5261'], [1, '#1c2a36']); g.save(); g.translate(590, 230); g.rotate(-.09); g.translate(-590, -230);
    g.strokeStyle = '#3d4f5d'; g.lineWidth = 14; g.beginPath(); g.moveTo(400, 170); g.lineTo(352, -30); g.moveTo(690, 170); g.lineTo(716, 24); g.stroke(); g.lineWidth = 3; g.strokeStyle = 'rgba(150,175,195,.5)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(354, -20); g.quadraticCurveTo(420 + i * 60, 90, 470 + i * 80, 168); g.stroke(); }
    path(g, [[500, 176], [508, 92], [640, 88], [652, 176]]); g.closePath(); g.fillStyle = c; g.fill(); path(g, [[560, 90], [566, 24], [620, 22], [626, 90]]); g.closePath(); g.fill(); g.fillStyle = '#0c151d'; for (let i = 0; i < 4; i++) g.fillRect(524 + i * 30, 114, 18, 22);
    path(g, [[60, 176], [300, 172], [860, 176], [980, 170, 1130, 118], [1090, 230, 1010, 330], [560, 350, 190, 330], [90, 290, 60, 176]]); g.closePath(); g.fillStyle = c; g.fill(); g.save(); g.clip(); const Rn = FD.seeded(77); for (let i = 0; i < 420; i++) { g.fillStyle = Rn() < .5 ? 'rgba(10,18,26,.28)' : 'rgba(170,195,190,.13)'; g.beginPath(); g.ellipse(Rn() * 1180, 120 + Rn() * 240, 4 + Rn() * 34, 3 + Rn() * 12, 0, 0, 7); g.fill(); } g.strokeStyle = 'rgba(8,14,20,.55)'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(50, 200 + i * 26); g.quadraticCurveTo(600, 215 + i * 27, 1100, 150 + i * 32); g.stroke(); } g.fillStyle = '#070d13'; path(g, [[430, 236], [500, 216], [566, 240], [588, 290], [520, 318], [452, 300]]); g.closePath(); g.fill(); path(g, [[760, 220], [820, 210], [842, 262], [790, 280]]); g.closePath(); g.fill(); for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(190 + i * 26 + (i > 6 ? 420 : 0), 214, 9, 0, 7); g.fill(); } g.restore();
    g.strokeStyle = 'rgba(190,215,220,.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(60, 176); g.lineTo(300, 172); g.lineTo(860, 176); g.quadraticCurveTo(980, 170, 1130, 118); g.stroke(); g.restore();
  }
  function sub(g) { // 640 × 300: a small research submarine with its lamp on (it waves back)
    const c = lg(g, 0, 60, 0, 240, [0, '#fdfefe'], [.5, '#b8d3ea'], [1, '#4c79a6']); g.lineWidth = 6; g.strokeStyle = '#0c1f3a'; rr(g, 250, 26, 130, 70, 22); g.fillStyle = c; g.fill(); g.stroke(); g.beginPath(); g.moveTo(330, 28); g.lineTo(330, 2); g.lineTo(356, 2); g.stroke(); g.beginPath(); g.ellipse(310, 150, 232, 88, 0, 0, 7); g.fill(); g.stroke(); path(g, [[92, 150], [20, 90], [20, 212]]); g.closePath(); g.fill(); g.stroke();
    const w = g.createRadialGradient(446, 130, 6, 450, 150, 66); w.addColorStop(0, '#ffffff'); w.addColorStop(.4, '#a8ecff'); w.addColorStop(1, '#1b6aa8'); g.fillStyle = w; g.beginPath(); g.arc(450, 150, 58, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = '#16315a'; g.stroke(); g.fillStyle = '#16315a'; g.beginPath(); g.arc(446, 158, 20, 0, 7); g.fill(); g.beginPath(); g.ellipse(446, 196, 32, 24, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#1f56a4'; g.fillRect(110, 160, 230, 16); g.fillStyle = '#7fd2ff'; for (const x of [170, 236, 302]) { g.beginPath(); g.arc(x, 128, 17, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#16315a'; g.stroke(); } g.lineWidth = 9; g.strokeStyle = '#6f88a3'; g.beginPath(); g.moveTo(470, 228); g.lineTo(540, 262); g.lineTo(586, 244); g.stroke();
  }
  function bones(g) { // 400 × 200: a whale's bones on the deep floor
    g.strokeStyle = '#c9d6df'; g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(20, 150); g.quadraticCurveTo(200, 96, 340, 128); g.stroke(); for (let i = 0; i < 12; i++) { const x = 84 + i * 20, h = 62 * Math.sin((i + 2) / 14 * Math.PI); g.lineWidth = 7 - i * .2; g.beginPath(); g.moveTo(x, 126 - Math.sin(i / 11 * 3.1) * 14); g.quadraticCurveTo(x + 30, 96 - h, x + 14, 178); g.stroke(); } path(g, [[318, 122], [350, 84, 398, 128], [380, 158, 330, 152]]); g.closePath(); g.fillStyle = '#d6e2ea'; g.fill(); g.fillStyle = '#1b2a36'; g.beginPath(); g.arc(352, 124, 8, 0, 7); g.fill();
  }
  function buoy(g) { g.lineWidth = 5; g.strokeStyle = '#0c1f3a'; path(g, [[24, 150], [44, 70], [76, 70], [96, 150]]); g.closePath(); g.fillStyle = lg(g, 24, 0, 96, 0, [0, '#2a78c4'], [.4, '#9ad6ff'], [1, '#174f8f']); g.fill(); g.stroke(); g.fillStyle = '#f2f8ff'; g.fillRect(36, 100, 48, 18); g.beginPath(); g.moveTo(60, 70); g.lineTo(60, 26); g.stroke(); g.fillStyle = '#e8fbff'; g.beginPath(); g.arc(60, 20, 13, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(60, 156, 52, 22, 0, 0, 7); g.fillStyle = '#e4ecf5'; g.fill(); g.stroke(); }
  function anchor(g) { g.strokeStyle = '#8fa1b3'; g.lineCap = 'round'; g.lineWidth = 15; g.beginPath(); g.moveTo(70, 50); g.lineTo(70, 200); g.moveTo(36, 74); g.lineTo(104, 74); g.moveTo(14, 138); g.quadraticCurveTo(24, 202, 70, 202); g.quadraticCurveTo(116, 202, 126, 138); g.stroke(); g.lineWidth = 9; g.beginPath(); g.arc(70, 28, 17, 0, 7); g.stroke(); }

  let cv = null;
  function sheet(man) { // the whole sheet; man: an image of the angler (body 120 × 132), or nothing
    if (!cv) { cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); const P = { boat, chest: g => chest(g, false), chestO: g => chest(g, true), shrimp, bulb, wreck, sub, bones, buoy, anchor }; for (const k in P) { const [x, y, w, h] = R[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); P[k](g); g.restore(); } }
    if (man) { const g = cv.getContext('2d'), [x, y, w, h] = R.man; g.clearRect(x, y, w, h); g.drawImage(man, x, y, 400, 440); }
    return cv;
  }
  return { sheet, uv, R, W, H };
})();
