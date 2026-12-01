const $=i=>document.getElementById(i),L=localStorage;
const K={b:'synex_battles',h:'synex_heroes',f:'synex_factions',me:'synex_me',c:'synex_changes'};
const TY={local:{n:'Local',c:'#2dd4bf'},global:{n:'Global',c:'#ff8a1f'},training:{n:'Training',c:'#7c93b0'}};
const PAL=['#f87171','#4da3ff','#34d399','#facc15','#f472b6','#2dd4bf','#ff8a1f','#9ca3af','#a78bfa'];
const ld=(k,f)=>{try{const v=JSON.parse(L.getItem(k));return v==null?f:v}catch(e){return f}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const p2=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const fmt=n=>String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'\u00A0');
const num=s=>{s=String(s==null?'':s).replace(/\s/g,'').replace(',','.');if(s==='')return null;const x=Number(s);return isFinite(x)?x:null};
const DATE_RE=/^\d{4}-\d{2}-\d{2}$/;

let battles=ld(K.b,[]),heroes=ld(K.h,[]),factions=ld(K.f,{}),me=L.getItem(K.me)||'Gaben';
if(!Array.isArray(battles))battles=[];if(!Array.isArray(heroes))heroes=[];
if(!factions||typeof factions!=='object'||Array.isArray(factions))factions={};
let tab='battles',typeF='',sub='opp';
const S={h:{q:'',f:'',l:''},p:{q:'',f:'',l:''}};

const H=id=>heroes.find(h=>h.id===id);
const hn=id=>{const h=H(id);return h?h.name:'?'};
function save(){
  L.setItem(K.b,JSON.stringify(battles));L.setItem(K.h,JSON.stringify(heroes));
  L.setItem(K.f,JSON.stringify(factions));L.setItem(K.me,me);
}

/* ---------- backup counter, undo ---------- */
function bump(){L.setItem(K.c,(+L.getItem(K.c)||0)+1)}
function banner(){
  const n=+L.getItem(K.c)||0,b=$('banner');
  if(n>=5){b.style.display='block';b.textContent=n+' changes since your last backup. Time to export! (⚙ → Export)'}
  else b.style.display='none';
}
let undoSnap=null,tt=null;
const snap=()=>JSON.stringify({battles,heroes,factions,me});
function toast(msg,s,ms){
  undoSnap=s||null;$('tmsg').textContent=msg;
  $('tundo').style.display=s?'block':'none';
  $('toast').classList.add('on');
  clearTimeout(tt);tt=setTimeout(()=>{$('toast').classList.remove('on');undoSnap=null},ms||7000);
}
$('tundo').onclick=()=>{
  if(undoSnap){try{const o=JSON.parse(undoSnap);battles=o.battles;heroes=o.heroes;factions=o.factions;me=o.me;save();render()}catch(e){}}
  $('toast').classList.remove('on');undoSnap=null;
};

/* ---------- tabs ---------- */
function setTab(t){
  tab=t;
  document.querySelectorAll('#tabs .tab').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('on',p.id==='p-'+t));
  $('fab').style.display=t==='stats'?'none':'block';
  $('fab').textContent=t==='heroes'?'+ Hero':'+ Battle';
  render();
}
document.querySelectorAll('#tabs .tab').forEach(b=>b.onclick=()=>setTab(b.dataset.t));
$('fab').onclick=()=>tab==='heroes'?openHero(null):openEd(null);

function render(){
  banner();
  if(tab==='battles')renderBattles();
  else if(tab==='stats')renderStats();
  else renderBrowse('h');
}

