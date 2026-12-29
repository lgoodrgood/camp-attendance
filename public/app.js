const pages=document.documentElement.hasAttribute('data-pages')
  ? (await import('./pages.js')).browserStore(await (await fetch(new URL('./seed.json',import.meta.url))).json(),localStorage)
  : null;
const isDemo=!!pages || ['127.0.0.1','localhost'].includes(location.hostname);
const adminMode=()=>sessionStorage.getItem('camp-mode')!=='user';
const demoKey=(admin=adminMode())=>admin?'demoAdmin':'demoMember';
let preview=localStorage.getItem('camp-attendance:preview')==='on';
const eventKey=()=> 'camp-attendance:event:'+state.user.id;
function previewToggle(){
  return `<button class="mode-switch preview-switch" role="switch" aria-checked="${preview}" aria-label="Preview calendar changes" data-action="preview"><i></i>Preview</button>`;
}
function modeToggle(){
  if(!isDemo)return '';
  const admin=state.user.admin;
  return `<button class="mode-switch" role="switch" aria-checked="${admin}" aria-label="Admin mode" title="Switch to ${admin?'User':'Admin'} mode" data-action="toggle-mode"><i></i>${admin?'Admin':'User'}</button>`;
}
const $ = (s,root=document) => root.querySelector(s);
const app = $('#app'), modal = $('#modal'), toast = $('#toast');
const icons = {
  tree:'<path d="m12 2 7 9h-4l6 8H3l6-8H5l7-9Z"/><path d="M12 19v3"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  settings:'<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m9 3-1 3-3 1-2 3 2 2-1 3 3 2 1 4h4l2-3 3-1 3-3-2-2 1-3-3-2-1-4Z"/>',
  left:'<path d="m15 18-6-6 6-6"/>',right:'<path d="m9 18 6-6-6-6"/>',
  logout:'<path d="M10 17l5-5-5-5M15 12H3M13 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-4-4"/><circle cx="9" cy="8" r="4"/>',
  dayNight:'<circle cx="8" cy="8" r="3.5"/><path d="M8 1v1M8 14v1M1 8h1M14 8h1M3 3l.8.8M12.2 3.8 13 3M3 13l.8-.8M16.5 10a6 6 0 0 0 5.5 7.5A6 6 0 1 1 16.5 10Z"/>',
  moon:'<path d="M20.9 13.4A9 9 0 0 1 10.6 3.1a9 9 0 1 0 10.3 10.3Z"/>',
  layers:'<path d="m12 2 10 6-10 6L2 8l10-6ZM2 12l10 6 10-6M2 16l10 6 10-6"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  trash:'<path d="M3 6h18M8 6V3h8v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
  edit:'<path d="m15 5 4 4M4 20l4-1L21 6l-4-4L4 15l-1 6Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-5"/>'
};
const icon=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||''}</svg>`;
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const attr=esc;
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.toISOString().slice(0,10);
const dateObj=s=>new Date(s+'T00:00:00Z');
const ord=s=>dateObj(s).getTime()/86400000;
const dayIso=n=>iso(new Date(n*86400000));
const fallbackToday=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
const formatDate=(s,year=false)=>dateObj(s).toLocaleDateString('en-CA',{month:'short',day:'numeric',...(year?{year:'numeric'}:{}),timeZone:'UTC'});
const dateRange=(a,b)=>`${formatDate(a)} – ${formatDate(b,true)}`;
const period=p=>p==='morning'?'Morning':'Evening';
const initials=n=>n.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
const state={collapsed:true,token:null,user:null,data:null,page:'calendar',eventId:'all',year:2027,month:10,adminTab:'attendance',adminMembers:[],loginEmail:'',demoCode:'',loginStage:'email'};
const eventBy=id=>state.data?.events.find(e=>e.id===id);
const memberBy=id=>state.data?.members.find(m=>m.id===id)||{name:'Former member',color:'#788477'};
const color=m=>/^#[0-9a-f]{6}$/i.test(m.color||'')?m.color:'#788477';
let toastTimer;
function notify(message,type='success'){toast.className='toast '+type;toast.innerHTML=`${icon(type==='error'?'close':'check',19)}<span>${esc(message)}</span>`;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.className='';toast.innerHTML='';},3900);}
function showError(form,msg){const el=$('.form-error',form);if(el){el.textContent=msg;el.hidden=false;}else notify(msg,'error');}
async function api(path,method='GET',data,retry=true){
  if(pages)return pages.request(path,method,data,state.token);
  const res=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json',...(state.token?{Authorization:'Bearer '+state.token}:{})},...(data?{body:JSON.stringify(data)}:{})});
  const json=await res.json();
  if(res.status===401 && retry && !path.startsWith('auth/') && state.token && state.token===sessionStorage.getItem(demoKey())){
    try{state.token=(await demoSession()).token;}
    catch(error){resetLogin();throw error;}
    return api(path,method,data,false);
  }
  if(!res.ok){if(res.status===401&&state.token&&!path.startsWith('auth/')){resetLogin();notify('Your session has expired. Sign in again.','error');}throw Object.assign(Error(json.error||'Request failed.'),{code:json.code});}
  return json;
}
async function refresh(){state.data=await api('data');state.user=state.data.user;if(state.eventId!=='all'&&!eventBy(state.eventId))state.eventId='all';if(state.user.admin&&state.page==='admin'&&state.adminTab==='members')state.adminMembers=(await api('admin/members')).members;}
function resetLogin(){sessionStorage.removeItem(demoKey());state.token=null;state.user=null;state.data=null;state.loginStage='email';state.demoCode='';state.page='calendar';if(modal.open)modal.close();render();}
function brand(showSubtitle=true){return `<div class="brand"><div><strong>Camp Calendar</strong>${showSubtitle?'<span>Member attendance</span>':''}</div></div>`;}
function login(){
  const isCode=state.loginStage==='code';
  app.innerHTML=`<main class="login-layout"><section class="login-scene"><div class="scene-inner">${brand()}<div class="login-intro"><div class="eyebrow">MEMBERS' PORTAL</div><h1>See who's<br>at camp.</h1><p>Plan your stays, see who will be around, and keep everyone on the same page.</p><div class="scene-lines"><span></span><span></span><span></span></div></div><p class="scene-foot">Private access for approved members.</p></div></section><section class="login-content"><div class="login-card"><div class="login-icon">${icon(isCode?'shield':'mail',27)}</div><h2>${isCode?'Enter verification code':'Welcome back'}</h2><p class="muted">${isCode?`Enter the six-digit code for <strong>${esc(state.loginEmail)}</strong>.`:'Sign in with your approved email address.'}</p>
  <form id="${isCode?'verify-form':'email-form'}" class="form-stack"><div class="form-error" hidden></div>${isCode?`<label>Verification code<input name="code" placeholder="000000" maxlength="6" minlength="6" pattern="[0-9]{6}" inputmode="numeric" autocomplete="one-time-code" required autofocus></label><div class="demo-box"><span>Local testing code</span><strong>${esc(state.demoCode)}</strong><button type="button" class="text-button" data-action="fill-code">Use code</button></div><button class="button primary full" type="submit">Sign in ${icon('right',18)}</button><button class="text-button" type="button" data-action="change-email">Use a different email</button>`:`<label>Email address<input name="email" type="email" autocomplete="email" placeholder="you@example.com" value="${attr(state.loginEmail)}" required autofocus></label><button type="submit" class="button primary full">Send verification code ${icon('right',18)}</button>`}</form>
  ${!isCode?`<div class="demo-accounts"><div class="demo-label">TRY THE LOCAL DEMO</div><button data-action="demo-email" data-email="admin@example.com"><span class="demo-avatar">A</span><span><strong>Administrator</strong><small>admin@example.com</small></span>${icon('right',18)}</button><button data-action="demo-email" data-email="member@example.com"><span class="demo-avatar member">M</span><span><strong>Member</strong><small>member@example.com</small></span>${icon('right',18)}</button></div>`:''}
  <p class="login-note">${icon('shield',15)} No passwords or remembered sessions. Verification is simulated in this demo.</p></div></section></main>`;
}
function navItem(page,label,ico){return `<button aria-label="${label}" title="${label}" class="nav-item ${state.page===page?'selected':''}" data-action="navigate" data-page="${page}" ${state.page===page?'aria-current="page"':''}>${icon(ico)}<span>${label}</span></button>`;}
const weekObserver=new ResizeObserver(entries=>{
  for(const {target:week,contentRect} of entries){
    const desktop=matchMedia('(min-width:761px)').matches;
    const capacity=desktop?Math.floor((contentRect.height-24)/20):Infinity;
    let hidden=0;
    for(const bar of week.querySelectorAll('.stay-bar')){
      bar.hidden=Number(bar.dataset.lane)>=capacity;
      if(bar.hidden)hidden++;
    }
    const more=week.querySelector('.week-more');
    more.hidden=!hidden;
    more.textContent='+'+hidden+' more';
  }
});
function render(){
  hideHint();
  weekObserver.disconnect();
  if(!state.token||!state.data){login();return;}
  if(!state.user.admin&&state.page==='admin')state.page='calendar';

  app.innerHTML=`<div class="layout${preview?' preview':''}${state.collapsed?' collapsed':''}"><aside class="sidebar">
  <button class="sidebar-toggle" data-action="toggle-sidebar" aria-expanded="${!state.collapsed}" aria-label="Toggle sidebar" title="Toggle sidebar">${icon('left',22)}</button>${brand(false)}<nav aria-label="Main navigation">${navItem('calendar','Calendar','calendar')}${navItem('submit','Submit attendance','plus')}${state.user.admin?navItem('admin','Administration','settings'):navItem('stays','My Stays','dayNight')}</nav><div class="switches">${modeToggle()}${previewToggle()}</div><div class="sidebar-bottom"><div class="account" title="Signed in as ${attr(state.user.name)}"><span class="avatar" role="img" aria-label="Signed in as ${attr(state.user.name)}" style="--member:${color(state.user)}">${esc(initials(state.user.name))}</span></div><button class="icon-button signout" aria-label="Sign out" title="Sign out" data-action="logout">${icon('logout')}</button></div></aside><main class="main"><header class="mobile-header">${brand(!preview)}${previewToggle()}${modeToggle()}<button class="icon-button" data-action="logout" title="Sign out" aria-label="Sign out">${icon('logout')}</button></header><div class="content">${state.page==='calendar'?calendarPage():state.user.admin?adminPage():myStaysPage()}</div></main></div>`;
  if(preview)app.querySelectorAll('.stay-bar[title],.sidebar [title]').forEach(el=>{
    el.dataset.hint=el.title;
    if(el.matches('.stay-bar'))el.setAttribute('aria-label',el.title);
    el.removeAttribute('title');
  });
  app.querySelectorAll('.week').forEach(week=>weekObserver.observe(week));
}
const campDateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'});
function eventActive(event,now=new Date()){
  return !!event && event.end>=campDateFormat.format(now);
}
let lastCampDate=campDateFormat.format(new Date());
function checkEventDates(){
  const today=campDateFormat.format(new Date());
  if(today===lastCampDate)return;
  lastCampDate=today;
  if(!state.data)return;
  const picker=$('#modal[open] #attendance-form select[name="eventId"]');
  if(picker){
    const selected=eventActive(eventBy(picker.value))?picker.value:'';
    picker.innerHTML=selectEventOptions(selected,false,true);
    updateDateConstraints(picker.form);
  }else if($('#event-filter')||$('.admin-panel'))render();
}
setInterval(checkEventDates,30000);
document.addEventListener('visibilitychange',checkEventDates);
function selectEventOptions(selected,all=false,activeOnly=false){return (all?'<option value="all">All events</option>':'<option value="">Choose an event</option>')+state.data.events.filter(e=>!activeOnly||eventActive(e)||e.id===selected).map(e=>`<option value="${attr(e.id)}" ${e.id===selected?'selected':''}>${esc(e.name)}${eventActive(e)?'':' (inactive)'}</option>`).join('');}
function filtered(){return state.data.attendance.filter(a=>state.eventId==='all'||a.eventId===state.eventId);}
function monthBounds(){const start=Date.UTC(state.year,state.month,1)/86400000,end=Date.UTC(state.year,state.month+1,1)/86400000;return {start,end};}
const campToday=()=>campDateFormat.format(new Date());
const onDate=(rows,date)=>rows.filter(a=>a.arrival<=date && a.departure>=date);
const headcount=rows=>new Set(rows.map(a=>a.memberId)).size;
function previewOptions(){
  const options=events=>events.map(e=>`<option value="${attr(e.id)}" ${state.eventId===e.id?'selected':''}>${esc(e.name)}</option>`).join('');
  const previous=state.data.events.filter(e=>!eventActive(e)).sort((a,b)=>b.end.localeCompare(a.end));
  return '<option value="all">All events</option>'+options(state.data.events.filter(e=>eventActive(e)))+
    (previous.length?`<optgroup label="Previous Events">${options(previous)}</optgroup>`:'');
}
function shortName(name){
  const parts=name.trim().split(/\s+/);
  return parts.length>1?parts[0]+' '+parts.at(-1)[0]+'.':parts[0];
}
function showMonth(date){
  state.year=Number(date.slice(0,4));
  state.month=Number(date.slice(5,7))-1;
}
let phoneDate='';
function phoneMonth(records,start,end){
  const today=campToday();
  const days=Array.from({length:end-start},(_,i)=>dayIso(start+i));
  if(!days.includes(phoneDate))phoneDate=days.includes(today)?today:days.find(d=>onDate(records,d).length)||days[0];
  const cells=days.map((date,i)=>{
    const stays=onDate(records,date),count=headcount(stays);
    const mine=stays.some(a=>a.memberId===state.user.id);
    return `<button class="phone-day ${mine?'mine':''}" data-date="${date}" data-action="phone-day"
      aria-label="${formatDate(date,true)}, ${count} at camp" aria-pressed="${date===phoneDate}"
      ${today===date?'aria-current="date"':''} ${i?'':'style="grid-column:'+(new Date(start*86400000).getUTCDay()+1)+'"'}>
      ${i+1}<small>${count||''}</small></button>`;
  }).join('');
  const rank=a=>a.arrival===phoneDate&&a.departure===phoneDate?1:
    a.arrival===phoneDate?(a.arrivalPeriod==='morning'?0:2):a.departure===phoneDate?(a.departurePeriod==='morning'?0:2):1;
  const rows=onDate(records,phoneDate).sort((a,b)=>rank(a)-rank(b)).map(a=>{
    const changes=[];
    const time=p=>p==='morning'?'AM':'PM';
    if(a.arrival===phoneDate)changes.push('Arriving '+time(a.arrivalPeriod));
    if(a.departure===phoneDate)changes.push('Leaving '+time(a.departurePeriod));
    return `<button class="phone-stay ${a.memberId===state.user.id?'mine':''}" data-action="details" data-id="${attr(a.id)}">
      <strong>${esc(memberBy(a.memberId).name)}</strong><span>${changes.join(' · ')||'All day'}</span>${icon('right',16)}</button>`;
  }).join('');
  return `<div class="phone-month"><div class="phone-grid">${['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=>'<b>'+d+'</b>').join('')}${cells}</div>
    <small>Numbers below dates show people at camp.</small>
    <h3 aria-live="polite">${formatDate(phoneDate,true)}</h3>${rows||'<p>No stays scheduled.</p>'}</div>`;
}
let hint;
function hideHint(){hint?.remove();hint=null;}
function showHint(e){
  if(!preview || e.pointerType==='touch'|| !e.target.closest)return;
  const target=e.target.closest?.('[data-hint]');
  if(!target||target.contains(e.relatedTarget))return;
  hideHint();
  hint=document.createElement('div');
  hint.className='camp-hint';
  hint.setAttribute('aria-hidden','true');
  hint.textContent=target.dataset.hint;
  if(target.matches('.stay-bar')){
    const a=state.data.attendance.find(a=>a.id===target.dataset.id);
    hint.textContent=memberBy(a.memberId).name+' · '+eventBy(a.eventId).name;
    const dates=document.createElement('div');
    dates.textContent=formatDate(a.arrival,true)+' '+period(a.arrivalPeriod)+' → '+formatDate(a.departure,true)+' '+period(a.departurePeriod);
    hint.append(dates);
  }
  document.body.append(hint);
  const r=target.getBoundingClientRect(),side=target.closest('.sidebar');
  const x=side?r.right+10:r.left+(r.width-hint.offsetWidth)/2;
  const y=side?r.top+(r.height-hint.offsetHeight)/2:r.top-hint.offsetHeight-8;
  hint.style.left=Math.max(6,Math.min(innerWidth-hint.offsetWidth-6,x))+'px';
  hint.style.top=Math.max(6,Math.min(innerHeight-hint.offsetHeight-6,y<6?r.bottom+8:y))+'px';
}
for(const type of ['pointerover','focusin'])document.addEventListener(type,showHint);
for(const type of ['pointerout','focusout'])document.addEventListener(type,e=>{
  const target=e.target.closest?.('[data-hint]');
  if(target&&!target.contains(e.relatedTarget))hideHint();
});
document.addEventListener('scroll',hideHint,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideHint();});
function calendarPage(){
  const eventName=eventBy(state.eventId)?.name||'All events';
  const eventTitle=esc(eventName).replace(/ (\d{4})$/, ' <span>$1</span>');
 const records=filtered(),{start,end}=monthBounds();
  const months=Array.from({length:12},(_,i)=>new Date(2020,i,1).toLocaleString('en-CA',{month:'long'}));
  const years=new Set([new Date().getFullYear()]);
  for(let offset=-10;offset<=10;offset++)years.add(state.year+offset);
  for(const event of state.data.events){
    years.add(Number(event.start.slice(0,4)));
    years.add(Number(event.end.slice(0,4)));
  }
  const monthOptions=months.map((name,i)=>`<option value="${i}" ${i===state.month?'selected':''}>${name}</option>`).join('');
  const yearOptions=[...years].sort((a,b)=>a-b).map(y=>`<option value="${y}" ${y===state.year?'selected':''}>${y}</option>`).join('');
  return `<section class="panel calendar-panel">
  <div class="calendar-top">
    <div class="date-nav">
      <h2 aria-live="polite"><label class="date-choice">${months[state.month]}<select id="month-select" aria-label="Month">${monthOptions}</select></label> <span class="date-choice">${state.year}<select id="year-select" aria-label="Year">${yearOptions}</select></span></h2>
      <button class="icon-button" data-action="prev" aria-label="Previous month">${icon('left')}</button>
      <button class="icon-button" data-action="next" aria-label="Next month">${icon('right')}</button>
      ${preview?`<button class="button today-jump" data-action="today">Today</button>
        <button class="button camp-count" data-action="camp-today">${icon('users',16)} At camp today · ${headcount(onDate(state.data.attendance,campToday()))}</button>`:''}
    </div>
    <label class="event-filter"><span class="event-title"  aria-hidden="true">${eventTitle}</span>${preview?'<i class="event-arrow"></i>':''}<select id="event-filter" aria-label="Filter by event">${preview?previewOptions():selectEventOptions(state.eventId,true)}</select></label>
  </div>
  ${monthGrid(records,start,end)}${preview?phoneMonth(records,start,end):''}
  <div class="calendar-footer"><span class="legend-note"><span class="half-example"></span> Half-day bars show morning or evening stays.</span></div></section>`;
}
function monthGrid(records,start,end){
  const firstDay=new Date(start*86400000).getUTCDay(), gridStart=start-firstDay, numWeeks=Math.ceil((end-gridStart)/7);
  const today=ord(preview?campToday():fallbackToday());
  const rows=Array.from({length:numWeeks},(_,w)=>{
    const ws=gridStart+w*7,we=ws+7,segments=[];
    records.forEach(a=>{
      let aStart=ord(a.arrival)+(a.arrivalPeriod==='evening'?.5:0),aEnd=ord(a.departure)+(a.departurePeriod==='morning'?.5:1);
      if(aStart>=we||aEnd<=ws||aStart>=end||aEnd<=start)return;
      const left=Math.max(aStart,ws,start),right=Math.min(aEnd,we,end);
      if(left>=right)return;
      segments.push({a,left,right,aStart,aEnd});
    });
    segments.sort((a,b)=>a.left-b.left||b.right-a.right||a.a.id.localeCompare(b.a.id));
    const lanes=[];segments.forEach(s=>{let lane=lanes.findIndex(end=>end<=s.left);if(lane===-1)lane=lanes.length;lanes[lane]=s.right;s.lane=lane;});
    const dayCells=Array.from({length:7},(_,i)=>{const d=ws+i,inMonth=d>=start&&d<end;const date=dayIso(d);return `<button data-action="roster" data-date="${date}" aria-label="Attendance for ${formatDate(date,true)}" class="day ${inMonth?'':'outside'} ${d===today?'today-cell':''}"><span class="day-num">${new Date(d*86400000).getUTCDate()}</span></button>`;}).join('');
    const bars=segments.map(({a,left,right,lane,aStart,aEnd})=>{const m=memberBy(a.memberId),ev=eventBy(a.eventId),name=preview?shortName(m.name):m.name.split(' ')[0];return `<div class="stay-slot" style="left:${(left-ws)/7*100}%;width:${(right-left)/7*100}%;--lane:${lane}"><button class="stay-bar ${preview&&a.memberId===state.user.id?'mine':''} ${left>aStart?'continues-left':''} ${right<aEnd?'continues-right':''}" data-action="details" data-id="${attr(a.id)}" style="--member:${color(m)}" data-lane="${lane}" title="${attr(m.name+' · '+(ev?.name||'')+' · '+formatDate(a.arrival)+' '+period(a.arrivalPeriod)+' to '+formatDate(a.departure)+' '+period(a.departurePeriod))}"><span>${esc(name)}${state.eventId==='all'&&right-left>=2?' · '+esc(ev?.name||''):''}</span></button></div>`;}).join('');
    return `<div class="week" style="--preferred:${26+Math.min(8,lanes.length)*20}px;--week-height:${Math.max(101,40+lanes.length*26)}px"><div class="day-grid">${dayCells}</div>${bars}<button hidden class="week-more" data-action="week-more"></button></div>`;
  }).join('');
  return `<div class="calendar-scroll"><div class="calendar-grid"><div class="weekdays">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>`<div>${d}</div>`).join('')}</div>${rows}</div></div>`;
}
function periodControl(name,selected){return `<fieldset class="period-control"><legend class="sr-only">Time of day</legend>${['morning','evening'].map(p=>`<label><input type="radio" name="${name}" value="${p}" ${p===selected?'checked':''} required><span>${icon(p==='morning'?'sun':'moon',17)} ${period(p)}</span></label>`).join('')}</fieldset>`;}
function attendanceFields(a={}){
 const chosen=a.eventId|| (state.eventId!=='all'&&eventActive(eventBy(state.eventId))?state.eventId:'');
 const event=eventBy(chosen);
 return `<label>Event<select name="eventId" required ${a.id&&!state.user.admin?'disabled':''}>${selectEventOptions(chosen,false,true)}</select><span class="field-hint" id="event-range">${event?esc(dateRange(event.start,event.end)):'Select the event you will attend.'}</span></label><div class="date-fields"><div class="date-box"><label>Arrival date<input type="date" name="arrival" value="${attr(a.arrival||event?.start||'')}" ${event?`min="${event.start}" max="${event.end}"`:''} required></label>${periodControl('arrivalPeriod',a.arrivalPeriod||'morning')}</div><div class="date-box"><label>Departure date<input type="date" name="departure" value="${attr(a.departure||event?.end||'')}" ${event?`min="${event.start}" max="${event.end}"`:''} required></label>${periodControl('departurePeriod',a.departurePeriod||'evening')}</div></div><label>Notes (optional)<textarea name="notes" maxlength="1000" rows="4" placeholder="Anything other members should know…">${esc(a.notes||'')}</textarea></label><div class="form-error" hidden></div>`;
}
function stayRecipient(){
  if(!state.user.admin)return `<p class="muted">Submitting for <strong>${esc(state.user.name)}</strong></p>`;
  const others=state.data.members.filter(m=>!m.former && m.id!==state.user.id)
    .sort((a,b)=>a.name.localeCompare(b.name));
  return `<label>Submitting for<select name="memberId" required>
    ${[state.user,...others].map(m=>`<option value="${attr(m.id)}">${esc(m.name)}${m.active?'':' (disabled)'}</option>`).join('')}
  </select></label>`;
}
function openStayForm(){
  openModal(null,`<form id="attendance-form" aria-label="Submit attendance">
    <header class="attendance-head">
      <h2>Attendance</h2>
      <button type="button" class="button secondary" data-action="close-modal">Cancel</button>
      <button type="submit" class="stay-action" data-phase="idle">
        <span aria-live="polite">Submit</span>
        <i aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></i>
      </button>
    </header>
    <div class="form-stack">
      ${stayRecipient()}
      ${attendanceFields()}
    </div>
  </form>`);
}
function myStaysPage(){
  const stays=state.data.attendance
    .filter(stay=>stay.memberId===state.user.id)
    .sort((a,b)=>b.arrival.localeCompare(a.arrival));
  const rows=stays.map(stay=>`
    <button class="my-stay" data-action="details" data-id="${attr(stay.id)}">
      <strong>${esc(eventBy(stay.eventId)?.name||'Unknown event')}</strong>
      <span><small>Arrival</small>${esc(formatDate(stay.arrival,true))} · ${period(stay.arrivalPeriod)}</span>
      <span><small>Departure</small>${esc(formatDate(stay.departure,true))} · ${period(stay.departurePeriod)}</span>
      ${icon('right',18)}
    </button>`).join('');
  return `<div class="page-heading"><h1>My Stays</h1></div>
    <section class="panel">${rows||'<p class="empty">You haven’t submitted any stays yet.</p>'}</section>`;
}
function adminPage(){
 const tabs=[['attendance','Attendance'],['events','Events'],['members','Email whitelist']];
 return `<div class="page-heading"><div><h1>Administration</h1><p>Manage events, stays and approved members.</p></div><span class="status-badge admin-badge">${icon('shield',17)} Administrator</span></div><div class="tabs">${tabs.map(([id,label])=>`<button class="${state.adminTab===id?'active':''}" data-action="admin-tab" data-tab="${id}">${label}</button>`).join('')}</div><section class="panel admin-panel">${state.adminTab==='attendance'?adminAttendance():state.adminTab==='events'?adminEvents():adminMembers()}</section>`;
}
function adminAttendance(){
 const records=state.data.attendance.filter(a=>!state.adminFilter||state.adminFilter==='all'||a.eventId===state.adminFilter).sort((a,b)=>a.arrival.localeCompare(b.arrival));
 return `<div class="panel-head stays-head"><div><h2>Attendance records</h2><p>${records.length} ${records.length===1?'stay':'stays'}</p></div><button class="button destructive" id="bulk-delete" data-action="bulk-delete" hidden>${icon('trash',16)} <span>Delete selected</span></button><label class="event-filter"><span>Event</span><select id="admin-filter">${selectEventOptions(state.adminFilter||'all',true)}</select></label></div><div class="table-scroll"><table><thead><tr><th class="stay-select"><input id="all-stays" type="checkbox" aria-label="Select all filtered stays" title="Select all filtered stays" ${records.length?'':'disabled'}></th><th>Member / event</th><th>Arrival</th><th>Departure</th><th>Notes</th><th class="align-right">Actions</th></tr></thead><tbody>${records.map(a=>{const m=memberBy(a.memberId);return `<tr><td class="stay-select"><input type="checkbox" class="select-stay" value="${attr(a.id)}" aria-label="Select ${attr(m.name+' · '+eventBy(a.eventId)?.name+' · '+dateRange(a.arrival,a.departure))}"></td><td><div class="table-person"><span class="avatar small" style="--member:${color(m)}">${esc(initials(m.name))}</span><div><strong>${esc(m.name)}</strong><small>${esc(eventBy(a.eventId)?.name)}</small></div></div></td><td>${esc(formatDate(a.arrival,true))}<small>${period(a.arrivalPeriod)}</small></td><td>${esc(formatDate(a.departure,true))}<small>${period(a.departurePeriod)}</small></td><td class="notes-cell">${esc(a.notes||'—')}</td><td><div class="row-actions"><button class="icon-button" data-action="edit-attendance" data-id="${a.id}" aria-label="Edit attendance" title="Edit attendance">${icon('edit',17)}</button><button class="icon-button danger" data-action="delete-attendance" data-id="${a.id}" aria-label="Delete attendance" title="Delete attendance">${icon('trash',17)}</button></div></td></tr>`;}).join('')||'<tr><td colspan="6" class="empty-cell">No stays found.</td></tr>'}</tbody></table></div>`;
}
function updateStaySelection(el){
  const rows=[...app.querySelectorAll('.select-stay')];
  const all=$('#all-stays');
  if(el===all)for(const row of rows)row.checked=all.checked;
  const count=rows.filter(row=>row.checked).length;
  all.checked=count>0 && count===rows.length;
  all.indeterminate=count>0 && count<rows.length;
  const button=$('#bulk-delete');
  button.hidden=!count;
  $('span',button).textContent=`Delete selected (${count})`;
}
function confirmBulkDelete(){
  const ids=[...app.querySelectorAll('.select-stay:checked')].map(row=>row.value);
  if(!state.user.admin||!ids.length)return;
  const label=ids.length===1?'1 stay':ids.length+' stays';
  const records=state.data.attendance.filter(a=>ids.includes(a.id));
  openModal(`Delete ${label}?`,`<div class="dialog-body">
    <p>This cannot be undone.</p>
    <ul class="delete-preview">${records.map(a=>`<li><strong>${esc(memberBy(a.memberId).name)}</strong> · ${esc(eventBy(a.eventId)?.name)}<br>${esc(dateRange(a.arrival,a.departure))}</li>`).join('')}</ul>
    <div class="form-error" hidden></div></div>
    <div class="dialog-actions"><button class="button secondary" data-action="close-modal">Cancel</button>
    <button class="button destructive" id="delete-selected-stays">Delete ${label}</button></div>`);
  const confirm=$('#delete-selected-stays');
  confirm.onclick=async()=>{
    confirm.disabled=true;
    try{
      await api('admin/attendance/bulk-delete','POST',{ids});
    }catch(error){
      confirm.disabled=false;
      if(confirm.isConnected)showError(modal,error.message);
      return;
    }
    if(confirm.isConnected)modal.close();
    try{await refresh();render();notify(`${label} deleted.`);}
    catch{notify('Stays deleted. Reload to refresh the calendar.','error');}
  };
}
function adminEvents(){return `<div class="panel-head"><div><h2>Events</h2><p>Events become inactive after their end date.</p></div><button class="button primary" data-action="new-event">${icon('plus',17)} New event</button></div><div class="table-scroll"><table><thead><tr><th>Event</th><th>Dates</th><th>Stays</th><th>Status</th><th class="align-right">Actions</th></tr></thead><tbody>${state.data.events.map(e=>`<tr><td><strong>${esc(e.name)}</strong></td><td>${esc(dateRange(e.start,e.end))}</td><td>${state.data.attendance.filter(a=>a.eventId===e.id).length}</td><td><span class="status-badge ${eventActive(e)?'on':'off'}">${eventActive(e)?'Active':'Inactive'}</span></td><td><div class="row-actions"><button class="icon-button" data-action="edit-event" data-id="${e.id}" aria-label="Edit event" title="Edit event">${icon('edit',17)}</button><button class="icon-button danger" data-action="delete-event" data-id="${e.id}" aria-label="Delete event" title="Delete event">${icon('trash',17)}</button></div></td></tr>`).join('')||'<tr><td colspan="5" class="empty-cell">No events yet.</td></tr>'}</tbody></table></div>`;}
function adminMembers(){return `<div class="panel-head"><div><h2>Approved emails</h2><p>Only active members can sign in.</p></div><button class="button primary" data-action="new-member">${icon('plus',17)} Add member</button></div><div class="table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th><th class="align-right">Actions</th></tr></thead><tbody>${state.adminMembers.map(m=>`<tr><td><div class="table-person"><span class="avatar small" style="--member:${color(m)}">${esc(initials(m.name))}</span><strong>${esc(m.name)}</strong></div></td><td>${esc(m.email)}</td><td>${m.admin?'Administrator':'Member'}</td><td><span class="status-badge ${m.active?'on':'off'}">${m.active?'Approved':'Disabled'}</span></td><td><div class="row-actions"><button class="icon-button" data-action="edit-member" data-id="${m.id}" aria-label="Edit member" title="Edit member">${icon('edit',17)}</button>${m.admin||m.id===state.user.id?'':`<button class="icon-button danger" data-action="delete-member" data-id="${attr(m.id)}" aria-label="Delete ${attr(m.name)}" title="Delete member">${icon('trash',17)}</button>`}</div></td></tr>`).join('')}</tbody></table></div>`;}
function openModal(title,contents){
 modal.innerHTML=title ? `<div class="dialog-head"><h2>${esc(title)}</h2><button class="icon-button" data-action="close-modal" aria-label="Close dialog">${icon('close')}</button></div>${contents}` : contents;
 if(!modal.open)modal.showModal();
}
function dayRoster(date,records=filtered()){
  const people=new Map();
  const time=period=>period==='morning'?'AM':'PM';
  for(const stay of records){
    if(stay.arrival>date || stay.departure<date)continue;
    const person=people.get(stay.memberId) || {member:memberBy(stay.memberId),changes:new Set(),periods:new Set()};
    if(stay.arrival===date){
      person.periods.add(stay.arrivalPeriod);
      person.changes.add('Arriving '+time(stay.arrivalPeriod));
    }
    if(stay.departure===date){
      person.periods.add(stay.departurePeriod);
      person.changes.add('Leaving '+time(stay.departurePeriod));
    }
    people.set(stay.memberId,person);
  }
  function group({periods}){
    if(periods.size!==1)return 1;
    return periods.has('morning')?0:2;
  }
  const rows=[...people.values()]
    .sort((a,b)=>group(a)-group(b)||a.member.name.localeCompare(b.member.name))
    .map(({member,changes})=>`<li>
      <span class="avatar small" style="--member:${color(member)}">${esc(initials(member.name))}</span>
      <strong>${esc(member.name)}</strong>
      <span class="roster-changes">${[...changes].join('<br>')}</span>
    </li>`).join('');
  openModal(formatDate(date,true),rows?`<ul class="roster">${rows}</ul>`:
    '<div class="dialog-body">No one is scheduled for this day.</div>');
}

