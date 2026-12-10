// Bundles src/ into a single app.html (+ updates version.json).  Usage: node build.js [--bump "note 1" "note 2"]
const fs = require('fs'), path = require('path');
const D = __dirname, src = p => path.join(D, 'src', p);
const js = fs.readdirSync(src('js')).filter(f => f.endsWith('.js')).sort().map(f => `/* ---- ${f} ---- */\n` + fs.readFileSync(src('js/' + f), 'utf8')).join('\n');
const vf = path.join(D, 'version.json');
let ver = fs.existsSync(vf) ? JSON.parse(fs.readFileSync(vf, 'utf8')) : { build: 1, version: '1.0', file: 'app.html', notes: [], minNative: 1, native: { build: 1, version: '1.0', url: 'https://github.com/clarkremo40-lgtm/kanji-dojo/raw/main/atelier/Atelier.apk', direct: 'https://raw.githubusercontent.com/clarkremo40-lgtm/kanji-dojo/main/atelier/Atelier.apk' } };
const bi = process.argv.indexOf('--bump');
if (bi > 0) { ver.build++; const [a, b] = ver.version.split('.').map(Number); ver.version = a + '.' + (b + 1); ver.notes = process.argv.slice(bi + 1); }
let code = js.replace(/const ATELIER_BUILD = \d+, ATELIER_VERSION = '[^']*';/, `const ATELIER_BUILD = ${ver.build}, ATELIER_VERSION = '${ver.version}';`);
const html = fs.readFileSync(src('index.html'), 'utf8')
  .replace('/*CSS*/', () => fs.readFileSync(src('styles.css'), 'utf8'))
  .replace('/*NOTES*/', () => 'window.RELEASE_NOTES=' + JSON.stringify(ver.notes) + ';')
  .replace('/*JS*/', () => code.replace(/<\/script/g, '<\\/script'));
fs.writeFileSync(path.join(D, 'app.html'), html);
ver.size = Buffer.byteLength(html); fs.writeFileSync(vf, JSON.stringify(ver, null, 1));
console.log('app.html', ver.size, 'bytes · build', ver.build, 'v' + ver.version);
