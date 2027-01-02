/* ===== 찌릿 마을 — the villagers. They belong to the village and go by its clock, so everyone sees them in the same place. ===== */
/* n: name · look · what they do: a place, or a way that goes round · say: which lines are theirs */
const FOLK = [
  { id: 'n1', n: ['어묵 사장님', 'Fishcake cook', 'おでん屋さん', '鱼糕店主'], look: { b: 1, s: 1, h: 10, hc: 1, t: 1, tc: 2, l: 0, lc: 0, o: 0, oc: 1, e: 0 }, at: [-29.5, 29.15, Math.PI], st: 'cook', say: 'eomuk' },
  { id: 'n2', n: ['떡볶이 사장님', 'Tteokbokki cook', 'トッポッキ屋さん', '炒年糕店主'], look: { b: 0, s: 2, h: 2, hc: 0, a: 2, ac: 5, t: 4, tc: 0, l: 0, lc: 2, o: 0, oc: 0, e: 0 }, at: [-17, 29.15, Math.PI], st: 'cook', say: 'tteok' },
  { id: 'n3', n: ['붕어빵 사장님', 'Fish-bread cook', 'たい焼き屋さん', '鲫鱼饼店主'], look: { b: 0, s: 1, h: 0, hc: 3, t: 2, tc: 5, l: 1, lc: 0, o: 0, oc: 1, e: 1 }, at: [16.5, 29.15, Math.PI], st: 'cook', say: 'bung' },
  { id: 'n4', n: ['군고구마 사장님', 'Sweet-potato cook', '焼き芋屋さん', '烤红薯店主'], look: { b: 1, s: 1, h: 5, hc: 2, a: 4, ac: 7, t: 1, tc: 12, l: 0, lc: 2, o: 1, oc: 12, e: 1 }, at: [29, 29.15, Math.PI], st: 'cook', say: 'goguma' },
  { id: 'n5', n: ['버스커 하늘', 'Busker Haneul', '路上ライブのハヌル', '街头歌手天空'], look: { b: 0, s: 0, h: 1, hc: 5, t: 2, tc: 0, l: 0, lc: 3, o: 1, oc: 0, e: 4 }, at: [-3.6, 20.4, Math.PI], st: 'strum', seat: .44, say: 'busk' },
  { id: 'n6', n: ['방파제 고수', 'Breakwater master', '防波堤の名人', '防波堤高手'], look: { b: 0, s: 2, h: 3, hc: 6, a: 3, ac: 2, t: 3, tc: 4, l: 1, lc: 2, o: 1, oc: 2, e: 0 }, fish: [51.6, -22.5, -1.62], say: 'grandpa', pull: 1 },
  { id: 'n7', n: ['부두의 미나', 'Mina at the pier', '桟橋のミナ', '码头的米娜'], look: { b: 1, s: 0, h: 4, hc: 5, t: 0, tc: 9, l: 2, lc: 0, o: 0, oc: 1, e: 2 }, fish: [-40.5, -30.4, Math.PI], say: 'mina', pull: 1 },
  { id: 'n8', n: ['캠핑족 도윤', 'Camper Doyun', 'キャンパーのドユン', '露营的道允'], look: { b: 0, s: 1, h: 0, hc: 1, t: 2, tc: 8, l: 1, lc: 12, o: 1, oc: 12, e: 0 }, seatN: 15, say: 'camp', pull: 1 },
  { id: 'n9', n: ['캠핑족 서아', 'Camper Seoa', 'キャンパーのソア', '露营的瑞雅'], look: { b: 1, s: 0, h: 8, hc: 3, t: 1, tc: 7, l: 1, lc: 0, o: 0, oc: 1, e: 1 }, seatN: 16, say: 'camp2', pull: 1 },
  { id: 'n10', n: ['퇴근한 준호', 'Junho after work', '仕事帰りのジュノ', '下班的俊浩'], look: { b: 0, s: 1, h: 2, hc: 0, t: 5, tc: 0, l: 3, lc: 0, o: 2, oc: 0, e: 0 }, way: [[-58, 20.5], [34, 20.8], [34, 22.6], [-58, 22.8]], v: 1.35, say: 'walk', pull: 1 },
  { id: 'n11', n: ['달리는 지우', 'Running Jiwoo', 'ランニング中のジウ', '跑步的智友'], look: { b: 1, s: 1, h: 8, hc: 0, a: 5, ac: 1, t: 0, tc: 11, l: 2, lc: 0, o: 0, oc: 11, e: 0 }, way: [[40, 18.9], [-66, 18.7], [-66, 23.6], [40, 23.4]], v: 4.2, say: 'run' },
  { id: 'n12', n: ['관객 하린', 'Listener Harin', '観客のハリン', '听众夏琳'], look: { b: 1, s: 0, h: 6, hc: 7, t: 2, tc: 10, l: 4, lc: 0, o: 1, oc: 0, e: 3 }, at: [-2.3, 18.2, -.45], st: 'clap', say: 'fan', pull: 1 },
  { id: 'n13', n: ['등대지기', 'Lighthouse keeper', '灯台守', '灯塔守护人'], look: { b: 0, s: 1, h: 1, hc: 1, a: 1, ac: 1, t: 3, tc: 2, l: 1, lc: 0, o: 1, oc: 0, e: 2 }, at: [55.2, -48.6, 2.4], st: 'look', say: 'keeper', pull: 1 }
];
/* where somebody on a round way is at a moment */
function onWay(w, v, T) { const L = []; let s = 0; for (let i = 0; i < w.length; i++) { const a = w[i], b = w[(i + 1) % w.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); L.push([a, b, d]); s += d; } let q = (T * v) % s; for (const [a, b, d] of L) { if (q <= d) { const t = q / d; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; } q -= d; } return [w[0][0], w[0][1], 0]; }
