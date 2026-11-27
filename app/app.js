'use strict';
/* ===== Estado / armazenamento (localStorage) ===== */
const KEY='boxlog.v1';
const SEED_BODY=[
 {date:'2026-05-29',peso:75.1,gordura:5.7,massaGorda:4.3,massaLivre:70.8,cintura:81,quadril:97.5,braco:35.5,coxa:56},
 {date:'2026-07-10',peso:75.8,gordura:4.9,massaGorda:3.7,massaLivre:72.1,cintura:81,quadril:97,braco:36.5,coxa:56},
 {date:'2026-08-21',peso:74.5,gordura:6.7,massaGorda:5,massaLivre:69.5,cintura:81,quadril:95.5,braco:35,coxa:54.5},
 {date:'2026-10-03',peso:75.1,gordura:6.4,massaGorda:4.8,massaLivre:70.3,cintura:81.5,quadril:97,braco:35,coxa:55},
 {date:'2026-11-13',peso:80,gordura:5.6,massaGorda:4.4,massaLivre:75.6,cintura:84.5,quadril:98.5,braco:36.5,coxa:57.5}
].map(b=>({id:uid(),...b}));
const blank=()=>({profile:{name:'João Paulo Silva Lopes',photo:'',altura:175,email:''},workouts:[],results:[],lifts:[],cardio:[],body:SEED_BODY});
let S;
try{S=JSON.parse(localStorage.getItem(KEY))||blank()}catch(e){S=blank()}
function uid(){return Math.random().toString(36).slice(2,10)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){alert('Armazenamento cheio. Exporte um backup e remova fotos antigas.')}}
const $=(s,r=document)=>r.querySelector(s);
const today=()=>new Date().toISOString().slice(0,10);
const fd=d=>d?d.split('-').reverse().join('/'):'';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=v=>{const n=parseFloat(String(v).replace(',','.'));return isNaN(n)?null:n};

/* ===== Parser do texto do treino ===== */
const HEAD=/^(alongamento|aquecimento|warm.?up|core|recreativo|wod|tabata|strength|for[cç]a|skill|ginast|cardio|metcon|mobilidade|cool.?down|finisher|especial|prepara)/i;
function parseWorkout(raw){
  const lines=raw.replace(/\r/g,'').split('\n').map(l=>l.trim());
  const w={week:null,num:null,sections:[]};let cur=null;
  const push=()=>{if(cur&&(cur.title||cur.body.trim()))w.sections.push(cur);cur=null};
  for(const l of lines){
    let m;
    if((m=l.match(/^semana\s*(\d+)/i))){w.week=+m[1];continue}
    if((m=l.match(/^treino\s*(\d+)/i))){w.num=+m[1];continue}
    if(/^[—–\-_=]{3,}$/.test(l)){push();continue}
    if(!l){if(cur)cur.body+='\n';continue}
    if(HEAD.test(l)){push();cur={title:l,body:''};continue}
    if(!cur)cur={title:'',body:''};
    cur.body+=l+'\n';
  }
  push();
  w.sections.forEach(s=>{s.body=s.body.trim();s.isWod=/wod|amrap|for time|metcon/i.test(s.title+' '+s.body.slice(0,60))&&/wod/i.test(s.title)});
  if(!w.sections.some(s=>s.isWod)&&w.sections.length)w.sections[w.sections.length-1].isWod=true;
  return w;
}

