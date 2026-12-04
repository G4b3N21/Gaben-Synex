const $=i=>document.getElementById(i),L=localStorage;
const K={b:'synex_battles',h:'synex_heroes',f:'synex_factions',me:'synex_me',c:'synex_changes',p:'synex_presets',s:'synex_settings'};
const TY={local:{n:'Local',c:'#2dd4bf'},global:{n:'Global',c:'#ff8a1f'},training:{n:'Training',c:'#7c93b0'}};
const PAL=['#f87171','#4da3ff','#34d399','#facc15','#f472b6','#2dd4bf','#ff8a1f','#9ca3af','#a78bfa'];
const ld=(k,f)=>{try{const v=JSON.parse(L.getItem(k));return v==null?f:v}catch(e){return f}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const p2=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const today=()=>iso(new Date());
const fmt=n=>String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'\u00A0');
const num=s=>{s=String(s==null?'':s).replace(/\s/g,'').replace(',','.');if(s==='')return null;const x=Number(s);return isFinite(x)?x:null};
const DATE_RE=/^\d{4}-\d{2}-\d{2}$/;
/* week starts on Monday */
const wk=ds=>{const [y,m,d]=ds.split('-').map(Number);const t=new Date(y,m-1,d);t.setDate(t.getDate()-(t.getDay()+6)%7);return iso(t)};
const wkLabel=k=>{const [y,m,d]=k.split('-').map(Number);const o={month:'short',day:'numeric'};if(y!==new Date().getFullYear())o.year='numeric';return new Date(y,m-1,d).toLocaleDateString('en-US',o)};

let battles=ld(K.b,[]),heroes=ld(K.h,[]),factions=ld(K.f,{}),me=L.getItem(K.me)||'Gaben';
let presets=ld(K.p,{my:[],en:[]}),cfg=ld(K.s,{auto:true});
if(!Array.isArray(battles))battles=[];if(!Array.isArray(heroes))heroes=[];
if(!factions||typeof factions!=='object'||Array.isArray(factions))factions={};
if(!presets||typeof presets!=='object')presets={my:[],en:[]};
if(!Array.isArray(presets.my))presets.my=[];if(!Array.isArray(presets.en))presets.en=[];
if(!cfg||typeof cfg.auto!=='boolean')cfg={auto:true};
let tab='battles',typeF='',sub='opp',view='week';
let lastCur=wk(today());const openW=new Set([lastCur]);
const S={h:{q:'',f:'',l:''},p:{q:'',f:'',l:''}};

const H=id=>heroes.find(h=>h.id===id);
const hn=id=>{const h=H(id);return h?h.name:'?'};
function save(){
  L.setItem(K.b,JSON.stringify(battles));L.setItem(K.h,JSON.stringify(heroes));
  L.setItem(K.f,JSON.stringify(factions));L.setItem(K.me,me);
  L.setItem(K.p,JSON.stringify(presets));L.setItem(K.s,JSON.stringify(cfg));
}

