import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
await mkdir('docs',{recursive:true});
for(const file of ['app.js','styles.css','favicon.svg','forest.webp','store.js','pages.js'])
  await copyFile('public/'+file,'docs/'+file);
await copyFile('data/seed.json','docs/seed.json');
const html=await readFile('public/index.html','utf8');
await writeFile('docs/index.html',html.replace('<html ','<html data-pages ').replaceAll('="/','="./'));
await writeFile('docs/.nojekyll','');