/* ---------- battles list ---------- */
const teamLine=ids=>ids.map(i=>esc(hn(i))).join(' · ');
const diffOf=b=>(b.myScore==null||b.enScore==null)?null:b.myScore-b.enScore;
function card(b){
  const t=TY[b.type],d=diffOf(b);
  const wl=b.win===true?'<span class="wl w">WIN</span>':b.win===false?'<span class="wl l">LOSS</span>':'';
  return `<div class="bt" data-id="${esc(b.id)}" style="--c:${t.c}">
  <div class="bh"><b style="color:${t.c}">${t.n}</b><span class="dt">${b.date}</span>${wl}</div>
  <div class="vs">${esc(b.me)} vs <b>${esc(b.enemy)}</b>${b.guild?' · '+esc(b.guild):''}</div>
  <div class="tm m"><i>Y</i><span>${teamLine(b.my)}</span>${b.myScore!=null?`<em>${fmt(b.myScore)}</em>`:''}</div>
  <div class="tm f"><i>E</i><span>${teamLine(b.en)}</span>${b.enScore!=null?`<em>${fmt(b.enScore)}</em>`:''}</div>
  ${d!=null?`<div class="df ${d>=0?'pos':'neg'}">${d>0?'+':d<0?'−':''}${fmt(d)}</div>`:''}</div>`;
}
function renderBattles(){
  const q=norm($('q').value.trim());
  document.querySelectorAll('#tf .chip').forEach(c=>c.classList.toggle('on',c.dataset.ty===typeF));
  const list=battles.filter(b=>(!typeF||b.type===typeF)&&(!q||norm([TY[b.type].n,b.me,b.enemy,b.guild,...b.my.map(hn),...b.en.map(hn)].join(' ')).includes(q)))
    .sort((a,b)=>b.date.localeCompare(a.date)||(b.created||0)-(a.created||0));
  $('list').innerHTML=list.map(card).join('');
  $('empty').textContent=list.length?'':(battles.length?'No matches.':'No battles yet. Tap + Battle.');
}
$('q').oninput=renderBattles;
$('tf').onclick=e=>{const c=e.target.closest('.chip');if(c){typeF=c.dataset.ty;renderBattles()}};
$('list').onclick=e=>{const c=e.target.closest('.bt');if(c)openEd(c.dataset.id)};

/* ---------- stats (Training excluded) ---------- */
function renderStats(){
  const real=battles.filter(b=>b.type!=='training'&&typeof b.win==='boolean').sort((a,b)=>a.date.localeCompare(b.date));
  const opp=new Map(),foe=new Map(),mine=new Map();
  const add=(m,key,label,w)=>{let o=m.get(key);if(!o){o={label,n:0,w:0,l:0};m.set(key,o)}o.label=label;o.n++;w?o.w++:o.l++};
  real.forEach(b=>{
    add(opp,norm(b.enemy),b.enemy+(b.guild?' · '+b.guild:''),b.win);
    b.en.forEach(id=>id&&add(foe,id,hn(id),b.win));
    b.my.forEach(id=>id&&add(mine,id,hn(id),b.win));
  });
  const cnt=t=>{const a=real.filter(b=>b.type===t);return a.filter(b=>b.win).length+'W '+a.filter(b=>!b.win).length+'L'};
  const tw=real.filter(b=>b.win).length;
  $('sum').innerHTML=`<div>Local<b>${cnt('local')}</b></div><div>Global<b>${cnt('global')}</b></div><div>Win rate<b>${real.length?Math.round(tw/real.length*100)+'% · '+real.length:'—'}</b></div>`;
  document.querySelectorAll('#sub .tab').forEach(b=>b.classList.toggle('on',b.dataset.s===sub));
  const m=sub==='opp'?opp:sub==='foe'?foe:mine;
  const rows=[...m.values()].sort((a,b)=>b.n-a.n||a.label.localeCompare(b.label));
  $('srows').innerHTML=rows.length?rows.map(r=>{
    const key=sub==='opp'?r.label.split(' · ')[0]:r.label;
    const right=sub==='mine'?`<u>${Math.round(r.w/r.n*100)}% · ${r.n}</u>${r.w}W ${r.l}L`
      :sub==='foe'?`${r.n}× defended · you ${r.w}W ${r.l}L`:`${r.n} · ${r.w}W ${r.l}L`;
    return `<div class="sr" data-q="${esc(key)}"><b>${esc(r.label)}</b><span>${right}</span></div>`;
  }).join(''):'<div class="msg">No Local/Global results with Win/Loss yet.</div>';
}
$('sub').onclick=e=>{const b=e.target.closest('.tab');if(b){sub=b.dataset.s;renderStats()}};
$('srows').onclick=e=>{const r=e.target.closest('.sr');if(r){typeF='';$('q').value=r.dataset.q;setTab('battles')}};

