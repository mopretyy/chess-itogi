
import test from 'node:test';
import assert from 'node:assert/strict';
import {pgnMoves,normalize,summarize,resultOf} from '../docs/analytics.js';
import {validUsername,api} from '../docs/api.js';
function game(o={}){return {uuid:'1',rules:'chess',time_class:'rapid',rated:true,end_time:Date.UTC(2026,0,1,12)/1000,pgn:'[ECO "C00"]\n1. e4 e5 2. Nf3 Nc6 3. O-O O-O-O 1-0',white:{username:'Test',rating:1000,result:'win'},black:{username:'Opponent',rating:1200,result:'resigned'},...o}}
test('PGN mainline only; castle belongs to the right side',()=>{
 const pgn='[ECOUrl "fake-O-O-O"]\n1.e4 {O-O} e5 (1...O-O (2. O-O-O)) 2.Nf3 Nc6 $1 3.O-O O-O-O 1-0';
 assert.deepEqual(pgnMoves(pgn),['e4','e5','Nf3','Nc6','O-O','O-O-O']);
 assert.equal(normalize([game({pgn})],'test')[0].castle,'short');
 assert.equal(normalize([game({pgn})],'opponent')[0].castle,'long');
});
test('filter variants, deduplicate, match nickname case-insensitively',()=>{
 assert.equal(normalize([game(),game(),game({uuid:'2',rules:'chess960'}),game({uuid:'3',rules:'oddschess'})],'tEsT').length,1);
 assert.equal(normalize([game()],'nobody').length,0);
});
test('aborted is never a loss; draw reasons and empty counts',()=>{
 assert.equal(resultOf('aborted'),'aborted');
 for(const r of ['agreed','stalemate','repetition','insufficient','50move','timevsinsufficient'])assert.equal(resultOf(r),'draw');
 const r=summarize(normalize([game(),game({uuid:'2',white:{username:'Test',rating:1000,result:'aborted'}})],'test'));
 assert.equal(r.total,2);assert.equal(r.win,1);assert.equal(r.loss,0);assert.equal(r.aborted,1);assert.equal(r.completed,1);
 assert.equal(summarize([]).accuracy,null);assert.equal(summarize([]).averageMoves,null);
});
test('year/control filters, own accuracy only, missing is not zero',()=>{
 const games=normalize([game({accuracies:{white:80,black:90}}),game({uuid:'2'}),game({uuid:'3',time_class:'blitz',accuracies:{black:100}}),game({uuid:'4',end_time:Date.UTC(2025,11,31,23,59)/1000})],'test');
 let r=summarize(games);assert.equal(r.total,3);assert.equal(r.accuracy,80);assert.equal(r.accuracyCount,1);assert.equal(Object.keys(r.monthly).length,12);
 assert.equal(summarize(games,{period:'all'}).total,4);assert.equal(summarize(games,{control:'blitz'}).total,1);
});
test('winning/day streak reset at period boundaries and on non-win',()=>{
 const gs=normalize([0,1,2,4].map((d,i)=>game({uuid:String(i),end_time:Date.UTC(2026,0,1+d)/1000,white:{username:'Test',rating:1000,result:i===2?'aborted':'win'}})),'test');
 const r=summarize(gs);assert.equal(r.winStreak,2);assert.equal(r.dayStreak,3);
});
test('rating chart never mixes time controls or unrated',()=>{
 const gs=normalize([game(),game({uuid:'2',time_class:'blitz',white:{username:'Test',rating:2000,result:'win'}}),game({uuid:'3',rated:false,white:{username:'Test',rating:50,result:'win'}})],'test');
 assert.deepEqual(summarize(gs).ratingSeries,[['2026-01',1000]]);
});
test('nickname permits only documented URL-safe characters',()=>{
 assert.ok(validUsername('Mopreety'));assert.ok(validUsername('player_123-x'));
 for(const u of ['x','<script>','abc/def','a'.repeat(26),'ник','a b'])assert.ok(!validUsername(u));
});
test('API gives useful 404/403 and network error messages',async()=>{
 const original=global.fetch;
 try{
 global.fetch=async()=>new Response('{}',{status:404});await assert.rejects(api('/player/missing'),/не найден/);
 global.fetch=async()=>new Response('{}',{status:403});await assert.rejects(api('/player/test'),/ограничил доступ/);
 global.fetch=async()=>{throw new TypeError('Failed to fetch')};await assert.rejects(api('/player/test'),/Проверь сеть/);
 }finally{global.fetch=original}
});
