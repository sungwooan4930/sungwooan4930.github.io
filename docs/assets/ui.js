export const $=id=>document.getElementById(id)
export const el=(tag,css,text)=>{
  const item=document.createElement(tag)
  if(css)item.className=css
  if(text!=null)item.textContent=text
  return item
}
export const show=(id,text)=>$(id).textContent=text
export const value=id=>$(id).value
export const num=id=>$(id).valueAsNumber
export const listen=(id,action,event='click')=>$(id).addEventListener(event,action)
export function numbers(ids){return ids.every(id=>$(id).validity.valid&&Number.isFinite(num(id)))}
export function onInput(cb){$('work').addEventListener('input',cb);cb()}
export function notify(text){
  const toast=$('notice')
  toast.textContent=text;toast.hidden=false
  clearTimeout(notify.timer)
  notify.timer=setTimeout(()=>toast.hidden=true,2800)
}
export async function copy(text){
  try{
    if(!text.trim())return notify('복사할 내용이 없어요.')
    await navigator.clipboard.writeText(text)
    notify('클립보드에 복사했어요.')
  } catch {
    $('manual').value=text;$('manual-dialog').showModal();$('manual').select()
  }
}
export function stat(label,content){
  const row=el('div','stat')
  row.append(el('span','',label),el('b','',content))
  return row
}
export function buttons(id,fn){
  $(id).addEventListener('click',e=>{
    const b=e.target.closest('[data-value]')
    if(b)fn(b.dataset.value,b)
  })
}
export function opts(id,values,initial){
  const list=Object.entries(values).map(([k,t])=>new Option(t,k,false,String(initial)===k))
  $(id).replaceChildren(...list)
}
export function localGet(key,fallback=null){
  try{return JSON.parse(localStorage.getItem('hankan:'+key))??fallback}catch{return fallback}
}
export function localPut(key,value){
  try{localStorage.setItem('hankan:'+key,JSON.stringify(value));return true}catch{return false}
}