/* ===== Util: 1RM, gráficos ===== */
const e1rm=(w,r)=>r<=1?w:w*(1+r/30);
function line(points,{unit='',h=140}={}){
  points=points.filter(p=>p.y!=null);
  if(points.length<2)return '<p class="m">Registre ao menos 2 pontos para ver o gráfico.</p>';
  const W=340,P=26,ys=points.map(p=>p.y),mn=Math.min(...ys),mx=Math.max(...ys),r=(mx-mn)||1;
  const X=i=>P+i*(W-2*P)/(points.length-1),Y=v=>h-18-((v-mn)/r)*(h-40);
  const d=points.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+','+Y(p.y).toFixed(1)).join(' ');
  return `<svg viewBox="0 0 ${W} ${h}" width="100%"><path d="${d}" fill="none" stroke="#ffd400" stroke-width="2.5"/>`+
   points.map((p,i)=>`<circle cx="${X(i)}" cy="${Y(p.y)}" r="3.5" fill="#ffd400"/><text x="${X(i)}" y="${Y(p.y)-8}" text-anchor="middle">${p.y}${unit}</text><text x="${X(i)}" y="${h-3}" text-anchor="middle">${p.x}</text>`).join('')+'</svg>';
}
function resizeImg(file,max=1000){return new Promise(res=>{const r=new FileReader();r.onload=()=>{const i=new Image();i.onload=()=>{const k=Math.min(1,max/Math.max(i.width,i.height));const c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.7))};i.src=r.result};r.readAsDataURL(file)})}

/* ===== Router ===== */
const view=$('#view');
const routes={home,treinos,treino,prs,cardio,corpo,perfil};
function route(){
  const [,name='home',arg]=(location.hash.slice(1)||'/').split('/');
  const fn=routes[name||'home']||home;
  document.querySelectorAll('#tabs a').forEach(a=>a.classList.toggle('on',a.dataset.t===(name==='treino'?'treinos':(name||'home'))));
  $('#who').textContent=S.profile.name.split(' ')[0];
  fn(arg);window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);

/* ===== Início ===== */
function home(){
  const last=S.body.slice().sort((a,b)=>a.date<b.date?1:-1)[0];
  const wk=S.workouts.slice().sort((a,b)=>a.date<b.date?1:-1)[0];
  const prs=S.lifts.filter(l=>l.pr).length;
  const month=today().slice(0,7);
  const done=S.results.filter(r=>r.date.startsWith(month)).length;
  view.innerHTML=`<h1>Fala, ${esc(S.profile.name.split(' ')[0])} 💪</h1>
  <div class="grid">
   <div class="card"><h2>Treinos no mês</h2><div class="big">${done}</div></div>
   <div class="card"><h2>PRs batidos</h2><div class="big">${prs}</div></div>
   <div class="card"><h2>Peso</h2><div class="big">${last?last.peso+' kg':'—'}</div><div class="m">${last?fd(last.date):''}</div></div>
   <div class="card"><h2>% Gordura</h2><div class="big">${last?.gordura??'—'}%</div></div>
  </div>
  <div class="card y"><h2>Último treino</h2>${wk?`<b>Semana ${wk.week??'-'} · Treino ${wk.num??'-'}</b> <span class="m">${fd(wk.date)}</span><br><a href="#/treino/${wk.id}"><button class="g" style="margin-top:8px">Abrir</button></a>`:'<p class="m">Nenhum treino ainda.</p>'}
   <a href="#/treinos"><button style="margin-top:8px">+ Lançar treino do dia</button></a></div>`;
}

