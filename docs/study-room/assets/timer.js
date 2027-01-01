import {$,el,show,num,listen,buttons,stat,notify} from './ui.js'
import {locateSession,splitSession,minutesClock} from './study-core.js'

const initialTitle=document.title
const settings=['focus','rest','rounds','auto']
let parts=[],state='idle',elapsed=0,anchor=0,interval=null,sound=null,limit=0
const totalFocus=()=>parts.reduce((sum,p)=>sum+(p.focus?p.duration:0),0)
const hhmm=stamp=>new Date(stamp).toLocaleTimeString('ko-KR',{hour:'numeric',minute:'2-digit'})
function prepareBell(){
  if(!$('bell').checked)return
  try{
    sound??=new AudioContext()
    sound.resume().catch(()=>{$('bell').checked=false;notify('알림음을 재생할 수 없어요.')})
  }catch{$('bell').checked=false;notify('이 브라우저는 알림음을 지원하지 않아요.')}
}
function ring(){
  if(!$('bell').checked||!sound||sound.state!=='running')return
  const tone=sound.createOscillator(),gain=sound.createGain(),t=sound.currentTime
  tone.frequency.value=800
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.11,t+.012)
  gain.gain.exponentialRampToValueAtTime(.0001,t+.42)
  tone.connect(gain);gain.connect(sound.destination)
  tone.start(t);tone.stop(t+.45)
}
function lock(locked){for(const id of settings)$(id).disabled=locked;for(const b of $('durations').children)b.disabled=locked}
const phaseName=part=>part.focus?'집중':'휴식'
function render(){
  const {index,part,left,focused,total,done}=locateSession(parts,elapsed)
  const remaining=total-elapsed
  const label=done?'완료':phaseName(part)
  show('step',done?'모두 완료':part.round+' / '+$('rounds').value+'회')
  show('focused','집중 '+minutesClock(Math.floor(focused/1000))+' 누적')
  const phase=label+(state==='paused'?' · 멈춤':'')
  if($('phase').textContent!==phase)show('phase',phase)
  const clock=minutesClock(left/1000)
  show('time',clock)
  $('dial').classList.toggle('rest',!!part&&!part.focus)
  $('dial').style.setProperty('--fill',(done?360:360*(1-left/part.duration))+'deg')
  for(const [i,bar] of [...$('track').children].entries())bar.className=i<index?'completed':i===index?'current':''
  show('start',state==='running'?'일시정지':state==='paused'?'이어서 시작':done?'한 번 더':label+' 시작')
  $('start').disabled=false;$('skip').hidden=done||part.focus
  show('end-at',done?'수고했어요!':state==='running'?hhmm(Date.now()+left)+' 종료':state==='paused'?'일시정지':minutesClock(part.duration/1000)+' 설정')
  const note=done?'집중 '+totalFocus()/60000+'분을 채웠어요.':
    state==='waiting'?'다음 구간을 시작하려면 위 버튼을 누르세요.':
    state==='paused'?'남은 시간이 멈췄어요.':$('auto').checked?
    (state==='running'?'전체 종료 예정 ':'지금 시작하면 ')+hhmm(Date.now()+remaining)+(state==='running'?'':' 종료'):
    '한 구간이 끝날 때마다 버튼을 눌러 다음 구간을 시작합니다.'
  if($('timer-note').textContent!==note)show('timer-note',note)
  if(state==='running')document.title=clock+' '+label+' · 한칸'
  else document.title=done?'집중 완료 · 한칸':state==='waiting'?label+' 대기 · 한칸':initialTitle
}
function reset(){
  clearInterval(interval);elapsed=0;state='idle';lock(false);document.title=initialTitle
  try{
    parts=splitSession(num('focus'),num('rest'),Number($('rounds').value))
    $('error').hidden=true
  }catch(e){
    parts=[];$('error').hidden=false;show('error',e.message);$('start').disabled=true;$('skip').hidden=true
    show('time','--:--');show('end-at','설정 확인');show('step','입력 대기');show('phase','집중');show('focused','')
    $('track').replaceChildren();$('session-total').replaceChildren();show('timer-note','집중과 휴식 시간을 먼저 정하세요.');return
  }
  $('track').replaceChildren(...parts.map(()=>el('i')))
  const combined=locateSession(parts,0).total/60000
  $('session-total').replaceChildren(stat('총 집중',totalFocus()/60000+'분'),stat('휴식 포함',combined+'분'))
  render()
}
function tick(){
  if(state!=='running')return
  const prev=locateSession(parts,elapsed)
  elapsed=Math.min(limit,Math.max(elapsed,Date.now()-anchor))
  const current=locateSession(parts,elapsed)
  if(current.index!==prev.index)ring()
  if(elapsed===limit){
    clearInterval(interval);state=current.done?'done':'waiting'
  }
  render()
}
function run(){
  const segment=locateSession(parts,elapsed)
  limit=$('auto').checked?segment.total:elapsed+segment.left
  anchor=Date.now()-elapsed;state='running';lock(true);render()
  clearInterval(interval);interval=setInterval(tick,250)
}
listen('start',()=>{
  if(!parts.length)return
  if(state==='running'){
    tick()
    if(state!=='running')return
    clearInterval(interval);state='paused';render();return
  }
  if(state==='done')reset()
  prepareBell();run()
})
listen('reset',()=>{
  if(['idle','done'].includes(state)||confirm('현재 세트의 기록을 지우고 처음부터 준비할까요?'))reset()
})
listen('skip',()=>{
  tick()
  const current=locateSession(parts,elapsed)
  if(current.done||current.part.focus)return
  clearInterval(interval);elapsed+=current.left
  if(state==='running'&&$('auto').checked)run()
  else{state='waiting';render()}
})
buttons('durations',v=>{$('focus').value=v;$('rest').value=Number(v)/5;reset()})
for(const id of settings)listen(id,reset,'input')
listen('bell',prepareBell,'change')
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})
window.addEventListener('pageshow',tick)
reset()