/* ---------- backup counter, undo ---------- */
function bump(){L.setItem(K.c,(+L.getItem(K.c)||0)+1)}
function banner(){
  const n=+L.getItem(K.c)||0,b=$('banner');
  if(n>=5){b.style.display='block';b.textContent=n+' changes since your last backup. Time to export! (⚙ → Export)'}
  else b.style.display='none';
}
let undoSnap=null,tt=null;
const snap=()=>JSON.stringify({battles,heroes,factions,me,presets,cfg});
function toast(msg,s,ms){
  undoSnap=s||null;$('tmsg').textContent=msg;
  $('tundo').style.display=s?'block':'none';
  $('toast').classList.add('on');
  clearTimeout(tt);tt=setTimeout(()=>{$('toast').classList.remove('on');undoSnap=null},ms||7000);
}
$('tundo').onclick=()=>{
  if(undoSnap){try{
    const o=JSON.parse(undoSnap);battles=o.battles;heroes=o.heroes;factions=o.factions;me=o.me;
    if(o.presets)presets=o.presets;if(o.cfg)cfg=o.cfg;
    save();render();if($('st').classList.contains('on'))renderSt();
  }catch(e){}}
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
  const q=norm($('q').value.trim()),cur=wk(today());
  document.querySelectorAll('#vf .chip').forEach(c=>c.classList.toggle('on',c.dataset.v===view));
  document.querySelectorAll('#tf .chip').forEach(c=>c.classList.toggle('on',c.dataset.ty===typeF));
  $('vf').style.display=q?'none':'flex';
  const sorted=battles
    .filter(b=>(!typeF||b.type===typeF)&&(!q||norm([TY[b.type].n,b.me,b.enemy,b.guild,...b.my.map(hn),...b.en.map(hn)].join(' ')).includes(q)))
    .sort((a,b)=>b.date.localeCompare(a.date)||(b.created||0)-(a.created||0));
  let h='',empty='',lbl='',sum='';
  if(q){
    h=sorted.map(card).join('');
    empty=sorted.length?'':'No matches.';
  }else if(view==='week'){
    const wb=battles.filter(b=>wk(b.date)===cur);
    const c=t=>{const a=wb.filter(b=>b.type===t),w=a.filter(b=>b.win===true).length,l=a.filter(b=>b.win===false).length;return a.length+(w+l?' · '+w+'W '+l+'L':'')};
    lbl='Week of '+wkLabel(cur);
    sum=`<div>Local<b>${c('local')}</b></div><div>Global<b>${c('global')}</b></div><div>Training<b>${c('training')}</b></div>`;
    const list=sorted.filter(b=>wk(b.date)===cur);
    h=list.map(card).join('');
    empty=list.length?'':'No battles this week yet. Tap + Battle, or switch to All.';
  }else{
    const g=new Map();
    sorted.forEach(b=>{const k=wk(b.date);if(!g.has(k))g.set(k,[]);g.get(k).push(b)});
    g.forEach((a,k)=>{
      const o=openW.has(k);
      h+=`<button class="hd" data-w="${k}"><b>Week of ${wkLabel(k)}</b><span>${a.length} ${a.length>1?'battles':'battle'} ${o?'▾':'▸'}</span></button>`+(o?a.map(card).join(''):'');
    });
    empty=sorted.length?'':(battles.length?'No matches.':'No battles yet. Tap + Battle.');
  }
  $('wlbl').textContent=lbl;$('wsum').innerHTML=sum;
  $('list').innerHTML=h;$('empty').textContent=empty;
}
$('q').oninput=renderBattles;
$('vf').onclick=e=>{const c=e.target.closest('.chip');if(c){view=c.dataset.v;renderBattles()}};
$('tf').onclick=e=>{const c=e.target.closest('.chip');if(c){typeF=c.dataset.ty;renderBattles()}};
$('list').onclick=e=>{
  const hd=e.target.closest('.hd');
  if(hd){const k=hd.dataset.w;openW.has(k)?openW.delete(k):openW.add(k);renderBattles();return}
  const c=e.target.closest('.bt');if(c)openEd(c.dataset.id);
};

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
  const list=heroes.filter(h=>(!s.f||h.faction===s.f)&&(!s.l||norm(h.name).charAt(0).toUpperCase()===s.l)&&(!q||norm(h.name+' '+h.faction+' '+(h.note||'')).includes(q)))
    .sort((a,b)=>a.name.localeCompare(b.name));
  const used=pre==='p'&&pk?ed[pk.team]:[];
  $(pre+'list').innerHTML=list.length?list.map(h=>`<div class="hi ${used.includes(h.id)?'used':''}" data-id="${esc(h.id)}"><i class="dot" style="background:${factions[h.faction]||'#6b7280'}"></i><div class="hm"><b>${esc(h.name)}</b>${h.note?`<span class="nt">${esc(h.note)}</span>`:''}</div><small>${esc(h.faction)}</small></div>`).join('')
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
  $('he-note').value=h?(h.note||''):'';
  hc.color=factions[$('he-f').value.trim()]||PAL[Object.keys(factions).length%PAL.length];
  renderSw();
  $('he-del').style.display=h?'block':'none';
  $('he').classList.add('on');
}
$('he-cancel').onclick=()=>$('he').classList.remove('on');
$('he-save').onclick=()=>{
  const name=$('he-n').value.trim(),f=$('he-f').value.trim(),note=$('he-note').value.trim();
  if(!name){alert('Enter a hero name.');return}
  if(heroes.some(h=>h.id!==hc.id&&h.name.toLowerCase()===name.toLowerCase())){alert('A hero with this name already exists.');return}
  if(f)factions[f]=hc.color;
  let id=hc.id;
  if(id){const h=H(id);h.name=name;h.faction=f;h.note=note}
  else{id=uid();heroes.push({id,name,faction:f,note})}
  bump();save();$('he').classList.remove('on');
  if(hc.pk&&!hc.id)pickHero(id);else{render();if(pk)renderPk()}
  renderEdSlots();
};
$('he-del').onclick=()=>{
  const nb=battles.filter(b=>b.my.includes(hc.id)||b.en.includes(hc.id)).length;
  const np=presets.my.concat(presets.en).filter(p=>p.ids.includes(hc.id)).length;
  if(nb||np){alert('This hero is used in '+nb+' battle(s) and '+np+' preset(s), so it cannot be deleted. Rename it instead.');return}
  const s=snap();
  heroes=heroes.filter(h=>h.id!==hc.id);
  bump();save();$('he').classList.remove('on');render();toast('Hero deleted',s);
};

