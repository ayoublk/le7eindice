import {readFile} from 'node:fs/promises';
export async function configuredSource() {
  let apiKey=process.env.FIREBASE_WEB_API_KEY;
  if(!apiKey) {
    try {apiKey=JSON.parse(await readFile('.local-config.json','utf8')).apiKey;}
    catch(error) {if(error.code!=='ENOENT')throw error;}
  }
  if(!apiKey || !/^AIza[\w-]{30,}$/.test(apiKey)) throw new Error('Configuration requise : FIREBASE_WEB_API_KEY ou .local-config.json.');
  return (await readFile('public/config.js','utf8')).replace("'__FIREBASE_WEB_API_KEY__'",JSON.stringify(apiKey));
}
