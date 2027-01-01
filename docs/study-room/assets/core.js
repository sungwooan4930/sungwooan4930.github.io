// Shared pure functions. Amounts used for bill settlement are whole won.
export const format = n=>n.toLocaleString('ko-KR',{maximumFractionDigits:3})
export const pad = n=>String(n).padStart(2,'0')
export const dayMs=86400000
export function seoulDay(at=Date.now()){ return new Date(at+9*3600000).toISOString().slice(0,10) }
export function parseDay(iso){
  const d=Date.parse(iso+'T00:00:00Z')
  if(!/^\d{4}-\d\d-\d\d$/.test(iso)||!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==iso) throw Error('달력에서 날짜를 확인하세요.')
  return d
}
export function plusDay(iso,n){return new Date(parseDay(iso)+n*dayMs).toISOString().slice(0,10)}
export function days(a,b){
  const start=parseDay(a), end=parseDay(b)
  const gap=(end-start)/dayMs
  const count=Math.abs(gap)+1
  let weekdays=5*Math.floor(count/7)
  const first=new Date(Math.min(start,end)).getUTCDay()
  for(let i=0;i<count%7;i++)if((first+i)%7!==0&&(first+i)%7!==6)weekdays++
  return {gap,count,weekdays}
}
export function textStats(text,crlf=false){
  const s=text.replace(/\r\n?/g,'\n')
  const bytes=new TextEncoder().encode(crlf?s.replaceAll('\n','\r\n'):s).length
  return {chars:[...s].length,compact:[...s.replace(/\s/gu,'')].length,bytes,words:(s.match(/\S+/gu)||[]).length,lines:s?s.split('\n').length:0}
}
export function tilePlan(x,y,t,u,extra,box,center=false){
  // All input lengths are in mm. Centering splits a short last tile plus one full tile.
  const side=(len,width)=>{
    const count=Math.ceil(len/width),remain=len%width
    const edge=center&&remain&&count>1?(remain+width)/2:0
    const first=edge||Math.min(len,width)
    const last=edge||remain||width
    return {count,first,last,full:count-(edge?2:remain?1:0)}
  }
  const columns=side(x,t), rows=side(y,u)
  const pieces=columns.count*rows.count
  const order=Math.ceil(pieces*(100+extra)/100)
  const boxes=Math.ceil(order/box)
  return {columns,rows,pieces,order,boxes,boxed:boxes*box,area:x*y/1e6,minimum:Math.ceil(x*y/(t*u)),cut:pieces-columns.full*rows.full}
}
export function settle(n,rounds){
  const net=Array(n).fill(0),paid=Array(n).fill(0)
  const costs=[]
  let offset=0,total=0
  for(const {payer,amount,members} of rounds){
    if(!Number.isSafeInteger(amount)||amount<1||amount>1e9)throw Error('금액은 1원부터 10억 원 사이의 정수로 입력하세요.')
    if(!members.length)throw Error('각 항목에 참여자를 한 명 이상 선택하세요.')
    const row=Array(n).fill(0)
    const base=Math.floor(amount/members.length), left=amount%members.length
    for(let i=0;i<members.length;i++){
      const member=members[(i+offset)%members.length]
      row[member]=base+(i<left?1:0)
      net[member]-=row[member]
    }
    offset+=left
    net[payer]+=amount;paid[payer]+=amount;total+=amount;costs.push(row)
  }
  const people=net.map((balance,id)=>({id,value:Math.abs(balance)}))
  const sorted=sign=>people.filter(p=>net[p.id]*sign>0).sort((a,b)=>b.value-a.value)
  const from=sorted(-1), to=sorted(1),transfers=[]
  let i=0,j=0
  while(i<from.length&&j<to.length){
    const amount=Math.min(from[i].value,to[j].value)
    transfers.push({from:from[i].id,to:to[j].id,amount})
    if(!(from[i].value-=amount))i++
    if(!(to[j].value-=amount))j++
  }
  return {net,paid,total,costs,transfers}
}
export function income(amount,rate,fee){
  const won=amount*rate
  return {won:Math.round(won),fee:Math.round(won*(1+fee/100))-Math.round(won),sum:Math.round(won*(1+fee/100))}
}
export function currencyTable(rows){
  if(!Array.isArray(rows)||!rows.length)throw Error('환율 응답이 비어 있습니다.')
  const date=rows.find(r=>r.quote==='KRW')?.date
  parseDay(date)
  const base={EUR:1}
  for(const r of rows){
    if(r.date===date&&r.base==='EUR'&&/^[A-Z]{3}$/.test(r.quote)&&Number.isFinite(r.rate)&&r.rate>0)base[r.quote]=r.rate
  }
  if(!base.KRW)throw Error('원화 기준값이 없습니다.')
  return {date,rates:Object.fromEntries(Object.entries(base).map(([key,value])=>[key,base.KRW/value]))}
}
const clocks=new Map()
export function localTime(at,zone){
  if(!clocks.has(zone))clocks.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',weekday:'short'}))
  const v=Object.fromEntries(clocks.get(zone).formatToParts(at).map(({type,value})=>[type,value]))
  return {iso:v.year+'-'+v.month+'-'+v.day,hour:+v.hour,hm:v.hour+':'+v.minute,weekday:'일월화수목금토'[['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(v.weekday)]}
}
export const kstTime=(iso,hm)=>parseDay(iso)+((+hm.slice(0,2)-9)*60+Number(hm.slice(3,5)))*60000
export function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
export function luminance(hex){
  const [r,g,b]=rgb(hex).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+.055)/1.055)**2.4)
  return .2126*r+.7152*g+.0722*b
}
export function contrast(a,b){
  const x=luminance(a),y=luminance(b)
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
export function alternative(fg,bg,goal){
  if(contrast(fg,bg)>=goal)return fg
  // Search both directions along lines to black and white and prefer less change.
  const src=rgb(fg)
  let best=null,diff=Infinity
  for(const target of [0,255]){
    for(let i=1;i<=255;i++){
      const next=src.map(v=>Math.round(v+(target-v)*i/255))
      const css='#'+next.map(v=>v.toString(16).padStart(2,'0')).join('')
      if(contrast(css,bg)>=goal){
        const change=next.reduce((acc,v,j)=>acc+(v-src[j])**2,0)
        if(change<diff){best=css;diff=change}
        break
      }
    }
  }
  return best
}
// Daily games use a deterministic PRNG for repeatable, non-sensitive play.
export function rng(seed){
  let x=Number(seed.replaceAll('-',''))||1
  return ()=>{x=(x*16807)%2147483647;return x/2147483647}
}
export function shuffled(arr,rand=Math.random){
  const list=[...arr]
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1))
    ;[list[i],list[j]]=[list[j],list[i]]
  }
  return list
}
export function toggle(board,i,n=5){
  const b=board.slice()
  for(const j of [i,i-n,i+n,i-1,i+1]){
    if(j>=0&&j<b.length&&(Math.abs(i-j)!==1||Math.floor(j/n)===Math.floor(i/n))) b[j]=!b[j]
  }
  return b
}
export function puzzle(seed,n=5){
  const random=rng(seed)
  const taps=shuffled(Array.from({length:n*n},(_,i)=>i),random).slice(0,n+Math.floor(random()*n))
  const board=taps.reduce((b,k)=>toggle(b,k,n),Array(n*n).fill(false))
  return board.some(Boolean)?board:toggle(board,0,n)
}
// Enumerate the first row. In every later row each press is forced by the tile above.
export function solve(board,n=5){
  let best=null
  for(let mask=0;mask<2**n;mask++){
    let cells=board
    const order=[]
    for(let j=0;j<cells.length;j++){
      if(j<n?mask & (1<<j):cells[j-n]){cells=toggle(cells,j,n);order.push(j)}
    }
    if(!cells.some(Boolean)&&(!best||order.length<best.length))best=order
  }
  return best
}
export function quizResult(answers){
  const sums=[0,0]
  answers.forEach((a,i)=>sums[i%2]+=a)
  return {sums,index:(sums[0]>=2?2:0)+(sums[1]>=2?1:0)}
}
export function median(nums){
  const a=[...nums].sort((a,b)=>a-b)
  return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2
}
