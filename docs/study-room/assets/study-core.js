import {parseDay,dayMs,pad} from './core.js'

// Count the letter keys for the final text on a standard Korean two-set layout.
// Shift, corrections and input method events aren't printable characters.
const compoundMedial=new Set([9,10,11,14,15,16,19])
const compoundFinal=new Set([3,5,6,9,10,11,12,13,14,15,18])
export function letterKeys(ch){
  const delta=ch.codePointAt(0)-0xac00
  if(delta<0||delta>=11172)return 1
  const vowel=Math.floor(delta/28)%21,ending=delta%28
  return 2+Number(compoundMedial.has(vowel))+Number(!!ending)+Number(compoundFinal.has(ending))
}

// Backtrack the shortest edit sequence so one skipped character doesn't turn
// every subsequent character into a typo. Runs only on short practice lines.
export function evaluateLine(target,input){
  const a=Array.from(target.normalize('NFC')),b=Array.from(input.normalize('NFC'))
  if(Math.max(a.length,b.length)>300)throw Error('한 문장씩 입력해 주세요.')
  const scores=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1))
  for(let i=0;i<=a.length;i++){
    for(let j=0;j<=b.length;j++){
      scores[i][j]=i===0?j:j===0?i:Math.min(scores[i-1][j]+1,scores[i][j-1]+1,
        scores[i-1][j-1]+Number(a[i-1]!==b[j-1]))
    }
  }
  let i=a.length,j=b.length,matched=0,keys=0
  const marks=[]
  while(i||j){
    if(i&&j&&a[i-1]===b[j-1]){
      marks.push({kind:'match',want:a[--i],got:b[--j]});matched++;keys+=letterKeys(a[i])
    }else if(i&&j&&scores[i][j]===scores[i-1][j-1]+1){
      marks.push({kind:'replace',want:a[--i],got:b[--j]})
    }else if(i&&scores[i][j]===scores[i-1][j]+1){
      marks.push({kind:'missing',want:a[--i],got:''})
    }else marks.push({kind:'extra',want:'',got:b[--j]})
  }
  return {marks:marks.reverse(),matched,keys,edits:scores[a.length][b.length],length:Math.max(a.length,b.length)}
}
export function typingSummary(rows){
  const total=k=>rows.reduce((n,row)=>n+row[k],0)
  const seconds=total('ms')/1000
  const rate=k=>seconds>0?Math.round(total(k)*60/seconds):0
  return {strokes:rate('keys'),chars:rate('matched'),seconds,edits:total('edits'),
    accuracy:total('length')?100*(1-total('edits')/total('length')):100}
}
export function splitSession(focus,rest,rounds){
  if(![focus,rest,rounds].every(Number.isInteger)||focus<1||focus>120||rest<1||rest>60||rounds<1||rounds>8)
    throw Error('집중은 1~120분, 휴식은 1~60분, 반복은 1~8회로 정해 주세요.')
  return Array.from({length:2*rounds-1},(_,i)=>({
    round:1+Math.floor(i/2),focus:i%2===0,duration:60000*(i%2?rest:focus)
  }))
}
export function locateSession(parts,elapsed){
  const total=parts.reduce((s,p)=>s+p.duration,0)
  let time=Math.max(0,Math.min(elapsed,total)),focused=0
  for(const [index,part] of parts.entries()){
    if(part.focus)focused+=Math.min(time,part.duration)
    if(time<part.duration)return {index,part,left:part.duration-time,focused,total,done:false}
    time-=part.duration
  }
  return {index:parts.length,part:null,left:0,focused,total,done:true}
}
export function minutesClock(seconds){
  const sec=Math.max(0,Math.ceil(seconds))
  return pad(Math.floor(sec/60))+':'+pad(sec%60)
}
export const practiceSpeech='오늘은 작은 습관을 바꾼 이야기를 들려드리겠습니다. 매일 저녁 내일 읽을 책을 책상 위에 펼쳐 두었습니다. 다음 날 아침 책을 찾는 시간이 줄었고, 잠깐 남는 시간에 한 줄씩 읽게 되었습니다.'
export const spokenCount=s=>Array.from(s.normalize('NFC').replace(/[^\p{L}\p{N}]/gu,'')).length
export function speechPlan(text,rate,pause,budget){
  if(!Number.isInteger(rate)||rate<30||rate>1200||!Number.isInteger(pause)||pause<0||pause>120||
    !Number.isInteger(budget)||budget<1||budget>180)throw Error('말하기 속도, 전환 시간과 목표 시간을 확인하세요.')
  const counts=text.replace(/\r\n?/g,'\n').split(/\n[ \t]*\n+/).map(spokenCount).filter(Boolean)
  if(counts.length>150)throw Error('문단이 150개를 넘어요. 빈 줄로 장면을 구분해 주세요.')
  let characters=0
  const rows=counts.map((count,i)=>{
    const start=Math.ceil(characters*60/rate)+i*pause
    characters+=count
    const end=Math.ceil(characters*60/rate)+i*pause
    return {count,start,end}
  })
  const transitions=Math.max(0,rows.length-1)*pause
  const available=Math.max(0,60*budget-transitions)
  const allowance=Math.floor(available*rate/60)
  return {rows,characters,transitions,allowance,seconds:Math.ceil(characters*60/rate)+transitions}
}
export function studyPlan({start,exam,weekdays,skip=[],first,last,review}){
  const begin=parseDay(start),end=parseDay(exam),n=(end-begin)/dayMs
  if(n<1||n>366)throw Error('시험일은 첫 공부일보다 늦게, 366일 이내로 선택하세요.')
  if(![first,last,review].every(Number.isInteger)||first<1||first>last||last>50000||review<0||review>60)
    throw Error('쪽수는 1~50,000 사이로 순서대로, 복습일은 0~60일로 입력하세요.')
  if(!weekdays.length)throw Error('공부할 요일을 하나 이상 골라 주세요.')
  const free=new Set(skip),available=[]
  for(let ms=begin;ms<end;ms+=dayMs){
    const date=new Date(ms),day=date.getUTCDay(),iso=date.toISOString().slice(0,10)
    if(weekdays.includes(day)&&!free.has(iso))available.push({iso,day})
  }
  if(available.length<=review)throw Error('진도를 나갈 날이 부족해요. 요일을 더 고르거나 복습일을 줄여 주세요.')
  const count=last-first+1,slots=available.length-review,used=Math.min(count,slots)
  const each=Math.floor(count/used),extra=count%used
  let page=first
  const rows=available.map(({iso,day},i)=>{
    const common={iso,weekday:'일월화수목금토'[day]}
    if(i>=slots)return {...common,task:'복습 '+(i-slots+1)+'일차'}
    if(i>=used)return {...common,task:'여유일'}
    const from=page,amount=each+Number(i<extra)
    page+=amount
    return {...common,from,to:page-1,amount,task:from===page-1?from+'쪽':from+'~'+(page-1)+'쪽'}
  })
  return {rows,count,used,each,extra,spare:slots-used,review}
}
