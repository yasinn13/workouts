// ---- Your routine: change exercise names here ----
const DAYS=[
 ['Leg press','Chest press','Chest-supported row','Seated leg curls','Lateral raises','Crunches'],
 ['Hip thrusts','Lat pulldown','Incline chest press','Dumbbell Romanian deadlifts','Alternating bicep curls','Calf raises'],
 ['Hack squat (or step-ups)','Chest-supported row','Lateral raises','Overhead tricep extensions','Abductor machine','Lying leg raises']];
const BODYWEIGHT=['Crunches','Lying leg raises','Hanging leg raises'];   // weight is optional for these

// ---- Saved data (IndexedDB, the browser's database) ----
// routine = your current exercises; custom = ones you wrote in
let data={sessions:[],current:null,mute:false,custom:[],routine:DAYS.map(d=>[...d]),notes:{
 'Chest-supported row':'Elbows at 45°',
 'Lying leg raises':'Switch to hanging leg raises when possible'}};
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const opening=indexedDB.open('workout',1);
opening.onupgradeneeded=()=>opening.result.createObjectStore('kv');
const db=req(opening);
const save=async()=>req((await db).transaction('kv','readwrite').objectStore('kv').put(data,'data'));

// ---- Helpers ----
const app=document.getElementById('app');
const safe=t=>String(t).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');  // show typed text safely
const view=()=>history.state;                 // which screen we are on (null = home)
const cycles=()=>Math.floor(data.sessions.length/3);
const names=()=>data.current.names||data.routine[data.current.day];
const name=()=>names()[view().i];
const logged=n=>data.current.sets[n]||[];
const target=()=>cycles()>=4?3:2;             // 3 sets after 4 full cycles
const count=n=>Math.max(target(),logged(n).length,data.current.extra[n]||0);
const label=(n,s)=>(BODYWEIGHT.includes(n)&&!s.w?'':s.w+' kg × ')+s.r+(BODYWEIGHT.includes(n)&&!s.w?' reps':'');
// The most recent time this exercise was actually done
const last=n=>{for(let i=data.sessions.length-1;i>=0;i--){const s=data.sessions[i].sets[n];if(s)return s}return []};
// Numbers shown for a set: what you typed, or logged, or did last time
function draft(n,k){
 const d=data.current.drafts, id=n+k, old=last(n);
 return d[id]||(d[id]={...(logged(n)[k]||old[k]||old[old.length-1]||{w:'',r:8})});
}
let editing=null;                             // a ticked set being edited

