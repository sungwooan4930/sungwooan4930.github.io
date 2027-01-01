import {$,el,listen,buttons,copy,show,stat} from './ui.js'
import {seoulDay,rng,shuffled} from './core.js'
import {evaluateLine,typingSummary} from './study-core.js'

const bank=[
  ['창가에 작은 화분을 놓았다.','연필 끝이 종이를 스친다.','다음 정류장은 우리 집 앞이다.','흰 고양이가 담을 넘었다.','파란 잉크로 이름을 썼다.','따뜻한 차를 천천히 마신다.','바람에 커튼이 부풀었다.','새 운동화에 흙이 묻었다.','밤이 되자 길이 조용해졌다.','봄비가 그치고 해가 떴다.','노을이 지붕 위로 번졌다.','곧 문을 닫는다는 종이 울렸다.'],
  ['비가 그친 뒤 골목에는 젖은 나뭇잎 향이 났다.','빵집 문을 열자 고소한 냄새가 먼저 반겼다.','점심시간에 만난 친구와 강가를 한 바퀴 돌았다.','계단에 떨어진 단풍잎은 저마다 색이 달랐다.','모르는 길이 나오면 지도를 접고 잠시 주위를 본다.','해 질 무렵 우체통에서 반가운 엽서를 꺼냈다.','바닷가에 남긴 발자국 위로 작은 파도가 밀려왔다.','빈 유리병을 씻어 어제 꺾은 꽃을 한 송이 꽂았다.','기차가 다리를 지날 때마다 강물이 은빛으로 빛났다.','강아지는 내 슬리퍼 한 짝을 물고 거실로 달려갔다.','버스가 떠난 자리에 노란 은행잎이 빙글빙글 돌았다.','탁자 위에는 달콤한 귤과 읽다 만 책이 놓여 있다.'],
  ['책갈피에 적어 둔 질문을 다시 읽으니, 오래 묵은 생각이 뜻밖의 답으로 이어졌다.','친구와 함께 지도를 뒤집어 보니, 매일 걷던 길이 낯선 도시의 골목처럼 보였다.','고장 난 시계를 서랍 깊은 곳에 넣었지만, 가끔은 그 느린 초침 소리가 그립다.','오늘 풀지 못한 문제는 내일 아침에 다시 읽을 수 있도록 맨 앞장에 표시해 두었다.','아무도 없는 객석에 앉아 무대를 바라보자, 몇 달 전의 떨림이 고스란히 생각났다.','마지막 한 칸을 채우려던 순간, 첫 줄에 적어 놓은 엉뚱한 숫자가 눈에 들어왔다.','두꺼운 겨울옷을 정리하다 주머니에서 지난봄에 잃어버린 작은 열쇠를 찾았다.','여행 수첩에는 유명한 건물보다 길을 알려 준 동네 사람들의 이야기가 더 많았다.','물에 비친 구름을 한참 바라보다가, 오리가 헤엄쳐 가며 만든 동그란 물결을 세었다.','집으로 돌아가는 길에 들른 책방에서 어릴 적 좋아하던 그림책의 새 판본을 만났다.','늦은 밤에도 불이 켜진 창문을 지나며, 각자의 하루가 얼마나 다르게 끝나는지 생각했다.','길을 잘못 들어 도착한 작은 공원에서 뜻밖에도 가장 아름다운 저녁 하늘을 만났다.']
]
const input=$('typed'),day=seoulDay()
let mode='day',lines=[],rows=[],pos=0,started=null,timer=null,graded=false,composing=false
const target=()=>lines[pos]
const seconds=ms=>(ms/1000).toFixed(1)+'초'
function drawMetrics(){
  const m=typingSummary(rows)
  const metrics=[['환산 타수 / 분',m.strokes],['맞힌 글자 / 분',m.chars],['정확도',m.accuracy.toFixed(1)+'%'],['누적 시간',m.seconds.toFixed(1)+'초']]
  $('speed').replaceChildren(...metrics.map(([label,n])=>stat(label,rows.length?n:'—')))
}
function paint(final){
  const phrase=$('phrase'),typed=Array.from(input.value.normalize('NFC'))
  const letters=Array.from(target())
  const marks=final?.marks.filter(m=>m.kind!=='extra')
  phrase.setAttribute('aria-label',target())
  phrase.replaceChildren(...letters.map((c,i)=>{
    const state=marks?(marks[i].kind==='match'?'matched':'incorrect'):
      i===typed.length?'next-char':i>typed.length?'':typed[i]===c?'matched':'incorrect'
    const span=el('span',state,c===' '&&state==='incorrect'?'␣':c)
    span.setAttribute('aria-hidden','true')
    return span
  }))
}
function resetLine(focus=true){
  clearInterval(timer);started=null;graded=false;composing=false
  input.value='';input.readOnly=false;$('grade').disabled=true;$('report').hidden=true
  show('serial',(mode==='day'?day+' · ':'연습 · ')+(pos+1)+' / 3 문장')
  show('elapsed','0.0초');show('type-note','첫 글자부터 시간을 재요. 모두 맞히면 자동으로 채점합니다. 오타를 남기려면 Enter를 누르세요.')
  drawMetrics();paint()
  if(focus)input.focus()
}
function reset(next,focus=true,keep=false){
  const rand=next==='day'?rng(day):Math.random
  if(!keep)lines=bank.map((pool,i)=>shuffled(next==='free'?pool.filter(s=>s!==lines[i]):pool,rand)[0])
  mode=next;rows=[];pos=0
  for(const b of $('type-mode').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.value===mode))
  resetLine(focus)
}
function grade(){
  if(graded||composing||!input.value||started===null)return
  graded=true;clearInterval(timer)
  const ms=Math.max(1,performance.now()-started)
  const row={...evaluateLine(target(),input.value),ms}
  rows.push(row);input.readOnly=true;$('grade').disabled=true
  show('elapsed',seconds(ms));drawMetrics();paint(row)
  show('type-note',row.edits?'밑줄 친 글자와 아래 오타 목록을 확인하세요.':'한 글자도 빠짐없이 맞혔어요!')
  const visible=s=>s===' '?'공백':s
  const errors=row.marks.filter(m=>m.kind!=='match').map(m=>m.kind==='extra'?visible(m.got)+' 추가':m.kind==='missing'?visible(m.want)+' 빠짐':visible(m.got)+' → '+visible(m.want))
  const done=pos===2
  show('report-title',done?'세 문장 연습 완료':(pos+1)+'번째 문장 결과')
  show('errors',errors.length?'이번 문장 · '+errors.slice(0,10).join(', ')+(errors.length>10?' 외 '+(errors.length-10)+'곳':''):'이번 문장 정확도 100%')
  $('past').replaceChildren(...rows.map((r,i)=>{
    const m=typingSummary([r])
    return stat((i+1)+'번 · '+seconds(r.ms),m.strokes+'타/분 · '+m.accuracy.toFixed(1)+'%')
  }))
  $('copy').hidden=!done
  $('report').hidden=false;show('next',done?'새 문제로 연습':'다음 문장')
  $('next').focus({preventScroll:true})
}
function begin(){
  if(started===null&&!graded){
    started=performance.now()
    timer=setInterval(()=>show('elapsed',seconds(performance.now()-started)),100)
  }
}
function updated(){
  if(graded)return
  if(input.value)begin()
  $('grade').disabled=!input.value
  if(!composing)paint()
  if(input.value.normalize('NFC')===target()&&!composing)grade()
}
listen('typed',()=>{composing=true;begin()},'compositionstart')
listen('typed',()=>{composing=false;updated()},'compositionend')
listen('typed',updated,'input')
for(const type of ['paste','drop'])listen('typed',e=>{e.preventDefault();show('type-note','붙여넣기 대신 키보드로 한 글자씩 입력해 주세요.')},type)
listen('typed',e=>{
  if(e.key==='Enter'&&!e.repeat&&!composing&&!e.isComposing&&e.keyCode!==229){e.preventDefault();grade()}
},'keydown')
listen('grade',grade)
listen('next',()=>{if(pos===2)reset('free');else{pos++;resetLine()}})
const mayReset=()=>!rows.length&&!input.value||pos===2&&graded||confirm('지금까지의 기록을 지우고 처음부터 연습할까요?')
listen('reset',()=>{if(mayReset())reset(mode,true,true)})
buttons('type-mode',k=>{if(k===mode&&k==='day')return;if(mayReset())reset(k)})
listen('copy',()=>{
  const m=typingSummary(rows)
  copy('한칸 한글 타자 연습 · '+(mode==='day'?day:'새 문제')+'\n세 문장 '+m.strokes+'타/분 · 정확도 '+m.accuracy.toFixed(1)+'%\n'+location.origin+location.pathname)
})
reset('day',false)
