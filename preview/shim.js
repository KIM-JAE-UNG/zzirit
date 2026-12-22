/* the few helpers of the app that the game uses, for the page where the game stands alone */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const T = {}, S = { li: (() => { const l = (new URLSearchParams(location.search).get('lang') || navigator.language || 'ko').slice(0, 2); return Math.max(0, ['ko', 'en', 'ja', 'zh'].indexOf(l) < 0 ? 1 : ['ko', 'en', 'ja', 'zh'].indexOf(l)); })(), me: null, anglers: new Map() };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = {}; function lsGet(k, d) { try { const v = localStorage.getItem('zzgame.' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } } function lsSet(k, v) { mem[k] = v; try { localStorage.setItem('zzgame.' + k, JSON.stringify(v)); } catch (e) { /* kept in memory */ } }
function t(key, vars) { const e = T[key]; let s = e ? e[S.li] || e[1] || e[0] : key; if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? vars[k] : m); return s; }
const dict = e => e ? e[S.li] || e[1] || e[0] : '', spName = sp => sp ? sp.n[S.li] || sp.n[0] : '', fmtN = n => Number(n || 0).toLocaleString(['ko-KR', 'en-US', 'ja-JP', 'zh-CN'][S.li]);