// ---- Drawing the screens ----
function render(){
 const v=view();
 if(v?.date) return summary(v.date);
 if(!v||!data.current) return home();
 const n=name(), title=`Day ${data.current.day+1}`;
 if(v.swap){
  const all=[...new Set([...data.routine.flat(),...data.custom])].filter(x=>!names().includes(x));
  app.innerHTML=`<h1>Swap ${safe(n)}</h1><input id="q" type="search" placeholder="Search exercises" aria-label="Search exercises">
  ${all.map(x=>`<button data-a="pick" data-id="${safe(x)}">${safe(x)}</button>`).join('')}
  <button class="main" data-a="write">+ Write in a new exercise</button>
  <p><label><input id="perm" type="checkbox"> Make this a permanent change</label></p>`;
  return;
 }
 if(v.list){
  app.innerHTML=`<h1>${title}</h1>`+names().map((x,i)=>`<button data-a="jump" data-k="${i}">${logged(x).filter(Boolean).length>=target()?'✓ ':''}${safe(x)}</button>`).join('');
  return;
 }
 let h=`<button data-a="end">End workout</button>
 <button data-a="list">${title} · Exercise ${v.i+1} of ${names().length} ▾</button><h1>${safe(n)}</h1><button data-a="swap">Swap exercise</button>`;
 const old=last(n).filter(Boolean);
 if(old.length) h+=`<div>Last time: ${old.map(s=>label(n,s)).join(', ')}</div>`;
 h+=n in data.notes?`<textarea id="note" aria-label="Note">${safe(data.notes[n])}</textarea>`:`<button data-a="note">+ Add note</button>`;
 for(let k=0;k<count(n);k++){
  const done=logged(n)[k];
  if(done&&editing!==n+k) h+=`<button data-a="edit" data-k="${k}">✓ Set ${k+1} · ${label(n,done)}</button>`;
  else{
   const s=draft(n,k);
   const row=(f,unit,step)=>`<div class="row"><button aria-label="Less ${unit}" data-a="step" data-k="${k}" data-f="${f}" data-d="-${step}">−</button>
    <span><input type="number" inputmode="decimal" aria-label="${unit}" data-k="${k}" data-f="${f}" value="${s[f]}"> ${unit}</span>
    <button aria-label="More ${unit}" data-a="step" data-k="${k}" data-f="${f}" data-d="${step}">+</button></div>`;
   h+=`<div class="card">Set ${k+1}${row('w','kg',2.5)}${row('r','reps',1)}<button class="main" data-a="log" data-k="${k}">${done?'Save':'Log'} set ${k+1}</button></div>`;
  }
  h+=rest&&rest.id===n+k
   ?`<div class="row line card"><span id="clock">${clock()}</span><button data-a="time" data-d="-15">−15</button><button data-a="time" data-d="15">+15</button><button data-a="skip">Skip</button></div>`
   :`<button class="line" data-a="rest" data-k="${k}">Rest timer · 1:30</button>`;
 }
 h+=`<button data-a="add">+ Add set</button>`;
 h+=v.i<names().length-1?`<button class="line" data-a="next">Next exercise</button>`:`<button class="main" data-a="finish">Finish workout</button>`;
 app.innerHTML=h;
}
// The calendar (home screen)
let shown=new Date();                          // the month on display
const dayKey=d=>new Date(d).toDateString();    // one label per calendar day
function calendar(){
 const y=shown.getFullYear(),m=shown.getMonth();
 const d=new Date(y,m,1);d.setDate(1-(d.getDay()+6)%7);   // back up to Monday
 let h=`<div class="row"><button aria-label="Previous month" data-a="month" data-k="-1">‹</button>
 <h1 class="month">${shown.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h1>
 <button aria-label="Next month" data-a="month" data-k="1">›</button></div>
 <div class="cal">${[...'MTWTFSS'].map(x=>`<span>${x}</span>`).join('')}</div>`;
 do{
  let cells='',total=0;
  for(let i=0;i<7;i++,d.setDate(d.getDate()+1)){
   const key=dayKey(d),n=data.sessions.filter(s=>dayKey(s.date)===key).length;total+=n;
   const cls=(n?'done':'')+(key===dayKey(Date.now())?' today':'');
   cells+=d.getMonth()!==m?'<span></span>':`<button class="${cls}" aria-label="${key}${n?', workout done':''}" ${n?`data-a="day" data-id="${key}"`:d<=new Date()?`data-a="past_add" data-id="${key}"`:''}>${d.getDate()}</button>`;
  }
  h+=`<div class="cal${total>=3?' week':''}">${cells}</div>`;   // 3 workouts = green week
 }while(d.getMonth()===m);
 return h;
}
function home(){
 const c=data.current, day=c?c.day:data.sessions.length%3;
 app.innerHTML=calendar()+`
 ${data.suggest?'<p>Cycle complete. Time for a backup?</p><button class="main" data-a="export">Back up now</button>':''}
 ${data.sessions.length?'':'<p>No workouts saved. If you have a backup, import it below before exporting.</p>'}
 ${cycles()>=12?'<p>Routine complete: 12 cycles done. You can keep repeating it.</p>':''}
 <p>Next up: Day ${day+1} · Cycle ${cycles()+1}</p>
 <button class="main" data-a="start">${c?'Resume':'Start'} workout</button>
 <button data-a="mute">Chime: ${data.mute?'off':'on'}</button>
 <button data-a="export">Export backup</button>
 <label class="file">Import backup <input id="imp" type="file" accept=".json,application/json"></label>
 <p>${safe(message)}</p>`;
}
// Summary of the workout(s) done on one day; tap a set to correct it
function summary(key){
 let h='';
 data.sessions.forEach((s,si)=>{
  if(dayKey(s.date)!==key)return;
  h+=`<p>${new Date(s.date).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}</p><h1>Day ${s.day+1}</h1>`;
  new Set([...(s.names||DAYS[s.day]),...Object.keys(s.sets)]).forEach(n=>{
   h+=`<div class="card">${safe(n)}`;
   if(!s.sets[n])h+='<div>Skipped</div>';
   else s.sets[n].forEach((set,k)=>{
    if(!set)return;
    const id=`${si}|${n}|${k}`;
    h+=editing!==id?`<button data-a="past" data-id="${safe(id)}">${label(n,set)}</button>`
     :`<div class="row"><span><input id="ew" type="number" inputmode="decimal" aria-label="kg" value="${set.w||''}"> kg</span></div>
       <div class="row"><span><input id="er" type="number" inputmode="numeric" aria-label="reps" value="${set.r}"> reps</span></div>
       <button class="main" data-a="savepast" data-id="${safe(id)}">Save set</button>`;
   });
   h+='</div>';
  });
  h+=`<button data-a="remove" data-k="${si}">Delete this workout</button>`;
 });
 app.innerHTML=h;
}

