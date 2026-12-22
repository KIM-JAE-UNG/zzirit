// The game's rules without any screen: everything that decides who wins and how a fish grows, run in plain node.
const fs = require('fs'), path = require('path'), vm = require('vm'); const SRC = path.join(__dirname, '..', '..', 'src'), rd = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const ctx = vm.createContext({ console, Math, Date, Map, Set, JSON, Object, Number, Array, String, isFinite, parseInt, parseFloat });
// deepfish.js: only its list of legendary fish (the drawing part needs a screen); RushView is only extended by the rival, never drawn here
const df = rd('deepfish.js');
vm.runInContext('class RushView {}\n' + [rd('fishdb.js'), df.slice(0, df.indexOf('(() => {')), ...['rush.js', 'rushkits.js', 'rushboss.js', 'zzdata.js', 'zzgrow.js', 'rival.js', 'rnet.js', 'merge.js'].map(rd)].join('\n;\n') + '\n;Object.assign(globalThis, { SP, SPI, Rush, RushBot, RU, RU_FOE, ZD, ZG, RNet, MG, Merge, MergeBot });', ctx);
// the same dice every time
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
module.exports = Object.assign({ rng, rd, SRC }, { get SP() { return ctx.SP; }, get SPI() { return ctx.SPI; }, get Rush() { return ctx.Rush; }, get RushBot() { return ctx.RushBot; }, get RU() { return ctx.RU; }, get RU_FOE() { return ctx.RU_FOE; }, get ZD() { return ctx.ZD; }, get ZG() { return ctx.ZG; }, get RNet() { return ctx.RNet; }, get MG() { return ctx.MG; }, get Merge() { return ctx.Merge; }, get MergeBot() { return ctx.MergeBot; } });
