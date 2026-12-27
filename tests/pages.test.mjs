import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {browserStore} from '../public/pages.js';
globalThis.crypto ??= webcrypto;
test('Pages shares saved changes between roles and reloads',()=>{
  const seed=JSON.parse(readFileSync('data/seed.json'));
  const map=new Map();
  const load=()=>browserStore(seed,{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)});
  const store=load(),admin=store.switchMode(true).token,user=store.switchMode(false).token;
  const dates={start:'2099-10-01',end:'2099-10-05'};
  const event=store.request('admin/events','POST',{name:'Test',...dates},admin);
  assert.throws(()=>store.request('admin/members','GET',null,user));
  const input={eventId:event.id,arrival:dates.start,departure:dates.end,arrivalPeriod:'morning',departurePeriod:'evening'};
  const stay=store.request('attendance','POST',input,user);
  assert.throws(()=>store.request('attendance','POST',input,user),{code:'additional_stay'});
  assert.equal(load().request('data','GET',null,admin).attendance.find(a=>a.id===stay.id).memberId,user);
});