// ---- Moving between screens (works with the phone's Back button) ----
const go=(state)=>{history.pushState({...state,depth:(view()?.depth||0)+1},'');editing=null;render();scrollTo(0,0)};
onpopstate=()=>{editing=null;if(view()?.i!=null&&data.current)data.current.i=view().i;render()};
function close(){
 const c=data.current;
 // A workout only counts if at least one set was logged
 if(Object.keys(c.sets).length) {
  data.sessions.push({day:c.day,date:c.date,sets:c.sets,names:[...(c.names||DAYS[c.day])]});
  data.sessions.sort((a,b)=>new Date(a.date)-new Date(b.date));   // keep date order
  if(data.sessions.length%3===0)data.suggest=true;               // a cycle just ended
 }
 data.current=null;rest=null;save();
 lock?.release().catch(()=>{});
 view()?history.go(-view().depth):render();
}
const complete=()=>names().every(n=>logged(n).filter(Boolean).length>=target());

// ---- Rest timer and chime ----
let rest=null,audio,lock;
const clock=()=>{const s=Math.max(0,Math.ceil((rest.end-Date.now())/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function startRest(id){audio=audio||new AudioContext();audio.resume();rest={id,end:Date.now()+90000}}
function chime(){
 [[659,0],[988,.18]].forEach(([pitch,delay])=>{
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;
  o.frequency.value=pitch;
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.5,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+.9);
  o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.9);
 });
}
setInterval(()=>{
 if(!rest)return;
 const el=document.getElementById('clock');if(el)el.textContent=clock();
 if(Date.now()>=rest.end){rest=null;navigator.vibrate?.([300,150,300]);if(!data.mute)chime();render()}
},250);
// Keep the screen on during a workout
const awake=async()=>{try{if(data.current)lock=await navigator.wakeLock.request('screen')}catch{}};
document.addEventListener('visibilitychange',()=>document.visibilityState==='visible'&&awake());

// Begin the next workout in the rotation, dated today or a past day
function newWorkout(date){
 const day=data.sessions.length%3;
 data.current={day,date:date.toISOString(),i:0,sets:{},drafts:{},extra:{},names:[...data.routine[day]]};
}
// ---- Swapping an exercise ----
function swapTo(x){
 const i=view().i, permanent=document.getElementById('perm').checked;
 data.current.names=[...names()];data.current.names[i]=x;           // today
 if(permanent)data.routine[data.current.day][i]=x;                 // future workouts
 history.back();
}
// ---- Backup: one file that each export overwrites ----
let message='';
const store=async(mode)=>(await db).transaction('kv',mode).objectStore('kv');
async function backup(){
 if(!data.sessions.length){message='Nothing to back up yet.';return render()}
 try{
  let h=await req((await store('readonly')).get('file'));
  if(h&&await h.requestPermission({mode:'readwrite'})!=='granted')h=null;
  if(!h)h=await showSaveFilePicker({suggestedName:'workout-backup.json'});
  // Warn before replacing a backup that holds more workouts
  let old=0;try{old=JSON.parse(await(await h.getFile()).text()).sessions.length}catch{}
  if(old>data.sessions.length&&!confirm('That file holds more workouts than the app. Replace it anyway?'))return;
  const w=await h.createWritable();await w.write(JSON.stringify({...data,current:null,suggest:false}));await w.close();
  await req((await store('readwrite')).put(h,'file'));
  data.suggest=false;save();message='Backed up '+data.sessions.length+' workouts.';
 }catch(e){
  if(e.name!=='AbortError'){(await store('readwrite')).delete('file');message='Backup failed. Tap export to choose the file again.'}
 }
 render();
}
async function restore(file){
 try{
  const d=JSON.parse(await file.text());
  if(!Array.isArray(d.sessions))throw 0;
  if(!confirm(`Replace what is in the app with ${d.sessions.length} saved workouts?`))return;
  data={...data,...d,current:null};save();message='Backup restored.';
 }catch{message='That is not a workout backup file.'}
 render();
}
app.onchange=e=>{if(e.target.id==='imp'&&e.target.files[0])restore(e.target.files[0])};

// ---- What each button does ----
const actions={
 start(){
  if(!data.current)newWorkout(new Date());
  awake();go({i:data.current.i});
 },
 mute(){data.mute=!data.mute},
 export(){backup()},
 swap(){go({i:view().i,swap:true})},
 pick(k,b){swapTo(b.dataset.id)},
 write(){
  const x=(prompt('Name of the new exercise',document.getElementById('q').value)||'').replace(/\|/g,'').trim();
  if(!x)return;
  if(names().includes(x))return alert('That is already in today’s workout.');
  if(!data.custom.includes(x))data.custom.push(x);
  swapTo(x);
 },
 past_add(k,b){
  if(data.current)return alert('Finish your unfinished workout first.');
  const date=new Date(b.dataset.id);date.setHours(12);
  if(!confirm('Add a workout for '+date.toLocaleDateString('en-GB',{day:'numeric',month:'long'})+'?'))return;
  newWorkout(date);go({i:0});
 },
 remove(k){
  if(!confirm('Delete this workout? This cannot be undone.'))return;
  data.sessions.splice(k,1);history.back();
 },
 month(k){shown=new Date(shown.getFullYear(),shown.getMonth()+k,1)},
 day(k,b){go({date:b.dataset.id})},
 past(k,b){editing=b.dataset.id},
 savepast(k,b){
  const [si,n,i]=b.dataset.id.split('|'),w=document.getElementById('ew').value,r=+document.getElementById('er').value;
  if(r<1||(w===''&&!BODYWEIGHT.includes(n)))return alert('Enter a weight and reps.');
  data.sessions[si].sets[n][i]={w:+w,r};editing=null;
 },
 list(){go({i:view().i,list:true})},
 jump(k){history.replaceState({i:k,depth:view().depth},'');data.current.i=k},
 next(){data.current.i=view().i+1;go({i:data.current.i})},
 note(){data.notes[name()]=''},
 edit(k){editing=name()+k},
 add(){data.current.extra[name()]=count(name())+1},
 step(k,b){const s=draft(name(),k),f=b.dataset.f;s[f]=Math.max(f==='r'?1:0,(+s[f]||0)+ +b.dataset.d)},
 log(k){
  const n=name(),s=draft(n,k);
  if(!BODYWEIGHT.includes(n)&&s.w==='')return alert('Enter a weight first.');
  const isNew=!logged(n)[k];
  (data.current.sets[n]=logged(n))[k]={w:+s.w,r:+s.r};
  editing=null;if(isNew)startRest(n+k);
 },
 rest(k){startRest(name()+k)},
 time(k,b){rest.end+=1000*b.dataset.d},
 skip(){rest=null},
 end(){if(complete()||confirm('End this workout before finishing it?'))close()},
 finish(){actions.end()}
};
app.onclick=e=>{
 const b=e.target.closest('[data-a]');if(!b)return;
 actions[b.dataset.a](+b.dataset.k,b);
 save();
 render();
};
// Save typed numbers and notes as you type
app.oninput=e=>{
 const t=e.target;
 if(t.id==='q'){app.querySelectorAll('[data-a=pick]').forEach(b=>b.hidden=!b.dataset.id.toLowerCase().includes(t.value.toLowerCase()));return}
 if(t.id==='note')data.notes[name()]=t.value;
 else if(t.dataset.k===undefined)return;
 else draft(name(),+t.dataset.k)[t.dataset.f]=t.value===''?'':+t.value;
 save();
};

// ---- Start the app: load data, reopen an unfinished workout, set up offline use ----
(async()=>{
 const stored=await req((await db).transaction('kv').objectStore('kv').get('data'));
 if(stored)data={...data,...stored};
 history.replaceState(null,'');
 if(data.current){history.pushState({i:data.current.i,depth:1},'');awake()}
 render();
})();
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js');