/* ---------- hero browser (Heroes tab + picker) ---------- */
const chip=(pre,k,v,label,on,color)=>`<button class="chip ${on?'on':''}" data-pre="${pre}" data-k="${k}" data-v="${esc(v)}">${color?`<i class="dot" style="background:${color}"></i>`:''}${esc(label)}</button>`;
function renderBrowse(pre){
  const s=S[pre],q=norm(s.q);
  const facs=Object.keys(factions).sort((a,b)=>a.localeCompare(b));
  const letters=[...new Set(heroes.map(h=>norm(h.name).charAt(0).toUpperCase()).filter(Boolean))].sort();
  $(pre+'ctl').innerHTML=`<div class="chips">${chip(pre,'f','','All',!s.f)}${facs.map(f=>chip(pre,'f',f,f,s.f===f,factions[f])).join('')}</div>`+
    `<div class="chips abc">${letters.map(l=>chip(pre,'l',l,l,s.l===l)).join('')}</div>`;
  const list=heroes.filter(h=>(!s.f||h.faction===s.f)&&(!s.l||norm(h.name).charAt(0).toUpperCase()===s.l)&&(!q||norm(h.name+' '+h.faction).includes(q)))
    .sort((a,b)=>a.name.localeCompare(b.name));
  const used=pre==='p'&&pk?ed[pk.team]:[];
  $(pre+'list').innerHTML=list.length?list.map(h=>`<div class="hi ${used.includes(h.id)?'used':''}" data-id="${esc(h.id)}"><i class="dot" style="background:${factions[h.faction]||'#6b7280'}"></i><b>${esc(h.name)}</b><small>${esc(h.faction)}</small></div>`).join('')
    :`<div class="msg">${heroes.length?'No heroes match.':'No heroes yet. Add your first one.'}</div>`;
}
document.addEventListener('click',e=>{
  const c=e.target.closest('.chip[data-pre]');if(!c)return;
  const s=S[c.dataset.pre],k=c.dataset.k,v=c.dataset.v;
  s[k]=(k==='l'&&s[k]===v)?'':v;
  renderBrowse(c.dataset.pre);
});
$('hq').oninput=()=>{S.h.q=$('hq').value;renderBrowse('h')};
$('pq').oninput=()=>{S.p.q=$('pq').value;renderBrowse('p')};
$('hlist').onclick=e=>{const h=e.target.closest('.hi');if(h)openHero(h.dataset.id)};
$('plist').onclick=e=>{const h=e.target.closest('.hi');if(h)pickHero(h.dataset.id)};

/* ---------- hero editor ---------- */
let hc={id:null,pk:false,color:PAL[0],manual:false};
function renderSw(){
  $('he-sw').innerHTML=PAL.map(c=>`<i data-c="${c}" class="${hc.color===c?'sel':''}" style="background:${c}"></i>`).join('');
}
$('he-sw').onclick=e=>{const i=e.target.closest('i');if(i){hc.color=i.dataset.c;hc.manual=true;renderSw()}};
$('he-f').oninput=()=>{
  const f=$('he-f').value.trim();
  if(factions[f])hc.color=factions[f];
  else if(!hc.manual)hc.color=PAL[Object.keys(factions).length%PAL.length];
  renderSw();
};
function openHero(id,opt){
  opt=opt||{};
  hc={id:id||null,pk:!!opt.pk,color:PAL[0],manual:false};
  const h=id&&H(id);
  $('dl-f').innerHTML=Object.keys(factions).map(f=>`<option value="${esc(f)}">`).join('');
  $('he-t').textContent=h?'Edit hero':'New hero';
  $('he-n').value=h?h.name:(opt.name||'');
  $('he-f').value=h?h.faction:(S[opt.pk?'p':'h'].f||'');
  hc.color=factions[$('he-f').value.trim()]||PAL[Object.keys(factions).length%PAL.length];
  renderSw();
  $('he-del').style.display=h?'block':'none';
  $('he').classList.add('on');
}
$('he-cancel').onclick=()=>$('he').classList.remove('on');
$('he-save').onclick=()=>{
  const name=$('he-n').value.trim(),f=$('he-f').value.trim();
  if(!name){alert('Enter a hero name.');return}
  if(heroes.some(h=>h.id!==hc.id&&h.name.toLowerCase()===name.toLowerCase())){alert('A hero with this name already exists.');return}
  if(f)factions[f]=hc.color;
  let id=hc.id;
  if(id){const h=H(id);h.name=name;h.faction=f}
  else{id=uid();heroes.push({id,name,faction:f})}
  bump();save();$('he').classList.remove('on');
  if(hc.pk&&!hc.id)pickHero(id);else{render();if(pk)renderPk()}
  renderEdSlots();
};
$('he-del').onclick=()=>{
  const n=battles.filter(b=>b.my.includes(hc.id)||b.en.includes(hc.id)).length;
  if(n){alert('This hero is used in '+n+' battle(s), so it cannot be deleted. Rename it instead.');return}
  const s=snap();
  heroes=heroes.filter(h=>h.id!==hc.id);
  bump();save();$('he').classList.remove('on');render();toast('Hero deleted',s);
};