/* ===== Treinos ===== */
function treinos(){
  const list=S.workouts.slice().sort((a,b)=>a.date<b.date?1:-1);
  view.innerHTML=`<h1>Treinos</h1>
  <div class="card y"><h2>Novo treino</h2>
   <label>Data</label><input type="date" id="wd" value="${today()}">
   <label>Cole o texto que o box mandou no grupo</label>
   <textarea id="wt" placeholder="Semana 48&#10;Treino 220&#10;Alongamento 5'&#10;..."></textarea>
   <label>Ou anexe a foto do treino (fica salva junto)</label>
   <input type="file" id="wi" accept="image/*">
   <p class="m">A leitura automática da foto exige um serviço de IA (próximo passo). Por enquanto, a foto fica anexada e você digita/cola o resumo.</p>
   <button id="wadd" class="full">Cadastrar treino</button></div>
  ${list.map(w=>{const r=S.results.find(r=>r.workoutId===w.id);return `<a href="#/treino/${w.id}" style="text-decoration:none;color:inherit"><div class="card"><div class="row"><b class="grow">Semana ${w.week??'-'} · Treino ${w.num??'-'}</b><span class="m">${fd(w.date)}</span></div>
   <div class="m">${w.sections.map(s=>esc(s.title)).join(' • ')}</div>${r?`<span class="tag">${esc(r.score||'feito')} ${r.rx||''}</span>`:'<span class="tag g">sem resultado</span>'}${r?.pr?' <span class="tag">PR</span>':''}</div></a>`}).join('')||'<p class="m">Nada lançado ainda.</p>'}`;
  $('#wadd').onclick=async()=>{
    const raw=$('#wt').value,f=$('#wi').files[0];
    if(!raw.trim()&&!f)return alert('Cole o texto ou anexe uma foto.');
    const p=parseWorkout(raw);
    const w={id:uid(),date:$('#wd').value||today(),raw,...p,image:f?await resizeImg(f):''};
    if(!w.sections.length)w.sections=[{title:'WOD',body:'(veja a foto)',isWod:true}];
    S.workouts.push(w);save();location.hash='#/treino/'+w.id;
  };
}
function treino(id){
  const w=S.workouts.find(x=>x.id===id);if(!w)return location.hash='#/treinos';
  const r=S.results.find(x=>x.workoutId===id)||{};
  view.innerHTML=`<h1>Semana ${w.week??'-'} · Treino ${w.num??'-'}</h1><div class="m">${fd(w.date)}</div>
  ${w.image?`<img class="wod" src="${w.image}">`:''}
  ${w.sections.map(s=>`<div class="sec"><b>${esc(s.title)||'Bloco'}</b> ${s.isWod?'<span class="tag">WOD</span>':''}<pre>${esc(s.body)}</pre></div>`).join('')}
  <div class="card y"><h2>Meu resultado</h2>
   <label>Tempo / rounds+reps / carga</label><input id="rs" value="${esc(r.score||'')}" placeholder="ex: 18:42  ou  7+12  ou  100kg">
   <label>Categoria</label><select id="rx">${['RX','Scaled','Iniciante','Avançado'].map(o=>`<option ${r.rx===o?'selected':''}>${o}</option>`).join('')}</select>
   <label>Observações (cargas usadas, sensações)</label><textarea id="rn" style="min-height:80px">${esc(r.notes||'')}</textarea>
   <label class="row" style="color:var(--t)"><input type="checkbox" id="rp" style="width:auto" ${r.pr?'checked':''}> Dia de PR 🏆</label>
   <div class="row" style="margin-top:10px"><button id="rsave" class="grow">Salvar resultado</button><button class="d" id="wdel">Excluir treino</button></div></div>`;
  $('#rsave').onclick=()=>{
    S.results=S.results.filter(x=>x.workoutId!==id);
    S.results.push({id:r.id||uid(),workoutId:id,date:w.date,score:$('#rs').value,rx:$('#rx').value,notes:$('#rn').value,pr:$('#rp').checked});
    save();location.hash='#/treinos';
  };
  $('#wdel').onclick=()=>{if(confirm('Excluir este treino?')){S.workouts=S.workouts.filter(x=>x.id!==id);S.results=S.results.filter(x=>x.workoutId!==id);save();location.hash='#/treinos'}};
}

