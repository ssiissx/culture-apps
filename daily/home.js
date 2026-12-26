'use strict';
const $ = s => document.querySelector(s);
const nav = $('nav');
const apps = new Map([...nav.children].map(a => [a.pathname.split('/')[1], a]));
const label = id => apps.get(id).querySelector('strong').textContent;
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem('daily.'+key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem('daily.'+key, JSON.stringify(value)); }
  catch { $('#message').textContent = '기기 저장 공간을 확인해 주세요.'; }
}
function ids(key) {
  const values = read(key, []);
  return Array.isArray(values) ? values.filter(id => apps.has(id)) : [];
}
let order = [...new Set([...ids('order'), ...apps.keys()])];
let recent = ids('recent');
let editing = false;
let theme = read('theme', 'auto');
const media = matchMedia('(prefers-color-scheme: dark)');
function appearance(){
  const dark = theme === 'dark' || (theme === 'auto' && media.matches);
  document.documentElement.classList.toggle('dark', dark);
  $('#theme').textContent = ({auto:'자동',light:'밝게',dark:'어둡게'})[theme];
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}
media.addEventListener('change', appearance);
$('#theme').onclick = () => {
  theme = theme === 'auto' ? 'dark' : theme === 'dark' ? 'light' : 'auto';
  save('theme',theme);
  appearance();
};
appearance();
function button(text, action) {
  const b = document.createElement('button');
  b.textContent = text;
  b.onclick = action;
  return b;
}
function render(){
  $('time').textContent = new Date().toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'long'});
  $('#recent').replaceChildren();
  if (recent.length && !editing) $('#recent').append('최근', ...recent.map(id=>button(label(id),()=>openApp(id))));
  nav.classList.toggle('editing',editing);
  $('#edit').textContent = editing ? '완료' : '순서 편집';
  $('#edit').setAttribute('aria-pressed',editing);
  nav.replaceChildren(...order.map((id,i)=>{
    const a = apps.get(id).cloneNode(true);
    if (!editing) {
      a.onclick = e=>{e.preventDefault();openApp(id)};
      return a;
    }
    a.removeAttribute('href');
    for(const delta of [-1,1]){
      const j = i + delta;
      const b = button(delta < 0 ? '↑':'↓',()=>{
        [order[i],order[j]]=[order[j],order[i]];
        save('order',order);
        render();
        nav.children[j].querySelector('button:enabled').focus();
      });
      b.disabled = !order[j];
      b.setAttribute('aria-label',label(id)+(delta < 0 ? ' 위로':' 아래로'));
      a.append(b);
    }
    return a;
  }));
}
$('#edit').onclick = ()=>{editing=!editing;render()};
let scrollYHome = 0;
function openApp(id){
  scrollYHome = scrollY;
  recent = [id,...recent.filter(x=>x!==id)].slice(0,3);
  save('recent',recent);
  $('main').hidden=true;
  $('#reader').hidden=false;
  $('#caption').textContent=label(id);
  const frame=document.createElement('iframe');
  frame.title=label(id);
  frame.allow='web-share; clipboard-write';
  frame.src=apps.get(id).pathname;
  if (id==='thought-constellation' && location.hostname==='localhost') frame.src+='?sw';
  frame.onload=()=>{
    try {
      const doc=frame.contentDocument;
      if (!doc) return;
      if (theme !== 'auto' && ['culture-apps','thought-constellation'].includes(id)) {
        doc.documentElement.dataset.theme=theme;
      }
      doc.addEventListener('click', event=>{
        const link=event.target.closest('a[href]');
        if (link && /^https?:$/.test(link.protocol) && link.origin!==location.origin) {
          link.target='_blank';
          link.rel='noopener noreferrer';
        }
      },true);
      const hide=doc.createElement('style');
      hide.textContent='.install,.daily-export{display:none!important}';
      doc.head.append(hide);
    } catch {}
  };
  $('#screen').replaceChildren(frame);
  $('#reload').onclick=()=>{
    try { frame.contentWindow.location.reload(); } catch {frame.src=apps.get(id).pathname}
  };
  $('#back').focus();
}
$('#back').onclick=()=>{
  $('#screen').replaceChildren();
  $('#reload').onclick=null;
  $('#reader').hidden=true;
  $('main').hidden=false;
  render();
  window.scrollTo(0,scrollYHome);
};
render();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(()=>$('#message').textContent='오프라인 홈 저장에 실패했어요.');
  for (const app of ['morning-news','benefit-radar']) {
    navigator.serviceWorker.register('/'+app+'/offline.js').catch(()=>console.warn(app,'오프라인 저장 불가'));
  }
}

