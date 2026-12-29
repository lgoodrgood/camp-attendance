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

test('bulk delete requires admin and removes exactly the selected stays in one write',()=>{
  const seed=JSON.parse(readFileSync('data/seed.json'));
  let saved=null,writes=0;
  const store=browserStore(seed,{getItem:()=>saved,setItem:(_,value)=>{writes++;saved=value;}});
  const admin=store.switchMode(true).token,user=store.switchMode(false).token;
  const remove=(ids,token=admin)=>store.request('admin/attendance/bulk-delete','POST',{ids},token);
  const ids=seed.attendance.slice(0,2).map(a=>a.id);
  assert.throws(()=>remove(ids,user),{status:403});
  assert.throws(()=>remove([]),{status:400});
  assert.throws(()=>remove([...ids,'missing']),{status:409});
  assert.equal(writes,0);
  assert.equal(remove(ids).deleted,2);
  assert.equal(writes,1);
  assert.deepEqual(store.request('data','GET',null,user).attendance,seed.attendance.slice(2));
});

test('admin can submit for another registered account and duplicates follow that account',()=>{
  const seed=JSON.parse(readFileSync('data/seed.json'));
  let saved=null;
  const store=browserStore(seed,{getItem:()=>saved,setItem:(_,value)=>saved=value});
  const admin=store.switchMode(true).token,user=store.switchMode(false).token;
  const event=store.request('admin/events','POST',{name:'Trip',start:'2099-11-01',end:'2099-11-03'},admin);
  const input={eventId:event.id,arrival:event.start,departure:event.end,arrivalPeriod:'morning',departurePeriod:'evening'};
  const add=(memberId,token=admin,confirmAdditional=false)=>store.request('attendance','POST',{...input,memberId,confirmAdditional},token);
  assert.throws(()=>add(admin,user),{status:403});
  assert.throws(()=>add('missing'),{status:400});
  assert.equal(add(undefined).memberId,admin);
  assert.equal(add(user).memberId,user);
  assert.throws(()=>add(user),{code:'additional_stay'});
  assert.equal(add(user,admin,true).memberId,user);
  const rows=store.request('data','GET',null,user).attendance.filter(a=>a.eventId===event.id);
  assert.deepEqual(rows.map(a=>a.memberId),[admin,user,user]);
});
