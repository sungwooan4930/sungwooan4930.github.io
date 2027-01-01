import {$,el,localGet,localPut,notify} from './ui.js'
const all=JSON.parse($('catalog').textContent)
const saves=()=>new Set(localGet('favorites',[]))
function paintSaves(){
  const ids=saves()
  for(const b of document.querySelectorAll('[data-save]')){
    const yes=ids.has(b.dataset.save)
    b.setAttribute('aria-pressed',String(yes))
    b.title=yes?'보관함에서 빼기':'보관함에 추가'
    b.ariaLabel=(all.find(o=>o.id===b.dataset.save)?.title??'')+' '+b.title
  }
  for(const span of document.querySelectorAll('[data-total]'))span.textContent=ids.size||''
}
paintSaves()
function normalize(x){return x.normalize('NFC').toLowerCase().replace(/[\s·,.\-]/gu,'')}
function match(tool,query){return normalize([tool.title,tool.desc,tool.keywords,tool.tag,tool.siteName].join(' ')).includes(normalize(query))}
function filter(){
  if(!$('finder'))return
  const saved=saves()
  const active=document.querySelector('.filter[aria-pressed="true"]')?.dataset.filter??'all'
  const q=$('finder').value
  let n=0
  document.querySelectorAll('#results [data-card]').forEach(card=>{
    const tool=all.find(t=>t.id===card.dataset.card)
    const on=(active==='all'||tool.site===active||(active==='saved'&&saved.has(tool.id)))&&match(tool,q)
    card.hidden=!on
    if(on)n++
  })
  $('empty').hidden=!!n
  $('empty-title').textContent=active==='saved'&&!saved.size?'보관함이 비어 있어요.':'검색 결과가 없어요.'
  $('empty-hint').textContent=active==='saved'&&!saved.size?'자주 쓰는 도구의 책갈피를 눌러 이 브라우저에 보관하세요.':'다른 검색어나 분류로 찾아보세요.'
  $('result-count').textContent=n+'개'
  $('clear').hidden=!q
}
function choose(key){
  for(const b of document.querySelectorAll('.filter'))b.setAttribute('aria-pressed',String(b.dataset.filter===key))
  filter()
}
document.addEventListener('click',e=>{
  const save=e.target.closest('[data-save]')
  if(save){
    const set=saves(), id=save.dataset.save
    set.has(id)?set.delete(id):set.add(id)
    if(!localPut('favorites',[...set]))return notify('브라우저에서 저장을 허용하지 않았어요.')
    notify(set.has(id)?'이 브라우저의 보관함에 추가했어요.':'보관함에서 뺐어요.')
    paintSaves();filter()
  }
  const f=e.target.closest('[data-filter]')
  if(f)choose(f.dataset.filter)
  if(e.target.closest('[data-dismiss]'))e.target.closest('dialog').close()
})
window.addEventListener('storage',()=>{paintSaves();filter()})
const dialog=$('search-dialog'),query=$('search-query'),hits=$('hits')
function search(onlySaved=false){
  hits.replaceChildren()
  const ids=saves()
  const results=all.filter(t=>(!onlySaved||ids.has(t.id))&&match(t,query.value))
  for(const t of results){
    const link=el('a','search-link')
    link.href=t.url
    link.append(el('b','',t.title),el('small','',t.siteName))
    hits.append(link)
  }
  if(!results.length)hits.append(el('p','quiet',onlySaved?'도구의 책갈피를 눌러 여기에 추가하세요.':'다른 검색어를 입력하세요.'))
}
function openSearch(saved=false){
  query.value=''
  $('search-label').textContent=saved?'내 보관함':'전체 검색'
  dialog.dataset.mode=saved?'saved':'all'
  search(saved);dialog.showModal();query.focus()
}
$('search-open').onclick=()=>openSearch()
$('saved-open').onclick=()=>openSearch(true)
query.oninput=()=>search(dialog.dataset.mode==='saved')
query.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)hits.querySelector('a')?.click()}
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();openSearch()}
})
if($('finder')){
  $('finder').oninput=filter
  $('clear').onclick=()=>{$('finder').value='';$('finder').focus();filter()}
  $('reset-filter').onclick=()=>{$('finder').value='';choose('all')}
  filter()
}
if($('forget'))$('forget').onclick=()=>{
  try{
    for(const k of ['favorites','best:color','best:memory','best:reflex','lights-daily','stroll-daily'])localStorage.removeItem('hankan:'+k)
    paintSaves();notify('이 브라우저에서 책갈피와 게임 기록을 지웠어요.')
  }catch{notify('이 브라우저에서 저장소에 접근할 수 없어요.')}
}
for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{
  if(e.target!==d)return
  const r=d.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
})
