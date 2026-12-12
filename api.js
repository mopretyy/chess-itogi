
const BASE='https://api.chess.com/pub';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
export function validUsername(s){return /^[a-zA-Z0-9_-]{2,25}$/.test(s)}
export async function api(path,{signal}={}){
 const url=path.startsWith(BASE+'/')?path:BASE+path;
 if(!url.startsWith(BASE+'/'))throw new Error('Недопустимый адрес API');
 for(let attempt=0;attempt<3;attempt++){
  const timer=new AbortController(),timeout=setTimeout(()=>timer.abort(),20000);
  try{
   const response=await fetch(url,{signal:signal?AbortSignal.any([signal,timer.signal]):timer.signal,credentials:'omit'});
   if(response.status===429||response.status>=500){if(attempt<2){const sec=Math.min(60,Number(response.headers.get('retry-after'))||2*(attempt+1));await pause(sec*1000);continue}}
   if(response.status===404)throw new Error('Игрок не найден. Проверь ник на Chess.com.');
   if(response.status===403)throw new Error('Chess.com ограничил доступ из этого браузера. Попробуй позже или в другом браузере. Обходить защиту не нужно.');
   if(!response.ok)throw new Error(`Chess.com временно недоступен (код ${response.status}). Попробуй позже.`);
   return await response.json();
  }catch(e){if(signal?.aborted)throw new DOMException('Отменено','AbortError');if(e.name==='AbortError')throw new Error('Chess.com не ответил за 20 секунд. Попробуй ещё раз.');if(e instanceof TypeError)throw new Error('Не удалось связаться с Chess.com. Проверь сеть: API может быть ограничен в этом браузере.');throw e}
  finally{clearTimeout(timeout)}
 }
}
export async function loadPlayer(user,onProgress,signal){
 onProgress('Загружаем профиль…');
 const profile=await api(`/player/${user}`,{signal});
 const stats=await api(`/player/${user}/stats`,{signal});
 const list=await api(`/player/${user}/games/archives`,{signal});
 const games=[];
 for(let i=0;i<list.archives.length;i++){
  onProgress(`Считаем партии: архив ${i+1} из ${list.archives.length}…`);
  const month=await api(list.archives[i],{signal});games.push(...month.games);
 }
 return {profile,stats,games};
}
