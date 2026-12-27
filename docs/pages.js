import {requestStore,safeUser} from './store.js';

export function browserStore(seed,storage){
  const key='camp-attendance:v1';
  const read=()=>JSON.parse(storage.getItem(key))||seed;
  const save=db=>storage.setItem(key,JSON.stringify(db));
  const session=m=>({token:m.id,user:safeUser(m)});
  let pending;
  return {
    switchMode(admin){
      const member=read().members.find(m=>m.active && m.admin===admin);
      if(!member)throw Error('No active account for this mode.');
      return session(member);
    },
    request(path,method,input,token){
      const db=read();
      const active=db.members.filter(m=>m.active);
      if(path==='auth/logout'){pending=null;return {};}
      if(path==='auth/request'){
        const email=input.email.trim().toLowerCase();
        if(!active.some(m=>m.email===email))throw Error('Choose an active demo account.');
        const demoCode=String(Math.floor(100000+Math.random()*900000));
        pending={email,demoCode};
        return {demoCode};
      }
      if(path==='auth/verify'){
        const m=active.find(m=>m.email===input.email);
        if(!m||pending?.email!==input.email||pending.demoCode!==input.code)throw Error('Invalid demo code.');
        pending=null;
        return session(m);
      }
      const member=active.find(m=>m.id===token);
      if(!member)throw Error('This account is unavailable. Reload the calendar.');
      const {status,data}=requestStore({db,member,path:'/api/'+path,method,input,save,randomUUID:()=>crypto.randomUUID()});
      if(status>=400)throw Object.assign(Error(data.error),{code:data.code});
      return data;
    }
  };
}
