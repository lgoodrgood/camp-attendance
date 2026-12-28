import {requestStore,email,fail,safeUser} from './public/store.js';
import http from 'node:http';
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { randomUUID, randomInt, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';

const root = dirname(fileURLToPath(import.meta.url));
const file = process.env.CAMP_DATA_FILE || join(root, 'data', 'store.json');
const seed = join(root, 'data', 'seed.json');
if (!existsSync(file)) writeFileSync(file, readFileSync(seed));
let db = JSON.parse(readFileSync(file, 'utf8'));
const sessions = new Map(), codes = new Map(), attempts = new Map();
const IDLE = 30 * 60_000, MAX_SESSION = 8 * 60 * 60_000, CODE_TTL = 10 * 60_000;
const hash = value => createHash('sha256').update(value).digest();
function save(next) {
  writeFileSync(file + '.tmp', JSON.stringify(next, null, 2) + '\n', { mode: 0o600 });
  renameSync(file + '.tmp', file); db = next;
}
function getSession(req) {
  const token = (req.headers.authorization || '').match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  const now = Date.now(), session = token && sessions.get(token);
  if (!session || now > session.last + IDLE || now > session.created + MAX_SESSION) {
    if (token) sessions.delete(token); fail(401,'Please sign in again.');
  }
  const member = db.members.find(m => m.id === session.memberId && m.active);
  if (!member) {sessions.delete(token);fail(401,'Your access is no longer active.');}
  session.last = now; return {member,token};
}
async function body(req) {
  let data='';
  for await (const chunk of req) {data+=chunk;if (data.length>30_000) fail(413,'Request too large.');}
  try {return JSON.parse(data || '{}');} catch {fail(400,'Invalid request.');}
}
function send(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(data));
}
const assets = {'/forest.webp':'forest.webp','/':'index.html','/index.html':'index.html','/app.js':'app.js','/styles.css':'styles.css','/favicon.svg':'favicon.svg'};
const types = {webp:'image/webp',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml'};
async function handle(req,res) {
  const path = new URL(req.url,'http://localhost').pathname, method=req.method;
  try {
    if (method==='GET' && assets[path]) {
      const filename=assets[path];res.writeHead(200,{'Content-Type':types[filename.split('.').at(-1)],'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff'});
      res.end(readFileSync(join(root,'public',filename)));return;
    }
    if (path==='/api/auth/request' && method==='POST') {
      const b=await body(req), address=email(b.email), now=Date.now();
      const history=(attempts.get(address)||[]).filter(t=>t>now-10*60_000);
      if (history.length>=8) fail(429,'Too many attempts. Try in ten minutes.');
      attempts.set(address,[...history,now]);
      const m=db.members.find(m=>m.email===address && m.active);
      if (!m) fail(403,'This email is not on the approved list.');
      const code=String(randomInt(100000,1000000));
      codes.set(address,{digest:hash(code),expiry:now+CODE_TTL,attempts:0});
      // Local demo only: return the code instead of sending an email.
      return send(res,200,{demoCode:code,expiresInMinutes:10});
    }
    if (path==='/api/auth/verify' && method==='POST') {
      const b=await body(req), address=email(b.email), m=db.members.find(m=>m.email===address&&m.active);
      const entry=codes.get(address);
      if (!m || !entry || entry.expiry<Date.now() || entry.attempts>=5) {codes.delete(address);fail(401,'Code expired. Request a new code.');}
      entry.attempts++;
      if (!timingSafeEqual(entry.digest,hash(String(b.code??'')))) fail(401,'Incorrect verification code.');
      codes.delete(address);
      const token=randomBytes(32).toString('hex'), now=Date.now();
      sessions.set(token,{memberId:m.id,created:now,last:now});return send(res,200,{token,user:safeUser(m)});
    }
    if (!path.startsWith('/api/')) fail(404,'Not found.');
    const input=method==='POST'||method==='PUT'?await body(req):{};
    const {member,token}=getSession(req);
    if (path==='/api/auth/logout' && method==='POST') {sessions.delete(token);return send(res,200,{ok:true});}
    const result=requestStore({db,member,path,method,input,save,randomUUID,onDelete(removed){
      codes.delete(removed.email);
      for(const [key,session] of sessions)if(session.memberId===removed.id)sessions.delete(key);
    }});
    return send(res,result.status,result.data);
  } catch(err) {if(!res.headersSent)send(res,err.status||500,{error:err.status?err.message:'Something went wrong.'});if(!err.status)console.error(err);}
}
const server=http.createServer(handle);
const port=Number(process.env.PORT||4173);
server.listen(port,'127.0.0.1',()=>{
  const url=`http://127.0.0.1:${server.address().port}`;
  console.log(`\nCamp Calendar is running at ${url}\nLocal demo only. Press Ctrl+C to stop.\n`);
  if(process.argv.includes('--open')){
    const command=process.platform==='darwin'?'open':process.platform==='win32'?'cmd':'xdg-open';
    const args=process.platform==='win32'?['/c','start','',url]:[url];
    const child=spawn(command,args,{detached:true,stdio:'ignore'});child.on('error',()=>{});child.unref();
  }
});
server.on('error',err=>{console.error(err.code==='EADDRINUSE'?'Port is already in use. Open http://127.0.0.1:'+port:err.message);process.exit(1);});
setInterval(()=>{const now=Date.now();for(const [key,s] of sessions)if(now>s.last+IDLE||now>s.created+MAX_SESSION)sessions.delete(key);for(const [key,c] of codes)if(c.expiry<now)codes.delete(key);for(const [key,a] of attempts)if(a.every(t=>t<now-10*60_000))attempts.delete(key);},60_000).unref();
