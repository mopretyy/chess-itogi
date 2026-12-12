import {openingInfo,groupOpenings} from './openings.js';

export const CONTROLS={bullet:'Пуля',blitz:'Блиц',rapid:'Рапид',daily:'По переписке'};
const DRAWS=new Set(['agreed','repetition','stalemate','insufficient','50move','timevsinsufficient']);
export const resultOf=r=>r==='aborted'?'aborted':r==='win'?'win':DRAWS.has(r)?'draw':'loss';
export function pgnMoves(pgn=''){
  let s=pgn.replace(/^\[.*\]\s*$/gm,'').replace(/\{[^}]*\}/g,' ').replace(/;[^\n]*/g,' ');
  let depth=0,out='';for(const c of s){if(c==='('){depth++;continue}if(c===')'){depth=Math.max(0,depth-1);continue}if(!depth)out+=c}
  return out.split(/\s+/).map(t=>t.replace(/^\d+\.(?:\.\.)?/,'')).filter(t=>t&&!/^(?:1-0|0-1|1\/2-1\/2|\*|\$\d+|\.\.\.)$/.test(t)).filter(t=>/^(?:[KQRBNa-hO0])/.test(t));
}
const calendarFormatters=new Map();
export function calendarSlot(timestamp,timeZone){
 if(!calendarFormatters.has(timeZone))calendarFormatters.set(timeZone,new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}));
 const parts=calendarFormatters.get(timeZone).formatToParts(new Date(timestamp*1000));
 const p=Object.fromEntries(parts.map(v=>[v.type,v.value]));
 return {day:(new Date(`${p.year}-${p.month}-${p.day}T12:00:00Z`).getUTCDay()+6)%7,hour:Number(p.hour)};
}
export function calendarLabel(timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone){
 const part=new Intl.DateTimeFormat('ru-RU',{timeZone,timeZoneName:'shortOffset'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName')?.value||'UTC';
 return `по твоему времени (${part.replace('GMT','UTC')})`;
}
export function prioritizeOpponents(games,resolved=new Map()){
 const counts=new Map();for(const g of games){const u=g.opp.username.toLowerCase();counts.set(u,(counts.get(u)||0)+1)}
 return [...counts].filter(([u])=>!resolved.has(u)).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([u])=>u);
}
export function normalize(games,user){
 const seen=new Set();user=user.toLowerCase();
 return games.filter(g=>{const k=g.uuid||g.url;if(seen.has(k))return false;seen.add(k);return g.rules==='chess'&&[g.white?.username?.toLowerCase(),g.black?.username?.toLowerCase()].includes(user)}).map(g=>{
  const side=g.white.username.toLowerCase()===user?'white':'black',me=g[side],opp=g[side==='white'?'black':'white'],moves=pgnMoves(g.pgn),mine=moves.filter((_,i)=>i%2===(side==='white'?0:1));
  const castle=mine.some(m=>/^[O0]-[O0]-[O0]/.test(m))?'long':mine.some(m=>/^[O0]-[O0]/.test(m))?'short':'none';
  const eco=g.pgn?.match(/\[ECO "([^"]+)"/)?.[1]||'—';
  return {...g,side,me,opp,result:resultOf(me.result),accuracy:Number.isFinite(g.accuracies?.[side])?g.accuracies[side]:null,month:new Date(g.end_time*1000).toISOString().slice(0,7),castle,openingFamily:openingInfo(g.eco,eco),plies:moves.length,moves:Math.ceil(moves.length/2),ecoCode:eco,opening:(g.eco||'').split('/openings/')[1]?.split('...')[0]||'Дебют не указан'};
 }).sort((a,b)=>a.end_time-b.end_time);
}
const empty=()=>({total:0,win:0,draw:0,loss:0,aborted:0});
function add(b,g){b.total++;b[g.result]++}
export function summarize(normalized,{period='2026',control='all',timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone}={}){
 const games=normalized.filter(g=>(period==='all'||g.month.startsWith(period+'-'))&&(control==='all'||g.time_class===control));
 const r={...empty(),games,accuracyCount:0,accuracy:null,byControl:{},monthly:{},openings:[],openingsByColor:{white:[],black:[]},calendarLabel:calendarLabel(timeZone),opponents:Array.from({length:5},empty),castling:{short:empty(),long:empty(),none:empty()},heat:Array.from({length:7},()=>Array.from({length:24},empty)),lengths:[0,0,0,0,0],winStreak:0,dayStreak:0,averageMoves:null,ratingSeries:[],ratingControl:control==='all'?'rapid':control};
 if(period!=='all')for(let i=1;i<=12;i++)r.monthly[`${period}-${String(i).padStart(2,'0')}`]={...empty(),accuracyCount:0,accuracySum:0};
 let acc=0,moves=0,streak=0;const days=new Set();
 for(const g of games){add(r,g);const by=r.byControl[g.time_class]??=empty();add(by,g);
  const m=r.monthly[g.month]??={...empty(),accuracyCount:0,accuracySum:0};add(m,g);if(g.accuracy!==null){r.accuracyCount++;acc+=g.accuracy;m.accuracyCount++;m.accuracySum+=g.accuracy}
  
  const delta=g.opp.rating-g.me.rating;add(r.opponents[delta<=-200?0:delta<-50?1:delta<=50?2:delta<200?3:4],g);
  add(r.castling[g.castle],g);const d=new Date(g.end_time*1000),slot=calendarSlot(g.end_time,timeZone);add(r.heat[slot.day][slot.hour],g);
  moves+=g.moves;r.lengths[g.moves<=15?0:g.moves<=25?1:g.moves<=35?2:g.moves<=45?3:4]++;
  streak=g.result==='win'?streak+1:0;r.winStreak=Math.max(r.winStreak,streak);days.add(g.month+'-'+String(d.getUTCDate()).padStart(2,'0'));
 }
 let dayRun=0,prev=null;for(const d of [...days].sort()){const t=Date.parse(d);dayRun=t-prev===86400000?dayRun+1:1;prev=t;r.dayStreak=Math.max(r.dayStreak,dayRun)}
 r.completed=r.win+r.draw+r.loss;r.accuracy=r.accuracyCount?acc/r.accuracyCount:null;r.averageMoves=r.total?moves/r.total:null;
 r.openings=groupOpenings(games);r.openingsByColor={white:groupOpenings(games,'white'),black:groupOpenings(games,'black')};r.monthly=Object.fromEntries(Object.entries(r.monthly).sort(([a],[b])=>a.localeCompare(b)));
 const rated=games.filter(g=>g.rated&&g.time_class===r.ratingControl);const last={};for(const g of rated)last[g.month]=g.me.rating;
 r.ratingSeries=Object.entries(last).sort(([a],[b])=>a.localeCompare(b));
 r.ratingChange=rated.length>1?rated.at(-1).me.rating-rated[0].me.rating:null;r.ratingFirst=rated[0]?.me.rating;r.ratingLast=rated.at(-1)?.me.rating;
 return r;
}