function canEditStay(a){
  return state.user.admin || (a.memberId===state.user.id && eventActive(eventBy(a.eventId)));
}
function detail(id){
 const a=state.data.attendance.find(a=>a.id===id);if(!a)return; const m=memberBy(a.memberId);
 openModal(null,`<header class="dialog-head"><h2 style="overflow-wrap:anywhere">${esc(m.name)}</h2></header><div class="dialog-body"><div class="detail-dates"><div><small>ARRIVAL</small><strong>${esc(formatDate(a.arrival,true))}</strong><span>${period(a.arrivalPeriod)}</span></div><div><small>DEPARTURE</small><strong>${esc(formatDate(a.departure,true))}</strong><span>${period(a.departurePeriod)}</span></div></div><div class="detail-notes"><h4>Notes</h4><p>${esc(a.notes||'No notes.')}</p></div></div><div class="dialog-actions"><button class="button secondary" data-action="close-modal">Close</button>${canEditStay(a)?`<button class="button primary" data-action="edit-attendance" data-id="${a.id}">Edit stay</button>`:''}</div>`);
}
function eventDialog(e){openModal(e?'Edit event':'New event',`<form id="event-form" class="dialog-form" data-id="${e?.id||''}"><div class="dialog-body form-stack"><label>Event name<input name="name" value="${attr(e?.name||'')}" maxlength="100" required placeholder="e.g. Deer Hunt 2027"></label><div class="date-fields"><label>Start date<input name="start" type="date" value="${attr(e?.start||'')}" required></label><label>End date<input name="end" type="date" value="${attr(e?.end||'')}" required></label></div><div class="form-error" hidden></div></div><div class="dialog-actions"><button class="button secondary" type="button" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Save event</button></div></form>`);}
function memberDialog(m){openModal(m?'Edit member':'Add approved email',`<form id="member-form" class="dialog-form" data-id="${m?.id||''}"><div class="dialog-body form-stack"><label>Full name<input name="name" value="${attr(m?.name||'')}" required maxlength="100"></label><label>Email address<input name="email" type="email" value="${attr(m?.email||'')}" required></label><label>Calendar colour<input name="color" type="color" value="${attr(m?color(m):'#547b57')}"></label><label class="check-label"><input name="admin" type="checkbox" ${m?.admin?'checked':''}> Administrator</label><label class="check-label"><input name="active" type="checkbox" ${m?.active===false?'':'checked'}> Approved to sign in</label><div class="form-error" hidden></div></div><div class="dialog-actions"><button type="button" class="button secondary" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Save member</button></div></form>`);}
function editAttendance(id){const a=state.data.attendance.find(a=>a.id===id);if(!a||!canEditStay(a))throw Error('This stay cannot be edited.');openModal('Edit attendance',`<form id="edit-attendance-form" data-id="${a.id}" class="dialog-form"><div class="dialog-body form-stack"><p class="muted">Editing stay for ${esc(memberBy(a.memberId).name)}</p>${attendanceFields(a)}</div><div class="dialog-actions"><button type="button" class="button secondary" data-action="close-modal">Cancel</button><button class="button primary" type="submit">Save changes</button></div></form>`);}
function confirmDelete(kind,id){
 const record=(kind==='members'?state.adminMembers:state.data[kind]).find(item=>item.id===id);
 if(!record)return;
 let title,message;
 if(kind==='members'){
   title='Delete member?';
   message=`Delete the account for <strong>${esc(record.name)}</strong> (${esc(record.email)})? Access ends immediately. All existing stays, including future dates, will remain on the calendar under this name.`;
 }else if(kind==='events'){
   title='Delete event?';
   message=`Remove <strong>${esc(record.name)}</strong>? Events with stays cannot be deleted.`;
 }else{
   title='Delete attendance?';
   message=`Remove the stay for <strong>${esc(memberBy(record.memberId).name)}</strong> on ${esc(dateRange(record.arrival,record.departure))}?`;
 }
 openModal(title,`<div class="dialog-body"><p>${message}</p><p class="muted">This cannot be undone.</p><div class="form-error" hidden></div></div><div class="dialog-actions"><button class="button secondary" data-action="close-modal">Cancel</button><button class="button destructive" data-action="confirm-delete" data-kind="${kind}" data-id="${id}">Delete</button></div>`);}
