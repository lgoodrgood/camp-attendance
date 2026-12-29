const palette = ['#547b57','#4178a8','#aa783b','#8070a7','#b46260','#237d79','#93604e','#637087'];
const clone = value => JSON.parse(JSON.stringify(value));
const publicMember = m => ({id:m.id,name:m.name,color:m.color,admin:m.admin,active:m.active});
export const safeUser = m => ({...publicMember(m),email:m.email});
export function fail(status, message) { throw Object.assign(new Error(message), {status}); }
function required(value, name, max=100) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(400, `${name} is required (maximum ${max} characters).`);
  return value.trim();
}
export function email(value) {
  const result = required(value, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) fail(400, 'Enter a valid email address.');
  return result;
}
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(400, 'Choose a valid date.');
  const ms = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== value) fail(400,'Choose a valid date.');
  return value;
}
const campDateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'});
function eventActive(event,now=new Date()){
  return !!event && event.end>=campDateFormat.format(now);
}
function eventForClient(event){
  return {...event,active:eventActive(event)};
}

// Shared rules for the Node server and the browser-only GitHub Pages demo.
export function requestStore({db,member,path,method,input,save,randomUUID,onDelete=()=>{}}){
  const result=(status,data)=>({status,data});
  function validatedAttendance(b, memberId, existing) {
    const event = db.events.find(e => e.id === b.eventId);
    if (!event || (!eventActive(event) && (!existing || existing.eventId !== event.id))) fail(400,'Choose an active event.');
    const arrival = date(b.arrival), departure = date(b.departure);
    if (!['morning','evening'].includes(b.arrivalPeriod) || !['morning','evening'].includes(b.departurePeriod)) fail(400,'Choose arrival and departure periods.');
    if (arrival > departure || (arrival === departure && !(b.arrivalPeriod === 'morning' && b.departurePeriod === 'evening'))) fail(400,'Departure must be after arrival.');
    if (arrival < event.start || departure > event.end) fail(400, 'Stay must fall within the event dates.');
    if (typeof (b.notes ?? '') !== 'string' || (b.notes || '').length > 1000) fail(400,'Notes may be up to 1,000 characters.');
    return {id: existing?.id || randomUUID(),eventId:event.id, memberId,arrival,arrivalPeriod:b.arrivalPeriod,departure,departurePeriod:b.departurePeriod,notes:(b.notes || '').trim()};
  }
  function validatedEvent(b, existing) {
    const start = date(b.start), end = date(b.end);
    if (end < start) fail(400,'End date must be on or after start date.');
    if (existing && db.attendance.some(a => a.eventId === existing.id && (a.arrival < start || a.departure > end))) fail(400,'New dates would exclude an existing stay. Edit those stays first.');
    return {id:existing?.id || randomUUID(), name:required(b.name,'Event name'),start,end};
  }
  if (path==='/api/data' && method==='GET') return result(200,{user:safeUser(member),members:db.members.map(publicMember).concat((db.formerMembers||[]).map(m=>({...m,former:true}))),events:db.events.map(eventForClient),attendance:db.attendance});
  if (path==='/api/attendance' && method==='POST') {
    const b=input, memberId=b.memberId??member.id;
    if(memberId!==member.id){
      if(!member.admin)fail(403,'Only administrators can submit for another member.');
      if(!db.members.some(m=>m.id===memberId))fail(400,'Choose a registered member.');
    }
    const record=validatedAttendance(b,memberId);
    if(b.confirmAdditional!==true && db.attendance.some(a=>a.memberId===memberId && a.eventId===record.eventId)){
      return result(409,{code:'additional_stay',error:'Confirm the additional stay.'});
    }
    const next=clone(db);
    next.attendance.push(record);
    save(next);
    return result(201,record);
  }
  const stayRoute=path.match(/^\/api\/attendance\/([^/]+)$/);
  if(stayRoute && method==='PUT'){
    const b=input;
    const index=db.attendance.findIndex(a=>a.id===stayRoute[1] && a.memberId===member.id);
    if(index<0)fail(404,'Stay not found.');
    const existing=db.attendance[index];
    if(b.eventId!==existing.eventId)fail(400,'The event cannot be changed.');
    if(!eventActive(db.events.find(e=>e.id===existing.eventId)))fail(403,'This event has ended.');
    const record=validatedAttendance(b,member.id,existing);
    const next=clone(db);
    next.attendance[index]=record;
    save(next);
    return result(200,record);
  }
  if (!member.admin) fail(403,'Administrator access required.');
  function deleteStays(ids){
    if(!Array.isArray(ids)||!ids.length||ids.some(id=>typeof id!=='string'||!id))
      fail(400,'Select at least one stay.');
    const selected=new Set(ids);
    const attendance=db.attendance.filter(a=>!selected.has(a.id));
    if(db.attendance.length-attendance.length!==selected.size)
      fail(409,'The stay list changed. Refresh and select the stays again.');
    const next={...db,attendance};
    if(db.formerMembers){
      const remaining=new Set(attendance.map(a=>a.memberId));
      next.formerMembers=db.formerMembers.filter(m=>remaining.has(m.id));
    }
    save(next);
    return result(200,{ok:true,deleted:selected.size});
  }
  if(path==='/api/admin/attendance/bulk-delete' && method==='POST')return deleteStays(input?.ids);
  if (path==='/api/admin/members' && method==='GET') return result(200,{members:db.members.map(safeUser)});
  if (path==='/api/admin/events' && method==='POST') {
    const event=validatedEvent(input),next=clone(db);next.events.push(event);save(next);return result(201,eventForClient(event));
  }
  const route=path.match(/^\/api\/admin\/(events|attendance|members)\/([^/]+)$/);
  if (route) {
    const [,kind,id]=route, next=clone(db), i=next[kind].findIndex(item=>item.id===id);
    if (i===-1) fail(404,'Record not found.');
    if (kind==='attendance' && method==='DELETE')return deleteStays([id]);
    if (kind==='attendance' && method==='PUT') {const b=input;const existing=next.attendance[i];next.attendance[i]=validatedAttendance(b,existing.memberId,existing);save(next);return result(200,next.attendance[i]);}
    if (kind==='events' && method==='PUT') {next.events[i]=validatedEvent(input,next.events[i]);save(next);return result(200,eventForClient(next.events[i]));}
    if (kind==='events' && method==='DELETE') {
      if (next.attendance.some(a=>a.eventId===id)) fail(409,'This event has stays. Delete its stays first.');
      next.events.splice(i,1);save(next);return result(200,{ok:true});
    }
    if (kind==='members' && method==='DELETE') {
      if (id===member.id) fail(400,'You cannot delete your current account.');
      if (next.members[i].admin) fail(400,'You cannot delete an administrator.');
      const [removed]=next.members.splice(i,1);
      if(next.attendance.some(stay=>stay.memberId===id)){
        (next.formerMembers??=[]).push({id,name:removed.name,color:removed.color,active:false,admin:false});
      }
      save(next);
      onDelete(removed);
      return result(200,{ok:true});
    }
    if (kind==='members' && method==='PUT') {
      const b=input, old=next.members[i],address=email(b.email);
      if (next.members.some(m=>m.email===address&&m.id!==id)) fail(409,'That email already exists.');
      if (old.id===member.id && (b.active===false || b.admin===false)) fail(400,'You cannot disable or demote your current account.');
      next.members[i]={id,name:required(b.name,'Name'),email:address,color:/^#[0-9a-f]{6}$/i.test(b.color||'')?b.color:old.color,admin:b.admin===true,active:b.active!==false};
      save(next);return result(200,safeUser(next.members[i]));
    }
  }
  if (path==='/api/admin/members' && method==='POST') {
    const b=input,address=email(b.email),next=clone(db);
    if(next.members.some(m=>m.email===address))fail(409,'That email already exists.');
    const m={id:randomUUID(),name:required(b.name,'Name'),email:address,color:/^#[0-9a-f]{6}$/i.test(b.color||'')?b.color:palette[next.members.length%palette.length],admin:b.admin===true,active:b.active!==false};
    next.members.push(m);save(next);return result(201,safeUser(m));
  }
  fail(404,'Not found.');
}
