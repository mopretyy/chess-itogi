
import test from 'node:test';
import assert from 'node:assert/strict';
import {openingInfo,groupOpenings} from '../docs/openings.js';
import {calendarSlot,calendarLabel,prioritizeOpponents,normalize,summarize} from '../docs/analytics.js';
import {api,loadPlayer,loadAllTime,linkedSignals} from '../docs/api.js';
const opening=(slug,eco='C00',side='black',result='win')=>({eco:'https://www.chess.com/openings/'+slug,ecoCode:eco,side,result});
test('opening families use URL, merge French ECOs, split sides and identify Vienna',()=>{
 const games=[opening('French-Defense-Exchange-Variation-3','C01'),opening('French-Defense-Advance-Variation-3','C02'),opening('French-Defense','C00','white'),opening('Vienna-Game-2','C25','white'),opening('Vienna-Game-Falkbeer-Variation','C28','white')];
 const black=groupOpenings(games,'black'),white=groupOpenings(games,'white');
 assert.equal(black.length,1);assert.equal(black[0].name,'Французская защита');assert.equal(black[0].total,2);assert.equal(black[0].ecoRange,'C01–C02');
 assert.equal(white.find(g=>g.name==='Венская партия').total,2);
 assert.equal(groupOpenings(games).reduce((n,b)=>n+b.total,0),games.length);
 assert.equal(openingInfo('https://www.chess.com/openings/Unknown-Defense-Variation-3').name,'Unknown Defense');
 assert.equal(openingInfo('https://www.chess.com/openings/Alapin-Sicilian-Defense-2').key,'Sicilian-Defense');
});
test('calendar uses browser IANA zone, date boundary and historical DST',()=>{
 const t=Date.parse('2026-01-04T23:30:00Z')/1000;
 assert.deepEqual(calendarSlot(t,'UTC'),{day:6,hour:23});
 assert.deepEqual(calendarSlot(t,'Europe/Kyiv'),{day:0,hour:1});
 assert.deepEqual(calendarSlot(t,'Asia/Tokyo'),{day:0,hour:8});
 assert.equal(calendarSlot(Date.parse('2026-07-01T12:00:00Z')/1000,'Europe/Kyiv').hour,15);
 assert.match(calendarLabel('Asia/Tokyo'),/UTC\+9/);
});
test('opponents ranked by frequency, case-insensitively, cache skipped',()=>{
 const games=['B','a','B','c','a','B'].map(username=>({opp:{username}}));
 assert.deepEqual(prioritizeOpponents(games),['b','a','c']);
 assert.deepEqual(prioritizeOpponents(games,new Map([['b','US']])),['a','c']);
});
test('linked cancellation works without AbortSignal.any and cleans up listeners',async()=>{
 const saved=Object.getOwnPropertyDescriptor(AbortSignal,'any'),fetchOriginal=global.fetch;
 try{
 Object.defineProperty(AbortSignal,'any',{value:undefined,configurable:true});
 const external=new AbortController(),timer=new AbortController(),linked=linkedSignals([external.signal,timer.signal]);
 timer.abort();assert.ok(linked.signal.aborted);linked.cleanup();
 const before=new AbortController();before.abort();assert.ok(linkedSignals([before.signal]).signal.aborted);
 global.fetch=async(_,{signal})=>{assert.ok(signal);return new Response('{}')};
 assert.deepEqual(await api('/player/test',{signal:new AbortController().signal}),{});
 global.fetch=(_,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError'))));
 const abort=new AbortController(),promise=api('/player/test',{signal:abort.signal});abort.abort();await assert.rejects(promise,{name:'AbortError'});
 }finally{Object.defineProperty(AbortSignal,'any',saved);global.fetch=fetchOriginal}
});
test('internal TypeError is not disguised as fetch network failure',async()=>{
 const original=global.fetch;
 try{const internal=new TypeError('broken JSON handler');global.fetch=async()=>({ok:true,status:200,json(){throw internal}});
 await assert.rejects(api('/player/test'),e=>e===internal);
 }finally{global.fetch=original}
});
test('2026 initial load defers older archives, all-time fetches only missing archives',async()=>{
 const original=global.fetch,calls=[];
 const archives=['https://api.chess.com/pub/player/test/games/2025/12','https://api.chess.com/pub/player/test/games/2026/01'];
 try{global.fetch=async url=>{
 calls.push(url);
 return new Response(JSON.stringify(url.endsWith('/archives')?{archives}:url.includes('/games/')?{games:[{url}]}:{username:'test'}));
 };
 const data=await loadPlayer('test',()=>{},new AbortController().signal);
 assert.equal(data.games.length,1);assert.ok(!calls.includes(archives[0]));assert.deepEqual(data.loadedArchives,[archives[1]]);
 await loadAllTime(data,()=>{});assert.equal(data.games.length,2);assert.equal(calls.filter(u=>u===archives[1]).length,1);assert.equal(calls.filter(u=>u===archives[0]).length,1);
 await loadAllTime(data,()=>{});assert.equal(data.games.length,2);
 }finally{global.fetch=original}
});
test('429 retries after server delay with bounded attempts',async()=>{
 const original=global.fetch;let calls=0;
 try{global.fetch=async()=>++calls===1?new Response('{}',{status:429,headers:{'retry-after':'0.02'}}):new Response('{"ok":true}');
 assert.deepEqual(await api('/player/test'),{ok:true});assert.equal(calls,2);
 }finally{global.fetch=original}
});