/* ---------- battle editor ---------- */
let ed=null,pk=null;
const blank=()=>[null,null,null,null,null];
function lastMy(){
  const b=battles.slice().sort((a,c)=>(c.created||0)-(a.created||0)).find(x=>x.my.length===5&&x.my.every(id=>id&&H(id)));
  return b?b.my.slice():null;
}
function openEd(id,seed){
  const b=id&&battles.find(x=>x.id===id);
  seed=seed||{};
  let my=blank();
  if(!b&&cfg.auto){const l=lastMy();if(l)my=l}
  ed=b?{id:b.id,type:b.type,date:b.date,win:b.win,my:b.my.slice(),en:b.en.slice()}
      :{id:null,type:seed.type||'local',date:seed.date||today(),win:null,my,en:blank()};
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
  renderEd();updHist();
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
/* earlier battles against this player / guild */
function updHist(){
  const el=$('e-hist');
  if(!ed){el.innerHTML='';return}
  const en=norm($('e-en').value.trim()),g=norm($('e-g').value.trim());
  const others=battles.filter(b=>b.id!==ed.id);
  let m=[],lab='',byG=false;
  if(en){m=others.filter(b=>norm(b.enemy)===en);lab=$('e-en').value.trim()}
  if(!m.length&&g){m=others.filter(b=>norm(b.guild)===g);lab='Guild '+$('e-g').value.trim();byG=true}
  if(!m.length){el.innerHTML='';return}
  m.sort((a,b)=>b.date.localeCompare(a.date)||(b.created||0)-(a.created||0));
  const real=m.filter(b=>b.type!=='training'&&typeof b.win==='boolean');
  const w=real.filter(b=>b.win).length;
  el.innerHTML=`<div class="hh">${esc(lab)} · ${m.length} earlier ${m.length>1?'battles':'battle'}${real.length?' · '+w+'W '+(real.length-w)+'L':''}</div>`+
    m.slice(0,3).map(b=>{
      const r=b.win===true?' · Win':b.win===false?' · Loss':'';
      return `<div class="hl">${b.date} · ${TY[b.type].n}${r}${byG?' · '+esc(b.enemy):''}<br>Defense: ${teamLine(b.en)}${b.enScore!=null?' · '+fmt(b.enScore):''}</div>`;
    }).join('');
}
$('e-en').oninput=updHist;$('e-g').oninput=updHist;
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
  openW.add(wk(rec.date));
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

/* ---------- presets ---------- */
let psTeam=null;
$('ed').addEventListener('click',e=>{
  const b=e.target.closest('.pr button');if(!b)return;
  if(b.dataset.a==='load')openPs(b.dataset.t);else savePreset(b.dataset.t);
});
function savePreset(t){
  const ids=ed[t];
  if(ids.some(x=>!x)){alert('Pick all 5 heroes first.');return}
  const raw=prompt('Preset name:');
  if(raw==null)return;
  const name=raw.trim();if(!name)return;
  const ex=presets[t].find(p=>p.name.toLowerCase()===name.toLowerCase());
  if(ex){
    if(!confirm('"'+ex.name+'" already exists. Overwrite it?'))return;
    ex.name=name;ex.ids=ids.slice();
  }else presets[t].push({id:uid(),name,ids:ids.slice()});
  bump();save();toast('Preset saved',null,2500);
}
function openPs(t){psTeam=t;renderPs();$('ps').classList.add('on')}
function renderPs(){
  const a=presets[psTeam].slice().sort((x,y)=>x.name.localeCompare(y.name));
  $('ps-t').textContent=psTeam==='my'?'Load one of your teams':'Load an enemy team';
  $('ps-list').innerHTML=a.length?a.map(p=>`<div class="hi" data-id="${esc(p.id)}"><div class="hm"><b>${esc(p.name)}</b><span class="nt w">${teamLine(p.ids)}</span></div></div>`).join('')
    :'<div class="msg">No presets yet. Fill a team, then tap Save as preset.</div>';
}
$('ps-list').onclick=e=>{
  const r=e.target.closest('.hi');if(!r||!ed)return;
  const p=presets[psTeam].find(x=>x.id===r.dataset.id);if(!p)return;
  ed[psTeam]=p.ids.slice();
  $('ps').classList.remove('on');renderEdSlots();toast('Loaded: '+p.name,null,2000);
};
$('ps-close').onclick=()=>$('ps').classList.remove('on');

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

/* ---------- settings, presets manager, backup ---------- */
function renderSt(){
  $('st-me').value=me;
  $('st-auto').textContent='Pre-fill my last team in new battles: '+(cfg.auto?'On':'Off');
  const rows=t=>presets[t].length?presets[t].map(p=>`<div class="hi"><div class="hm"><b>${esc(p.name)}</b><span class="nt w">${teamLine(p.ids)}</span></div><button class="sm" data-a="ren" data-t="${t}" data-id="${esc(p.id)}">Rename</button><button class="sm d" data-a="del" data-t="${t}" data-id="${esc(p.id)}">Delete</button></div>`).join('')
    :'<div class="msg" style="margin:10px 0">None yet.</div>';
  $('st-pm').innerHTML=rows('my');$('st-pe').innerHTML=rows('en');
}
$('gear').onclick=()=>{renderSt();$('st').classList.add('on')};
$('st-close').onclick=()=>$('st').classList.remove('on');
$('st-save').onclick=()=>{const v=$('st-me').value.trim();if(v){me=v;save();toast('Name saved',null,2500)}};
$('st-auto').onclick=()=>{cfg.auto=!cfg.auto;save();renderSt()};
$('st').addEventListener('click',e=>{
  const b=e.target.closest('.sm');if(!b)return;
  const t=b.dataset.t,p=presets[t].find(x=>x.id===b.dataset.id);if(!p)return;
  if(b.dataset.a==='ren'){
    const raw=prompt('Rename preset:',p.name);
    if(raw==null)return;const n=raw.trim();if(!n||n===p.name)return;
    if(presets[t].some(x=>x.id!==p.id&&x.name.toLowerCase()===n.toLowerCase())){alert('A preset with this name already exists.');return}
    p.name=n;bump();save();renderSt();
  }else{
    const s=snap();
    presets[t]=presets[t].filter(x=>x.id!==p.id);
    bump();save();renderSt();toast('Preset deleted',s);
  }
});
$('st-exp').onclick=async()=>{
  const name='synex-'+today()+'.json';
  const file=new File([JSON.stringify({version:2,battles,heroes,factions,me,presets,auto:cfg.auto},null,2)],name,{type:'application/json'});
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
    const hs=d.heroes.filter(h=>h&&h.id&&h.name).map(h=>({id:String(h.id),name:String(h.name),faction:String(h.faction||''),note:String(h.note||'')}));
    const ids=new Set(hs.map(h=>h.id));
    const fix=a=>{const r=blank();a.slice(0,5).forEach((x,i)=>{r[i]=ids.has(String(x))?String(x):null});return r};
    const n=v=>(v==null||!isFinite(Number(v)))?null:Number(v);
    const bs=d.battles.filter(b=>b&&TY[b.type]&&DATE_RE.test(b.date||'')&&Array.isArray(b.my)&&Array.isArray(b.en)).map(b=>({
      id:String(b.id||uid()),type:b.type,date:b.date,win:typeof b.win==='boolean'?b.win:null,me:String(b.me||''),
      enemy:String(b.enemy||''),guild:String(b.guild||''),my:fix(b.my),en:fix(b.en),myScore:n(b.myScore),enScore:n(b.enScore),created:+b.created||Date.now()}));
    const cp=a=>Array.isArray(a)?a.filter(p=>p&&p.name&&Array.isArray(p.ids)&&p.ids.length===5&&p.ids.every(x=>ids.has(String(x)))).map(p=>({id:String(p.id||uid()),name:String(p.name),ids:p.ids.map(String)})):[];
    const pr=d.presets||{};
    if(!confirm('Replace ALL current data with this backup?\n'+bs.length+' battles, '+hs.length+' heroes.'))return;
    const s=snap();
    const fc={};
    Object.keys(d.factions||{}).forEach(k=>{fc[k]=/^#[0-9a-f]{6}$/i.test(d.factions[k])?d.factions[k]:PAL[0]});
    hs.forEach(h=>{if(h.faction&&!fc[h.faction])fc[h.faction]=PAL[Object.keys(fc).length%PAL.length]});
    heroes=hs;battles=bs;factions=fc;presets={my:cp(pr.my),en:cp(pr.en)};
    if(d.me)me=String(d.me);if(typeof d.auto==='boolean')cfg.auto=d.auto;
    L.setItem(K.c,0);save();$('st').classList.remove('on');render();toast('Backup restored',s,12000);
  }catch(err){alert('Invalid file.')}
  e.target.value='';
};

/* ---------- start ---------- */
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)return;
  const c=wk(today());
  if(c!==lastCur){lastCur=c;openW.add(c)}
  render();
});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
setTab('battles');