/* ---------- battle editor ---------- */
let ed=null,pk=null;
const blank=()=>[null,null,null,null,null];
function openEd(id,seed){
  const b=id&&battles.find(x=>x.id===id);
  seed=seed||{};
  ed=b?{id:b.id,type:b.type,date:b.date,win:b.win,my:b.my.slice(),en:b.en.slice()}
      :{id:null,type:seed.type||'local',date:seed.date||today(),win:null,my:blank(),en:blank()};
  $('ed-t').textContent=b?'Edit battle':'New battle';
  $('e-date').value=ed.date;
  $('e-me').value=b?b.me:(seed.me||me);
  $('e-en').value=b?b.enemy:(seed.enemy||'');
  $('e-g').value=b?b.guild:(seed.guild||'');
  $('e-ms').value=b&&b.myScore!=null?b.myScore:'';
  $('e-es').value=b&&b.enScore!=null?b.enScore:'';
  const uniq=a=>[...new Set(a.filter(Boolean))];
  $('dl-en').innerHTML=uniq(battles.map(x=>x.enemy)).map(v=>`<option value="${esc(v)}">`).join('');
  $('dl-g').innerHTML=uniq(battles.map(x=>x.guild)).map(v=>`<option value="${esc(v)}">`).join('');
  $('e-del').style.display=b?'block':'none';
  $('e-next').style.display=b?'none':'block';
  renderEd();
  $('ed').classList.add('on');
}
function renderEd(){
  document.querySelectorAll('#e-type button').forEach(x=>{
    const on=x.dataset.t===ed.type,c=TY[x.dataset.t].c;
    x.style.background=on?c:'none';x.style.color=on?'#0f1218':'var(--dim)';x.style.borderColor=on?c:'var(--line)';
  });
  document.querySelectorAll('#e-wl button').forEach(x=>{
    const isW=x.dataset.w==='1',on=ed.win===isW,c=isW?'var(--win)':'var(--loss)';
    x.style.background=on?c:'none';x.style.color=on?'#0f1218':'var(--dim)';x.style.borderColor=on?c:'var(--line)';
  });
  renderEdSlots();updateDiff();
}
function renderEdSlots(){
  if(!ed)return;
  ['my','en'].forEach(t=>{
    $('s-'+t).innerHTML=ed[t].map((id,i)=>`<button type="button" class="slot ${id?'':'empty'}" data-t="${t}" data-i="${i}"><small>${i+1}</small>${id?esc(hn(id)):'Tap to pick hero'}</button>`).join('');
  });
}
function updateDiff(){
  const a=num($('e-ms').value),b=num($('e-es').value),el=$('e-diff');
  if(a==null||b==null){el.textContent='';return}
  const d=a-b;
  el.style.color=d>=0?'var(--win)':'var(--loss)';
  el.textContent='Difference: '+(d>0?'+':d<0?'−':'')+fmt(d);
}
$('e-ms').oninput=updateDiff;$('e-es').oninput=updateDiff;
$('e-date').onchange=()=>{if(DATE_RE.test($('e-date').value))ed.date=$('e-date').value};
$('e-type').onclick=e=>{const b=e.target.closest('button');if(b){ed.type=b.dataset.t;renderEd()}};
$('e-wl').onclick=e=>{const b=e.target.closest('button');if(b){const w=b.dataset.w==='1';ed.win=ed.win===w?null:w;renderEd()}};
$('s-my').onclick=$('s-en').onclick=e=>{const b=e.target.closest('.slot');if(b)openPk(b.dataset.t,+b.dataset.i)};
$('e-cancel').onclick=()=>{$('ed').classList.remove('on');ed=null};
function saveEd(next){
  const enemy=$('e-en').value.trim();
  if(!enemy){alert('Enter the enemy player name.');return}
  if(ed.my.some(x=>!x)||ed.en.some(x=>!x)){alert('Pick all 5 heroes for both teams.');return}
  if(ed.type!=='training'&&ed.win===null){alert('Mark Win or Loss.');return}
  const old=ed.id&&battles.find(x=>x.id===ed.id);
  const rec={id:ed.id||uid(),type:ed.type,date:DATE_RE.test($('e-date').value)?$('e-date').value:today(),win:ed.win,
    me:$('e-me').value.trim()||me,enemy,guild:$('e-g').value.trim(),my:ed.my.slice(),en:ed.en.slice(),
    myScore:num($('e-ms').value),enScore:num($('e-es').value),created:old?old.created:Date.now()};
  if(old)battles[battles.indexOf(old)]=rec;else battles.push(rec);
  bump();save();
  $('ed').classList.remove('on');
  ed=null;render();
  if(next){openEd(null,{type:rec.type,date:rec.date,me:rec.me,enemy:rec.enemy,guild:rec.guild});toast('Saved. Now the next enemy team.')}
}
$('e-save').onclick=()=>saveEd(false);
$('e-next').onclick=()=>saveEd(true);
$('e-del').onclick=()=>{
  const s=snap();
  battles=battles.filter(x=>x.id!==ed.id);
  bump();save();$('ed').classList.remove('on');ed=null;render();toast('Battle deleted',s);
};

