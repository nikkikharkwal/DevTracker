import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
await mkdir('dist/server', {recursive:true});
await mkdir('dist/.openai', {recursive:true});
const assets = Object.fromEntries(await Promise.all(
  [['/', 'index.html'], ['/style.css', 'style.css'], ['/app.js', 'app.js']].map(async ([route,file]) =>
    [route, await readFile('src/'+file, 'utf8')])
));
await writeFile('dist/server/index.js', 'const assets = '+JSON.stringify(assets)+';\n'+await readFile('src/worker.mjs','utf8'));
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
