/* ===== 찌릿 마을 — the villagers. They belong to the village and go by its clock, so everyone sees them in the same place. ===== */
/* n: name · look · what they do: a place, or a way that goes round · say: which lines are theirs */
const FOLK = [
  { id: 'n1', n: ['어묵 이모', 'Fishcake auntie', 'おでんのおばちゃん', '鱼糕阿姨'], look: { s: 1, h: 5, hc: 1, t: 0, tc: 2, l: 0, lc: 5, e: 2 }, at: [-29.5, 29.15, Math.PI], st: 'cook', say: 'eomuk' },
  { id: 'n2', n: ['떡볶이 사장님', 'Tteokbokki boss', 'トッポッキの店長', '炒年糕老板'], look: { s: 2, h: 0, hc: 0, t: 3, tc: 2, l: 0, lc: 5, a: 3, ac: 2, e: 0 }, at: [-17, 29.15, Math.PI], st: 'cook', say: 'tteok' },
  { id: 'n3', n: ['붕어빵 아저씨', 'Fish-bread uncle', 'たい焼きのおじさん', '鲫鱼饼大叔'], look: { s: 2, h: 7, hc: 9, t: 4, tc: 5, l: 0, lc: 9, a: 1, ac: 0, e: 2 }, at: [16.5, 29.15, Math.PI], st: 'cook', say: 'bung' },
  { id: 'n4', n: ['군고구마 할머니', 'Sweet-potato granny', '焼き芋のおばあちゃん', '烤红薯奶奶'], look: { s: 1, h: 4, hc: 9, t: 4, tc: 7, l: 3, lc: 6, e: 2 }, at: [29, 29.15, Math.PI], st: 'cook', say: 'goguma' },
  { id: 'n5', n: ['버스커 하늘', 'Busker Haneul', '路上ライブのハヌル', '街头歌手天空'], look: { s: 0, h: 1, hc: 7, t: 1, tc: 8, l: 0, lc: 5, e: 1 }, at: [-3.6, 20.4, Math.PI], st: 'strum', seat: .44, say: 'busk' },
  { id: 'n6', n: ['방파제 할아버지', 'Breakwater grandpa', '防波堤のおじいさん', '防波堤爷爷'], look: { s: 2, h: 0, hc: 9, t: 3, tc: 3, l: 2, lc: 9, a: 2, ac: 9, e: 2 }, fish: [51.6, -22.5, -1.62], say: 'grandpa', pull: 1 },
  { id: 'n7', n: ['부두 소녀 미나', 'Mina at the pier', '桟橋のミナ', '码头少女米娜'], look: { s: 0, h: 6, hc: 8, t: 2, tc: 8, l: 1, lc: 1, e: 4 }, fish: [-40.5, -30.4, Math.PI], say: 'mina', pull: 1 },
  { id: 'n8', n: ['캠핑족 도윤', 'Camper Doyun', 'キャンパーのドユン', '露营的道允'], look: { s: 1, h: 7, hc: 2, t: 1, tc: 3, l: 0, lc: 5, e: 0 }, seatN: 15, say: 'camp', pull: 1 },
  { id: 'n9', n: ['캠핑족 서아', 'Camper Seoa', 'キャンパーのソア', '露营的瑞雅'], look: { s: 0, h: 2, hc: 2, t: 4, tc: 4, l: 3, lc: 5, a: 3, ac: 6, e: 4 }, seatN: 16, say: 'camp2', pull: 1 },
  { id: 'n10', n: ['산책하는 준호', 'Strolling Junho', '散歩中のジュノ', '散步的俊浩'], look: { s: 1, h: 0, hc: 1, t: 0, tc: 1, l: 1, lc: 9, a: 1, ac: 5, e: 3 }, way: [[-58, 20.5], [34, 20.8], [34, 22.6], [-58, 22.8]], v: 1.25, say: 'walk', pull: 1 },
  { id: 'n11', n: ['달리는 지우', 'Running Jiwoo', 'ランニング中のジウ', '跑步的智友'], look: { s: 1, h: 3, hc: 0, t: 0, tc: 7, l: 1, lc: 5, e: 1 }, way: [[40, 18.9], [-66, 18.7], [-66, 23.6], [40, 23.4]], v: 3.6, say: 'run' },
  { id: 'n12', n: ['관객 하린', 'Listener Harin', '観客のハリン', '听众夏琳'], look: { s: 0, h: 1, hc: 3, t: 5, tc: 2, l: 3, lc: 5, e: 4 }, at: [-2.3, 18.2, -.45], st: 'clap', say: 'fan', pull: 1 },
  { id: 'n13', n: ['등대지기', 'Lighthouse keeper', '灯台守', '灯塔守护人'], look: { s: 2, h: 0, hc: 9, t: 3, tc: 5, l: 0, lc: 5, a: 5, e: 2 }, at: [55.2, -48.6, 2.4], st: 'look', say: 'keeper', pull: 1 }
];
/* where somebody on a round way is at a moment */
function onWay(w, v, T) { const L = []; let s = 0; for (let i = 0; i < w.length; i++) { const a = w[i], b = w[(i + 1) % w.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); L.push([a, b, d]); s += d; } let q = (T * v) % s; for (const [a, b, d] of L) { if (q <= d) { const t = q / d; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; } q -= d; } return [w[0][0], w[0][1], 0]; }