/* ---------- hero picker ---------- */
function openPk(team,idx){
  pk={team,idx};S.p.q='';S.p.l='';$('pq').value='';
  $('pk').classList.add('on');renderPk();
}
function renderPk(){
  const a=ed[pk.team];
  $('pk-t').textContent=(pk.team==='my'?'Your team':'Enemy team')+' · pick in order';
  $('pk-slots').innerHTML=a.map((id,i)=>`<button type="button" class="slot ${i===pk.idx?'act':''} ${id?'':'empty'}" data-i="${i}"><small>${i+1}</small>${id?esc(hn(id)):'—'}</button>`).join('');
  renderBrowse('p');
}
$('pk-slots').onclick=e=>{const b=e.target.closest('.slot');if(b){pk.idx=+b.dataset.i;renderPk()}};
function pickHero(id){
  const a=ed[pk.team],ex=a.indexOf(id);
  if(ex>=0&&ex!==pk.idx){toast('Already in this team');return}
  a[pk.idx]=id;
  const nx=a.findIndex(x=>!x);
  if(nx<0){closePk();return}
  pk.idx=nx;renderPk();renderEdSlots();
}
function closePk(){$('pk').classList.remove('on');pk=null;renderEdSlots()}
$('pk-done').onclick=closePk;
$('pk-clear').onclick=()=>{ed[pk.team][pk.idx]=null;renderPk();renderEdSlots()};
$('pk-new').onclick=()=>openHero(null,{pk:true,name:S.p.q});

/* ---------- settings, backup ---------- */
$('gear').onclick=()=>{$('st-me').value=me;$('st').classList.add('on')};
$('st-close').onclick=()=>$('st').classList.remove('on');
$('st-save').onclick=()=>{const v=$('st-me').value.trim();if(v){me=v;save();toast('Name saved',null,2500)}};
$('st-exp').onclick=async()=>{
  const name='synex-'+today()+'.json';
  const file=new File([JSON.stringify({version:1,battles,heroes,factions,me},null,2)],name,{type:'application/json'});
  try{
    if(navigator.canShare&&navigator.canShare({files:[file]}))await navigator.share({files:[file],title:'Gaben Synex backup'});
    else{const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click()}
    L.setItem(K.c,0);banner();
  }catch(e){}
};
$('st-imp').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const d=JSON.parse(await f.text());
    if(!d||!Array.isArray(d.heroes)||!Array.isArray(d.battles))throw 0;
    const hs=d.heroes.filter(h=>h&&h.id&&h.name).map(h=>({id:String(h.id),name:String(h.name),faction:String(h.faction||'')}));
    const ids=new Set(hs.map(h=>h.id));
    const fix=a=>{const r=blank();a.slice(0,5).forEach((x,i)=>{r[i]=ids.has(String(x))?String(x):null});return r};
    const n=v=>(v==null||!isFinite(Number(v)))?null:Number(v);
    const bs=d.battles.filter(b=>b&&TY[b.type]&&DATE_RE.test(b.date||'')&&Array.isArray(b.my)&&Array.isArray(b.en)).map(b=>({
      id:String(b.id||uid()),type:b.type,date:b.date,win:typeof b.win==='boolean'?b.win:null,me:String(b.me||''),
      enemy:String(b.enemy||''),guild:String(b.guild||''),my:fix(b.my),en:fix(b.en),myScore:n(b.myScore),enScore:n(b.enScore),created:+b.created||Date.now()}));
    if(!confirm('Replace ALL current data with this backup?\n'+bs.length+' battles, '+hs.length+' heroes.'))return;
    const s=snap();
    const fc={};
    Object.keys(d.factions||{}).forEach(k=>{fc[k]=/^#[0-9a-f]{6}$/i.test(d.factions[k])?d.factions[k]:PAL[0]});
    hs.forEach(h=>{if(h.faction&&!fc[h.faction])fc[h.faction]=PAL[Object.keys(fc).length%PAL.length]});
    heroes=hs;battles=bs;factions=fc;if(d.me)me=String(d.me);
    L.setItem(K.c,0);save();$('st').classList.remove('on');render();toast('Backup restored',s,12000);
  }catch(err){alert('Invalid file.')}
  e.target.value='';
};

/* ---------- start ---------- */
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
setTab('battles');
