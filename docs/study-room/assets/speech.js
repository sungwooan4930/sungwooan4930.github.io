import {$,show,value,num,listen,buttons,stat,copy} from './ui.js'
import {format} from './core.js'
import {spokenCount,practiceSpeech,speechPlan,minutesClock} from './study-core.js'
let exportText='',timer=null,start=null
function render(){
  let plan
  try{
    plan=speechPlan(value('script'),num('rate'),num('pause'),num('budget'))
    $('error').hidden=true
  }catch(e){show('error',e.message);$('error').hidden=false}
  if(!plan||!plan.characters){
    show('estimate',plan?'대본을 입력하세요':'입력값을 확인하세요')
    show('feedback',plan?'빈 줄을 한 줄 넣으면 다음 슬라이드로 나눕니다.':'')
    $('extent').value=0;$('speech-stats').replaceChildren();$('timeline').replaceChildren()
    $('copy').disabled=true;return
  }
  const {seconds,allowance,rows,characters,transitions}=plan
  const goal=num('budget')*60,delta=goal-seconds,cm=allowance-characters
  show('estimate',Math.floor(seconds/60)+'분 '+seconds%60+'초')
  $('extent').max=goal;$('extent').value=Math.min(goal,seconds)
  $('feedback').classList.toggle('danger',delta<0)
  const info=transitions>=goal?'전환 시간만으로 목표를 채웠어요. 슬라이드 수나 전환 시간을 먼저 줄여 보세요.':
    delta<0?minutesClock(-delta)+' 초과 · 같은 속도라면 '+format(-cm)+'자 이상 줄여 보세요.':
    delta===0?'목표 시간에 맞아요. 현장에서 쓸 여유 시간도 챙기세요.':
    minutesClock(delta)+' 여유 · 현재 전환 횟수에서 '+format(cm)+'자 더 들어가요.'
  show('feedback',info)
  const stats=[['공백·문장 부호 제외',format(characters)+'자'],['슬라이드 '+rows.length+'장','전환 '+transitions+'초'],['목표 '+num('budget')+'분의 분량',format(allowance)+'자']]
  $('speech-stats').replaceChildren(...stats.map(pair=>stat(...pair)))
  const timeline=rows.map((r,i)=>[(i+1)+'장 · '+format(r.count)+'자',minutesClock(r.start)+' – '+minutesClock(r.end)])
  $('timeline').replaceChildren(...timeline.map(pair=>stat(...pair)))
  exportText=['발표 리허설 · 예상 '+minutesClock(seconds)+' / 목표 '+minutesClock(goal),'분당 '+num('rate')+'자 · 전환당 '+num('pause')+'초',...timeline.map(pair=>pair.join(' '))].join('\n')
  $('copy').disabled=false
}
function stop(){clearInterval(timer);start=null;show('cal-start','읽기 시작')}
function hide(){stop();$('cal-box').hidden=true;show('cal-msg','');show('cal-time','')}
show('cal-text',practiceSpeech)
listen('calibrate',()=>{
  if(!$('cal-box').hidden){hide();return}
  $('cal-box').hidden=false;$('cal-start').focus()
})
listen('cal-close',hide)
listen('cal-start',()=>{
  if(start===null){
    show('cal-start','다 읽었어요');show('cal-msg','소리 내어 읽고 다 읽었어요를 누르세요.')
    start=performance.now()
    const tick=()=>show('cal-time',((performance.now()-start)/1000).toFixed(1)+'초')
    timer=setInterval(tick,100);tick();return
  }
  const seconds=(performance.now()-start)/1000
  const count=spokenCount(practiceSpeech),rate=Math.round(count*60/seconds)
  stop();show('cal-time',seconds.toFixed(1)+'초')
  if(rate<30||rate>1200||!Number.isFinite(rate)){show('cal-msg','측정 범위를 벗어났어요. 처음부터 끝까지 다시 읽어 주세요.');return}
  $('rate').value=rate;show('cal-msg',count+'자를 읽은 속도인 분당 '+rate+'자를 적용했습니다.');render()
})
listen('example',()=>{
  if(value('script')&&!confirm('지금 쓴 대본을 예시로 바꿀까요?'))return
  $('script').value=practiceSpeech+'\n\n처음에는 아침마다 몇 쪽을 읽을지 미리 정했습니다. 그러나 바쁜 날에는 책을 읽기도 전에 계획을 고치느라 힘이 들었습니다.\n\n그래서 목표를 바꿨습니다. 큰 계획을 세우는 대신 시작을 쉽게 만들었습니다. 여러분은 내일 아침을 위해 오늘 밤 무엇을 준비하시겠습니까?'
  render()
})
listen('clear-script',()=>{if(!value('script')||confirm('입력한 대본을 지울까요?')){$('script').value='';render();$('script').focus()}})
buttons('goals',n=>{$('budget').value=n;render()})
listen('copy',()=>copy(exportText))
$('work').addEventListener('input',render);render()