function updateDateConstraints(form){const e=eventBy(form.elements.eventId.value);for(const n of ['arrival','departure']){const input=form.elements[n];if(e){input.min=e.start;input.max=e.end;if(!input.value||input.value<e.start||input.value>e.end)input.value=n==='arrival'?e.start:e.end;}else{input.removeAttribute('min');input.removeAttribute('max');}}const hint=$('#event-range',form);if(hint)hint.textContent=e?dateRange(e.start,e.end):'Select the event you will attend.';}
function switchMonth(delta){const d=new Date(Date.UTC(state.year,state.month+delta,1));state.year=d.getUTCFullYear();state.month=d.getUTCMonth();render();}
function navigate(page){if(page==='admin'&&!state.user.admin)return;state.page=page;render();if(page==='admin'&&state.adminTab==='members')refresh().then(render).catch(e=>notify(e.message,'error'));window.scrollTo(0,0);}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-action]');if(!b)return;const {action,id,page,tab,kind,email}=b.dataset;
 hideHint();
 try{switch(action){
 case 'preview':
   preview=!preview;
   if(preview)localStorage.setItem(eventKey(),state.eventId);
   localStorage.setItem('camp-attendance:preview',preview?'on':'off');
   render();$('.preview-switch',matchMedia('(max-width:760px)').matches?$('.mobile-header'):$('.sidebar')).focus({preventScroll:true});break;
 case 'today':{
   const today=campToday(),event=eventBy(state.eventId);
   if(event&&(event.start>today||event.end<today))state.eventId='all';
   localStorage.setItem(eventKey(),state.eventId);
   showMonth(today);phoneDate=today;render();break;
 }
 case 'camp-today':dayRoster(campToday(),state.data.attendance);break;
 case 'phone-day':phoneDate=b.dataset.date;render();$('.phone-day[aria-pressed=true]').focus({preventScroll:true});break;
 case 'toggle-sidebar':
   b.closest('.layout').classList.add('sidebar-animated');
   state.collapsed=b.closest('.layout').classList.toggle('collapsed');
   b.setAttribute('aria-expanded',String(!state.collapsed));
   break;
 case 'demo-email':state.loginEmail=email;login();$('#email-form input').focus();break;
 case 'fill-code':$('#verify-form input').value=state.demoCode;$('#verify-form input').focus();break;
 case 'change-email':state.loginStage='email';state.demoCode='';login();break;
 case 'navigate':
   if(page==='submit'){
     if(state.page!=='calendar')navigate('calendar');
     openStayForm();
   }else navigate(page);
   break;
 case 'toggle-mode':{
   const admin=!state.user.admin;
   const session=await demoSession(admin,true);
   sessionStorage.setItem('camp-mode',admin?'admin':'user');
   state.token=session.token;
   state.adminMembers=[];state.adminTab='attendance';state.adminFilter='all';
   if(['admin','stays'].includes(state.page))state.page=admin?'admin':'stays';
   await refresh();render();inactivity();break;
 }
 case 'logout':try{await api('auth/logout','POST');}finally{resetLogin();}break;
 case 'prev':switchMonth(-1);break;case 'next':switchMonth(1);break;
 case 'week-more':{
   const stays=[...b.closest('.week').querySelectorAll('.stay-bar[hidden]')];
   openModal('More stays this week','<div class="dialog-body form-stack">'+stays.map(stay=>
     `<button class="button secondary" data-action="details" data-id="${attr(stay.dataset.id)}">${esc(stay.dataset.hint||stay.title)}</button>`
   ).join('')+'</div>');
   break;
 }
 case 'roster':dayRoster(b.dataset.date);break;
 case 'details':detail(id);break;
 case 'close-modal':modal.close();break;
 case 'admin-tab':state.adminTab=tab;if(tab==='members')state.adminMembers=(await api('admin/members')).members;render();break;
 case 'new-event':eventDialog();break;case 'edit-event':eventDialog(eventBy(id));break;
 case 'new-member':memberDialog();break;case 'edit-member':memberDialog(state.adminMembers.find(m=>m.id===id));break;
 case 'edit-attendance':editAttendance(id);break;
 case 'bulk-delete':confirmBulkDelete();break;
 case 'delete-member':confirmDelete('members',id);break;
 case 'delete-attendance':confirmDelete('attendance',id);break;case 'delete-event':confirmDelete('events',id);break;
 case 'confirm-delete':b.disabled=true;try{await api(`admin/${kind}/${id}`,'DELETE');await refresh();modal.close();render();notify('Record deleted.');}catch(e){b.disabled=false;showError(modal,e.message);}break;
 }}catch(e){notify(e.message,'error');}
});
document.addEventListener('change',e=>{const el=e.target,form=el.closest('form');
 if(el.id==='month-select'||el.id==='year-select'){
   if(el.id==='month-select')state.month=Number(el.value);
   else state.year=Number(el.value);
   const keyboard=el.matches(':focus-visible');
   render();
   if(keyboard)document.getElementById(el.id).focus({preventScroll:true});
   return;
 }
 if(el.id==='event-filter'){phoneDate='';state.eventId=el.value;if(preview)localStorage.setItem(eventKey(),state.eventId);const event=eventBy(el.value);if(event){state.year=+event.start.slice(0,4);state.month=+event.start.slice(5,7)-1;}render();}
 else if(el.matches('#all-stays,.select-stay'))updateStaySelection(el);
 else if(el.id==='admin-filter'){state.adminFilter=el.value;render();}
 else if(form&&['attendance-form','edit-attendance-form'].includes(form.id)){if(el.name==='eventId')updateDateConstraints(form);}
});
function confirmAdditionalStay(memberId){
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-labelledby','additional-stay-question');
  dialog.innerHTML=`<div class="dialog-body">
    <p id="additional-stay-question">${memberId===state.user.id?'you have already saved a stay, are you sure you want another one?':esc(memberBy(memberId).name)+' already has a stay for this event. Add another one?'}</p>
  </div>
  <div class="dialog-actions">
    <button type="button" class="button secondary" autofocus>Cancel</button>
    <button type="button" class="button primary">Yes</button>
  </div>`;
  document.body.append(dialog);
  return new Promise(resolve=>{
    dialog.querySelector('.secondary').onclick=()=>dialog.close();
    dialog.querySelector('.primary').onclick=()=>dialog.close('ok');
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
    });
    dialog.addEventListener('close',()=>{
      dialog.remove();
      resolve(dialog.returnValue==='ok');
    },{once:true});
    dialog.showModal();
  });
}
function splashStay(button){
  const {left,top,width,height}=button.getBoundingClientRect();
  const x=left+width/2,y=top+height/2;
  const radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  const splash=document.createElement('div');
  splash.className='stay-splash';
  splash.setAttribute('aria-hidden','true');
  splash.style.setProperty('--origin',x+'px '+y+'px');
  splash.style.setProperty('--reach',radius/120);
  for(let i=0;i<10;i++){
    const drop=document.createElement('i');
    const angle=i*2.4;
    const distance=Math.min(radius*.42,310)*(1-i%3*.14);
    drop.style.setProperty('--dx',Math.cos(angle)*distance+'px');
    drop.style.setProperty('--dy',Math.sin(angle)*distance+'px');
    drop.style.setProperty('--size',10+i%4*5+'px');
    splash.append(drop);
  }
  document.body.append(splash);
  setTimeout(()=>splash.remove(),1100);
}
function stayPhase(button,phase){
  button.dataset.phase=phase;
  button.setAttribute('aria-busy',String(phase==='pending'));
  $('span',button).textContent={idle:'Submit',pending:'Saving',success:'Saved',error:'Retry'}[phase];
  if(phase==='success')$('i',button).innerHTML=icon('check',21);
}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
document.addEventListener('submit',async e=>{
 const form=e.target;if(!form.id)return;e.preventDefault();const data=Object.fromEntries(new FormData(form)),id=form.dataset.id,btn=$('button[type=submit]',form);if(btn?.disabled)return;if(btn)btn.disabled=true;const err=$('.form-error',form);if(err)err.hidden=true;
 try{
 switch(form.id){
 case 'email-form':{const r=await api('auth/request','POST',data);state.loginEmail=data.email.trim().toLowerCase();state.demoCode=r.demoCode;state.loginStage='code';login();break;}
 case 'verify-form':{const r=await api('auth/verify','POST',{email:state.loginEmail,code:data.code});await openCalendar(r);notify('Signed in.');break;}
 case 'attendance-form':{if(!eventActive(eventBy(data.eventId)))throw Error('This event has ended. Choose an active event.');
   const recipient=data.memberId??state.user.id;
   const duplicate=state.data.attendance.some(a=>a.memberId===recipient && a.eventId===data.eventId);
   if(duplicate && !(await confirmAdditionalStay(recipient)))return;
   stayPhase(btn,'pending');
   const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
   const merge=pause(motion?380:0);
   try{
     await api('attendance','POST',{...data,confirmAdditional:duplicate});
   }catch(error){
     if(error.code!=='additional_stay'||duplicate)throw error;
     stayPhase(btn,'idle');
     if(!(await confirmAdditionalStay(recipient)))return;
     stayPhase(btn,'pending');
     await api('attendance','POST',{...data,confirmAdditional:true});
   }
   form.dataset.saved='true';
   await refresh();
   if(!form.isConnected || !modal.open){render();break;}
   await merge;
   if(!form.isConnected || !modal.open){render();break;}
   stayPhase(btn,'success');
   await pause(motion?540:250);
   if(!form.isConnected || !modal.open){render();break;}
   if(motion)splashStay(btn);
   modal.close();phoneDate=data.arrival;state.eventId=data.eventId;if(preview)localStorage.setItem(eventKey(),state.eventId);state.year=+data.arrival.slice(0,4);state.month=+data.arrival.slice(5,7)-1;state.page='calendar';render();notify('Attendance submitted.');break;}
 case 'edit-attendance-form':
   if(!state.user.admin)data.eventId=form.elements.eventId.value;
   await api((state.user.admin?'admin/attendance/':'attendance/')+id,'PUT',data);await refresh();modal.close();render();notify('Attendance updated.');break;
 case 'event-form':await api('admin/events'+(id?'/'+id:''),id?'PUT':'POST',data);await refresh();modal.close();render();notify('Event saved.');break;
 case 'member-form':await api('admin/members'+(id?'/'+id:''),id?'PUT':'POST',{...data,admin:form.elements.admin.checked,active:form.elements.active.checked});await refresh();modal.close();render();notify('Member saved.');break;
 }
 }catch(err){
   if(form.dataset.saved){
     stayPhase(btn,'success');
     showError(form,'Stay saved. Reload the calendar to refresh the list.');
   }else{
     if(form.id==='attendance-form')stayPhase(btn,'error');
     showError(form,err.message);
   }
 }finally{if(btn&&!form.dataset.saved)btn.disabled=false;}
});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();}});
let idleTimer;
function inactivity(){
  clearTimeout(idleTimer);
  if(state.token && state.token!==sessionStorage.getItem(demoKey()))
    idleTimer=setTimeout(()=>{resetLogin();notify('Signed out due to inactivity.','error');},30*60_000);
}
for(const event of ['pointerdown','keydown'])document.addEventListener(event,inactivity,{passive:true});

