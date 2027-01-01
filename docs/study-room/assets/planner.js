import {$,el,show,value,num,listen,buttons,stat,copy,notify} from './ui.js'
import {format,plusDay,seoulDay} from './core.js'
import {studyPlan} from './study-core.js'
const days=new Set([1,2,3,4,5]),off=new Set()
let printable=''
function render(){
  for(const b of $('week').children)b.setAttribute('aria-pressed',String(days.has(Number(b.dataset.value))))
  const start=value('begin'),exam=value('exam')
  $('off').min=start;$('off').max=$('exam').validity.valid?plusDay(exam,-1):'2200-12-31'
  $('off-list').replaceChildren(...[...off].sort().map(d=>{
    const b=el('button','chip',d+(d<start||d>=exam?' (기간 밖)':'')+' ×')
    b.ariaLabel=d+' 휴일 해제';b.onclick=()=>{off.delete(d);render()};return b
  }))
  let plan
  try{
    if(!$('begin').validity.valid||!$('exam').validity.valid)throw Error('1900년부터 2200년 사이의 날짜를 선택하세요.')
    plan=studyPlan({start,exam,first:num('first'),last:num('last'),review:num('review'),weekdays:[...days],skip:[...off]})
    $('error').hidden=true;$('copy').disabled=$('print').disabled=false
  }catch(e){
    show('error',e.message);$('error').hidden=false;show('load','계획을 확인하세요')
    $('copy').disabled=$('print').disabled=true
    $('plan-stats').replaceChildren();$('plan-rows').replaceChildren();return
  }
  const {rows,count,used,each,extra,spare,review}=plan
  const load=format(each)+(extra?'~'+format(each+1):'')+'쪽씩'
  show('load',load)
  $('plan-stats').replaceChildren(stat('총 '+format(count)+'쪽','진도 '+used+'일'),
    stat('복습 '+review+'일 · 여유 '+spare+'일','총 '+rows.length+'일'),
    stat('새 진도를 마치는 날',rows[used-1].iso))
  const lines=rows.map(r=>[r.iso+' ('+r.weekday+')',r.task])
  $('plan-rows').replaceChildren(...lines.map(pair=>stat(...pair)))
  printable=['공부 계획 · 시험 '+exam,'총 '+format(count)+'쪽 · 하루 '+load,...lines.map(pair=>pair.join('  '))].join('\n')
}
$('begin').value=seoulDay();$('exam').value=plusDay(value('begin'),14)
buttons('week',v=>{const d=Number(v);if(days.has(d))days.delete(d);else days.add(d);render()})
buttons('week-choice',key=>{
  days.clear()
  for(const d of (key==='all'?[0,1,2,3,4,5,6]:key==='end'?[0,6]:[1,2,3,4,5]))days.add(d)
  render()
})
listen('add-off',()=>{
  const d=value('off')
  if(!d||!$('off').validity.valid||!value('exam')||!value('begin'))return notify('첫 공부일부터 시험 전날 사이의 날짜를 고르세요.')
  if(off.has(d))return notify('이미 추가한 휴일이에요.')
  off.add(d);$('off').value='';render()
})
listen('print',()=>window.print())
listen('copy',()=>copy(printable))
$('work').addEventListener('input',e=>{if(e.target!==$('off'))render()});render()
