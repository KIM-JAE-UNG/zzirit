// The game's rules without any screen: src/fishdb.js, the list of deep creatures, src/deep.js and src/deepmeta.js in one box.
const fs = require('fs'), path = require('path'), vm = require('vm'); const R = path.join(__dirname, '..', '..', 'src') + path.sep, rd = f => fs.readFileSync(R + f, 'utf8');
const df = rd('deepfish.js'), ctx = vm.createContext({ console, Math, Date, Map, Set });
vm.runInContext([rd('fishdb.js'), df.slice(0, df.indexOf('(() => {')), rd('deep.js'), rd('deepmeta.js')].join('\n;\n') + '\n;Object.assign(globalThis, { SP, SPI, DSP, DSPI, DeepRun, DeepBoil, DPM, dpPool, dpM, dpU, dpRng, dpHash, dpEats, dpLen, dpValue, dpGrade, dpFight, dpMult, dpSize, dpStrong, dpHold, DP_LINE, DP_GEAR, DP_G0, DP_VAR, DP_W, DP_SHRIMP });', ctx);
module.exports = ctx;