async function openCalendar(r){
  state.token=r.token;await refresh();
  state.page='calendar';
  const sample=state.data.events.find(x=>eventActive(x)&&x.name==='Deer Hunt 2027')||state.data.events.find(x=>eventActive(x));if(sample){state.eventId=sample.id;state.year=+sample.start.slice(0,4);state.month=+sample.start.slice(5,7)-1;}else{state.eventId='all';const d=new Date();state.year=d.getFullYear();state.month=d.getMonth();}
  if(preview){
    const last=localStorage.getItem(eventKey());
    const event=eventBy(last);
    if(event||last==='all'){state.eventId=last;showMonth(event?.start||campToday());}
  }
  if(state.user.admin && location.hash==='#events'){
    state.page='admin';
    state.adminTab='events';
  }
  render();inactivity();
}

async function demoSession(admin=adminMode(),reuse=false){
  const key=demoKey(admin);
  if(!pages && reuse && sessionStorage.getItem(key))return {token:sessionStorage.getItem(key)};
  let session;
  if(pages)session=pages.switchMode(admin);
  else {
    const email=admin?'admin@example.com':'member@example.com';
    const {demoCode}=await api('auth/request','POST',{email});
    session=await api('auth/verify','POST',{email,code:demoCode});
    if(session.user.admin!==admin)throw Error('Demo account unavailable.');
  }
  sessionStorage.setItem(key,session.token);
  return session;
}

async function startDemo(){
  if(!isDemo)return render();
  try{await openCalendar(await demoSession(adminMode(),true));}
  catch(error){resetLogin();notify(error.message,'error');}
}
startDemo();