const allowed = new Set(["pg.read", "pg.check", "tc.fav", "tc.recent", "br.fav", "br.done", "codi.mine", "codi.favs", "korea:read", "korea:fav", "sangsik:read", "sangsik:fav", "japan:read", "japan:fav"]);
const colors = new Set(["white", "ivory", "cream", "oatmeal", "beige", "camel", "tan", "brown", "dbrown", "khaki", "olive", "sage", "forest", "mint", "black", "charcoal", "gray", "mgray", "lgray", "navy", "indigo", "ldenim", "sky", "cobalt", "burgundy", "red", "pink", "lavender", "mustard", "orange", "gold", "silver"]);
function validate(key, value){
  if (key !== 'codi.mine') {
    if (typeof value !== 'string' || !/^[a-zA-Z0-9_.:-]{1,160}$/.test(value) ||
        Object.hasOwn(Object.prototype, value)) throw Error();
    return value;
  }
  if (!value || typeof value.id !== 'string' || !/^my-[a-z0-9]+$/.test(value.id) ||
      typeof value.n !== 'string' || !/^내 조합 [0-9]+$/.test(value.n)) throw Error();
  const part = (pair, name) => {
    if (!Array.isArray(pair) || !colors.has(pair[0])) throw Error();
    return [pair[0], name];
  };
  const coat = Number(value.coat === 1), short = Number(value.short === 1);
  return {id:value.id,n:value.n,custom:true,coat,short,a:[],
    o:value.o ? part(value.o,coat?'코트':'자켓') : null,
    tp:part(value.tp,short?'반팔 상의':'상의'),b:part(value.b,'하의'),sh:part(value.sh,'신발')};
}
$('#bring').onclick = ()=>$('#file').click();
$('#file').onchange = async event=>{
  const file = event.target.files[0];
  if (!file) return;
  event.target.value='';
  const status=$('#message');
  try {
    if(file.size>5000000) throw Error();
    const backup=JSON.parse(await file.text());
    if(backup.app==='shopping-list-v2'){
      status.textContent='쇼핑 리스트 → 구매 기록 → 목록과 구매 기록 백업에서 가져오세요.';
      return;
    }
    if(backup.format!=='daily-records-1'||!Object.keys(backup.data).length) throw Error();
    const updates=[];
    let count=0;
    for(const [key,values] of Object.entries(backup.data)){
      if(!allowed.has(key)||!Array.isArray(values)) throw Error();
      const raw=localStorage.getItem(key);
      const before=JSON.parse(raw ?? '[]');
      if (!Array.isArray(before)) throw Error();
      const identity=item=>key==='codi.mine'?item.id:item;
      const seen=new Set(before.map(identity));
      const next=before.slice();
      for(const item of values){
        const clean=validate(key,item);
        if(seen.has(identity(clean)) || (key==='tc.recent' && next.length>=12)) continue;
        next.push(clean);
        seen.add(identity(clean));
        count++;
      }
      if(next.length>before.length) updates.push({key,raw,next});
    }
    if(!count){status.textContent='추가할 새 기록이 없어요.';return}
    if(!confirm('기존 기록을 유지하고 '+count+'건을 추가할까요?'))return;
    const applied=[];
    try{
      for(const change of updates){
        if(localStorage.getItem(change.key)!==change.raw) throw Error();
        localStorage.setItem(change.key,JSON.stringify(change.next));
        applied.push(change);
      }
      status.textContent=count+'건을 추가했어요. 해당 앱을 열어 기록을 확인해 주세요.';
    } catch {
      for(const {key,raw} of applied){
        if(raw===null) localStorage.removeItem(key);
        else localStorage.setItem(key,raw);
      }
      status.textContent='기록을 저장하지 못했어요. 저장 공간을 확인하고 다시 시도하세요.';
    }
  } catch {status.textContent='기존 앱에서 내보낸 기록 파일인지 확인해 주세요.'}
};

function networkState(){
  $('#network').hidden=navigator.onLine;
}
window.addEventListener('online',networkState);
window.addEventListener('offline',networkState);
networkState();
