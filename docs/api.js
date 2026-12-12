
const BASE='https://api.chess.com/pub';
let rateLimitUntil=0;
function pause(ms,signal){return new Promise((resolve,reject)=>{
 if(signal?.aborted){reject(new DOMException('Отменено','AbortError'));return}
 const abort=()=>{clearTimeout(timer);reject(new DOMException('Отменено','AbortError'))};
 const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve()},ms);signal?.addEventListener('abort',abort,{once:true});
})}
export function validUsername(s){return /^[a-zA-Z0-9_-]{2,25}$/.test(s)}
export function linkedSignals(signals){
 const controller=new AbortController(),listeners=[];
 for(const signal of signals.filter(Boolean)){
  if(signal.aborted){controller.abort();break}
  const abort=()=>controller.abort();signal.addEventListener('abort',abort,{once:true});listeners.push([signal,abort]);
 }
 return {signal:controller.signal,cleanup(){for(const [signal,abort]of listeners)signal.removeEventListener('abort',abort)}};
}
function fail(message,status){const e=new Error(message);e.status=status;return e}
export async function api(path,{signal}={}){
 const url=path.startsWith(BASE+'/')?path:BASE+path;
 if(!url.startsWith(BASE+'/'))throw new Error('Недопустимый адрес API');
 for(let attempt=0;attempt<3;attempt++){
  if(rateLimitUntil>Date.now())await pause(rateLimitUntil-Date.now(),signal);
  const timer=new AbortController(),timeout=setTimeout(()=>timer.abort(),20000),linked=linkedSignals([signal,timer.signal]);
  try{
   let response;
   try{response=await fetch(url,{signal:linked.signal,credentials:'omit'})}
   catch(e){
    if(signal?.aborted)throw new DOMException('Отменено','AbortError');
    if(timer.signal.aborted)throw new Error('Chess.com не ответил за 20 секунд. Попробуй ещё раз.');
    if(e instanceof TypeError)throw new Error('Не удалось связаться с Chess.com. Проверь сеть: API может быть ограничен в этом браузере.');
    throw e;
   }
   if(response.status===429||response.status>=500){if(attempt<2){
    const sec=Math.min(60,Number(response.headers.get('retry-after'))||2**(attempt+1));
    if(response.status===429)rateLimitUntil=Math.max(rateLimitUntil,Date.now()+sec*1000);else await pause(sec*1000,signal);
    continue;
   }}
   if(response.status===404)throw fail('Игрок не найден. Проверь ник на Chess.com.',404);
   if(response.status===403)throw fail('Chess.com ограничил доступ из этого браузера. Попробуй позже.',403);
   if(!response.ok)throw fail(`Chess.com временно недоступен (код ${response.status}). Попробуй позже.`,response.status);
   return await response.json();
  }catch(e){
   if(signal?.aborted)throw new DOMException('Отменено','AbortError');
   if(timer.signal.aborted)throw new Error('Chess.com не ответил за 20 секунд. Попробуй ещё раз.');
   throw e;
  }finally{clearTimeout(timeout);linked.cleanup()}
 }
}
export async function loadArchives(data,archives,onProgress,signal){
 for(let i=0;i<archives.length;i++){
  onProgress(`Считаем партии: архив ${i+1} из ${archives.length}…`);
  const month=await api(archives[i],{signal});data.games.push(...month.games);data.loadedArchives.push(archives[i]);
 }
 return data;
}
export async function loadPlayer(user,onProgress,signal,period='2026'){
 onProgress('Загружаем профиль…');
 const profile=await api(`/player/${user}`,{signal});
 const stats=await api(`/player/${user}/stats`,{signal});
 const list=await api(`/player/${user}/games/archives`,{signal});
 const data={profile,stats,games:[],archives:list.archives,loadedArchives:[]};
 return loadArchives(data,list.archives.filter(u=>period==='all'||u.includes('/games/'+period+'/')),onProgress,signal);
}
export async function loadAllTime(data,onProgress,signal){
 return loadArchives(data,data.archives.filter(u=>!data.loadedArchives.includes(u)),onProgress,signal);
}
