import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFile(resolve(root,p),'utf8');
const write = (p,data) => writeFile(resolve(root,p),data);
const inline = (s,key,value) => s.replace('{{' + key + '}}', () => value);
const fonts = [];
const licenses = [];
for (const [name, file, weights] of [['DM Sans','dm-sans','100 1000'],['Space Grotesk','space-grotesk','300 700']]) {
  const data = (await readFile(resolve(root,'web/fonts/' + file + '.woff2'))).toString('base64');
  fonts.push(`@font-face{font-family:"${name}";font-style:normal;font-weight:${weights};font-display:swap;src:url(data:font/woff2;base64,${data}) format("woff2")}`);
  licenses.push(await read('web/fonts/' + file + '-OFL.txt'));
}
const core = (await read('src/engine.mjs')).replace('export function createCrashText','function createCrashText');
const blocks = await Promise.all(['icons','samples','i18n','preview','app','batch','shared','card','events'].map(n=>read('web/'+n+'.js')));
const js = ["(() => {", "'use strict';",core,'const fontCSS = ' + JSON.stringify(fonts.join('')) + ';', ...blocks,'})();']
  .join('\n').replace(/<\/script/gi,'<\\/script').replace(/\r\n/g,'\n');
const logo = await read('web/logo.svg');
const content = {
  icon:Buffer.from(logo).toString('base64'), logo,
  css:inline(await read('web/app.css'),'fonts',fonts.join('\n')),
  hash:createHash('sha256').update(js).digest('base64'),
  script:js,
};
let html = await read('web/index.html');
for (const [key,value] of Object.entries(content)) html = inline(html,key,value);
html = html.replace(/<\/body>\s*<\/html>\s*$/, () => '<!--\n'+licenses.join('\n').replaceAll('--','—')+'\n-->\n</body></html>\n');
await mkdir(resolve(root,'docs'), {recursive:true});
await write('docs/index.html',html);
console.log('Offline playground · '+Buffer.byteLength(html)+' bytes');


const ext = 'build/extension/';
await mkdir(resolve(root,ext), { recursive:true });
for (const file of ['manifest.json','worker.js','icon16.png','icon32.png','icon48.png','icon128.png']) {
  await copyFile(resolve(root,'extension',file),resolve(root,ext,file));
}
const extJS = [
  "(() => {", "'use strict';", core,
  'const panelCSS = ' + JSON.stringify(await read('extension/panel.css')) + ';',
  'const logoURI = "data:image/png;base64,' + (await readFile(resolve(root,'extension/icon48.png'))).toString('base64') + '";',
  await read('extension/panel.js'), '})();',
].join('\n');
await write(ext+'panel.js',extJS);
console.log('Unpacked extension · build/extension');