/* ===== PRs / Cargas ===== */
const MOVS=['Back Squat','Front Squat','Deadlift','Clean','Snatch','Clean & Jerk','Shoulder Press','Push Press','Bench Press','Thruster','Overhead Squat'];
function prs(){
  const moves=[...new Set([...MOVS,...S.lifts.map(l=>l.movement)])];
  const best={};S.lifts.forEach(l=>{const e=e1rm(l.weight,l.reps);if(!best[l.movement]||e>best[l.movement].e)best[l.movement]={...l,e}});
  view.innerHTML=`<h1>Cargas & PRs</h1>
  <div class="card y"><h2>Registrar carga</h2>
   <label>Movimento</label><input id="lm" list="ml" placeholder="Back Squat"><datalist id="ml">${moves.map(m=>`<option>${esc(m)}`).join('')}</datalist>
   <div class="grid"><div><label>Carga (kg)</label><input id="lw" inputmode="decimal"></div><div><label>Repetições</label><input id="lr" inputmode="numeric" value="1"></div></div>
   <label>Data</label><input type="date" id="ld" value="${today()}">
   <button id="ladd" class="full" style="margin-top:10px">Salvar</button></div>
  <div class="card"><h2>Meus recordes</h2>${Object.values(best).sort((a,b)=>a.movement.localeCompare(b.movement)).map(b=>`<div class="row"><b class="grow">${esc(b.movement)}</b><span class="pr">${b.weight} kg × ${b.reps}</span><span class="m">1RM≈${b.e.toFixed(0)}</span></div>`).join('')||'<p class="m">Sem cargas ainda.</p>'}</div>
  ${Object.keys(best).map(m=>{const h=S.lifts.filter(l=>l.movement===m).sort((a,b)=>a.date<b.date?-1:1);return `<div class="card"><h2>${esc(m)}</h2>${line(h.map(l=>({x:fd(l.date).slice(0,5),y:+e1rm(l.weight,l.reps).toFixed(0)})),{unit:''})}
   <div class="scroll"><table>${h.slice().reverse().map(l=>`<tr><td>${fd(l.date)}</td><td>${l.weight} kg × ${l.reps}</td><td>${l.pr?'<span class="pr">PR 🏆</span>':''}</td><td><button class="d" data-del="${l.id}">x</button></td></tr>`).join('')}</table></div></div>`}).join('')}`;
  $('#ladd').onclick=()=>{
    const m=$('#lm').value.trim(),w=num($('#lw').value),r=parseInt($('#lr').value)||1;
    if(!m||!w)return alert('Informe movimento e carga.');
    const prev=S.lifts.filter(l=>l.movement===m).map(l=>e1rm(l.weight,l.reps));
    const pr=!prev.length||e1rm(w,r)>Math.max(...prev);
    S.lifts.push({id:uid(),movement:m,weight:w,reps:r,date:$('#ld').value,pr});save();
    if(pr)alert('NOVO PR! 🏆🔥');prs();
  };
  view.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{S.lifts=S.lifts.filter(l=>l.id!==b.dataset.del);save();prs()});
}

/* ===== Cardio ===== */
function cardio(){
  const list=S.cardio.slice().sort((a,b)=>a.date<b.date?1:-1);
  const pace=c=>c.km&&c.min?(c.min/c.km).toFixed(2).replace('.',':')+' /km':'';
  view.innerHTML=`<h1>Cardio</h1>
  <div class="card y"><h2>Registrar</h2>
   <label>Tipo</label><select id="ct">${['Corrida','Remo','Bike','Ski Erg','Natação','Outro'].map(o=>`<option>${o}</option>`).join('')}</select>
   <div class="grid"><div><label>Distância (km)</label><input id="ck" inputmode="decimal"></div><div><label>Tempo (min)</label><input id="cm" inputmode="decimal"></div></div>
   <label>Data</label><input type="date" id="cd" value="${today()}"><label>Observações</label><input id="cn">
   <button id="cadd" class="full" style="margin-top:10px">Salvar</button></div>
  ${line(list.slice().reverse().filter(c=>c.km&&c.min).map(c=>({x:fd(c.date).slice(0,5),y:+(c.min/c.km).toFixed(2)})),{unit:''})}
  <p class="m">Gráfico: ritmo médio (min/km) — quanto menor, melhor.</p>
  ${list.map(c=>`<div class="card"><div class="row"><b class="grow">${esc(c.type)}</b><span class="m">${fd(c.date)}</span><button class="d" data-del="${c.id}">x</button></div>${c.km??'-'} km · ${c.min??'-'} min · ${pace(c)}<div class="m">${esc(c.notes||'')}</div></div>`).join('')}`;
  $('#cadd').onclick=()=>{S.cardio.push({id:uid(),type:$('#ct').value,km:num($('#ck').value),min:num($('#cm').value),date:$('#cd').value,notes:$('#cn').value});save();cardio()};
  view.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{S.cardio=S.cardio.filter(c=>c.id!==b.dataset.del);save();cardio()});
}

