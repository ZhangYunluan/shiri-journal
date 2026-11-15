/** Only public settings can pass validation and enter browser/APK sources. */
import {readFile,writeFile} from 'node:fs/promises';
import {validateCloudConfig} from '../src/cloudbase-auth.mjs';
import {MEDIA_API} from '../src/cloudbase-social-config.mjs';
import {ASSISTANT_CONFIG} from '../src/life-assistant.mjs';
const root=new URL('../',import.meta.url),file=new URL('cloudbase/.env',root);
let env={};
try {for(const line of (await readFile(file,'utf8')).split(/\r?\n/)){
  const match=line.match(/^([A-Z_]+)=(.*)$/);if(match)env[match[1]]=match[2].trim();
}}catch(error){if(error.code!=='ENOENT')throw error;}
const get=key=>process.env[key]||env[key]||'';
const config={envId:get('SHIRI_CLOUDBASE_ENV_ID'),region:'ap-shanghai',publishableKey:get('SHIRI_CLOUDBASE_PUBLISHABLE_KEY'),testUrl:get('SHIRI_CLOUDBASE_TEST_URL'),friendsEnabled:true};
const origin=validateCloudConfig(config);
if(config.testUrl){const url=new URL(config.testUrl);if(url.protocol!=='https:'||url.username||url.password)throw Error('Test URL must be public HTTPS');}
// JSON is written to a file, never interpreted as shell command text.
await writeFile(new URL('src/cloudbase-config.mjs',root),'/** Public CloudBase settings; never include administrator credentials. */\nexport const CLOUDBASE = Object.freeze('+JSON.stringify(config,null,2)+');\n');
const htmlURL=new URL('index.html',root);let html=await readFile(htmlURL,'utf8');
// The hosted web build also needs the HTTP access service origin for media,
// telemetry and AI; auth alone is not enough for a working connect-src.
const origins=[origin];
for(const raw of [config.testUrl,MEDIA_API,ASSISTANT_CONFIG.endpoint]){
  if(!raw)continue;
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.username||u.password)throw Error('Public endpoint must be credential-free HTTPS');
  origins.push(u.origin);
}
html=html.replace(/connect-src ([^;]+);/,`connect-src 'self' blob: ${[...new Set(origins)].join(' ')};`);
await writeFile(htmlURL,html);
console.log('Validated public configuration and updated CSP. Key value is not logged.');