/* ===== Corpo (nutricionista) ===== */
const BF=[['peso','Peso (kg)'],['gordura','% Gordura'],['massaGorda','Massa gorda (kg)'],['massaLivre','Massa livre (kg)'],['cintura','Cintura (cm)'],['quadril','Quadril (cm)'],['braco','Braço contraído (cm)'],['coxa','Coxa (cm)']];
function corpo(){
  const b=S.body.slice().sort((a,c)=>a.date<c.date?-1:1);
  view.innerHTML=`<h1>Corpo & Nutrição</h1>
  ${['peso','gordura','massaLivre','cintura'].map(k=>`<div class="card"><h2>${BF.find(x=>x[0]===k)[1]}</h2>${line(b.map(r=>({x:fd(r.date).slice(0,5),y:r[k]})))}</div>`).join('')}
  <div class="card"><h2>Histórico</h2><div class="scroll"><table><tr><th>Data</th>${BF.map(f=>`<th>${f[1].split(' (')[0]}</th>`).join('')}<th></th></tr>${b.slice().reverse().map(r=>`<tr><td>${fd(r.date)}</td>${BF.map(f=>`<td>${r[f[0]]??'-'}</td>`).join('')}<td><button class="d" data-del="${r.id}">x</button></td></tr>`).join('')}</table></div></div>
  <div class="card y"><h2>Nova avaliação</h2><label>Data</label><input type="date" id="bd" value="${today()}">
   <div class="grid">${BF.map(f=>`<div><label>${f[1]}</label><input id="b_${f[0]}" inputmode="decimal"></div>`).join('')}</div>
   <button id="badd" class="full" style="margin-top:10px">Salvar avaliação</button></div>`;
  $('#badd').onclick=()=>{const r={id:uid(),date:$('#bd').value};BF.forEach(f=>r[f[0]]=num($('#b_'+f[0]).value));S.body.push(r);save();corpo()};
  view.querySelectorAll('[data-del]').forEach(x=>x.onclick=()=>{S.body=S.body.filter(r=>r.id!==x.dataset.del);save();corpo()});
}

/* ===== Perfil / backup ===== */
function perfil(){
  const p=S.profile;
  view.innerHTML=`<h1>Perfil</h1><div class="card"><div class="row"><img class="avatar" id="av" src="${p.photo||'icon.svg'}"><div class="grow"><input type="file" id="pf" accept="image/*"></div></div>
   <label>Nome</label><input id="pn" value="${esc(p.name)}"><label>E-mail</label><input id="pe" value="${esc(p.email)}"><label>Altura (cm)</label><input id="ph" value="${p.altura}">
   <button id="ps" class="full" style="margin-top:10px">Salvar perfil</button></div>
  <div class="card"><h2>Login com Google</h2><p class="m">Ainda não ligado: os dados ficam salvos só neste aparelho. O próximo passo é conectar o Google (Firebase) para sincronizar entre celular e computador.</p></div>
  <div class="card"><h2>Backup</h2><div class="row"><button id="ex" class="g">Exportar dados</button><button id="im" class="g">Importar</button><input type="file" id="imf" accept=".json" hidden></div></div>`;
  $('#pf').onchange=async e=>{if(e.target.files[0]){p.photo=await resizeImg(e.target.files[0],300);$('#av').src=p.photo}};
  $('#ps').onclick=()=>{p.name=$('#pn').value||p.name;p.email=$('#pe').value;p.altura=$('#ph').value;save();route()};
  $('#ex').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='boxlog-backup-'+today()+'.json';a.click()};
  $('#im').onclick=()=>$('#imf').click();
  $('#imf').onchange=async e=>{try{S=JSON.parse(await e.target.files[0].text());save();alert('Importado!');route()}catch(x){alert('Arquivo inválido')}};
}

if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
route();
