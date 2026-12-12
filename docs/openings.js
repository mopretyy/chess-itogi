
// Opening taxonomy, not a rating/ECO heuristic: families come from Chess.com opening URL slugs.
const FAMILIES={
 'French-Defense':'Французская защита','Vienna-Game':'Венская партия','Kings-Pawn-Opening':'Дебют королевской пешки',
 'Queens-Pawn-Opening':'Дебют ферзевой пешки','Scandinavian-Defense':'Скандинавская защита',
 'Sicilian-Defense':'Сицилианская защита','Caro-Kann-Defense':'Защита Каро — Канн',
 'Italian-Game':'Итальянская партия','Ruy-Lopez-Opening':'Испанская партия','Pirc-Defense':'Защита Пирца',
 'Modern-Defense':'Современная защита','Philidor-Defense':'Защита Филидора','Petrovs-Defense':'Русская партия',
 'Bishops-Opening':'Дебют слона','Queens-Gambit-Accepted':'Принятый ферзевый гамбит',
 'Queens-Gambit-Declined':'Отказанный ферзевый гамбит','Queens-Gambit':'Ферзевый гамбит',
 'Kings-Gambit-Accepted':'Принятый королевский гамбит','Kings-Gambit-Declined':'Отказанный королевский гамбит','Kings-Gambit':'Королевский гамбит',
 'Slav-Defense':'Славянская защита','Semi-Slav-Defense':'Полуславянская защита',
 'English-Opening':'Английское начало','Scotch-Game':'Шотландская партия','Scotch-Gambit':'Шотландский гамбит',
 'Four-Knights-Game':'Дебют четырёх коней','Three-Knights-Opening':'Дебют трёх коней','Two-Knights-Defense':'Защита двух коней',
 'Alekhines-Defense':'Защита Алехина','Nimzowitsch-Defense':'Защита Нимцовича','Nimzo-Indian-Defense':'Защита Нимцовича',
 'Kings-Indian-Defense':'Староиндийская защита','Kings-Indian-Attack':'Староиндийское начало','Queens-Indian-Defense':'Новоиндийская защита',
 'Grunfeld-Defense':'Защита Грюнфельда','Dutch-Defense':'Голландская защита','Benoni-Defense':'Защита Бенони',
 'London-System':'Лондонская система','Colle-System':'Система Колле','Reti-Opening':'Дебют Рети',
 'Bird-Opening':'Дебют Берда','Birds-Opening':'Дебют Берда','Larsens-Opening':'Дебют Ларсена',
 'Van-t-Kruijs-Opening':'Дебют Ван Круйса','Hungarian-Opening':'Венгерское начало','Polish-Opening':'Дебют Сокольского',
 'Giuoco-Piano-Game':'Итальянская партия','Giuoco-Pianissimo':'Итальянская партия','Evans-Gambit':'Гамбит Эванса',
 'Center-Game':'Центральный дебют','Danish-Gambit':'Северный гамбит','Ponziani-Opening':'Дебют Понциани',
 'Ware-Opening':'Дебют Уэра','Grob-Opening':'Атака Гроба','Owen-Defense':'Защита Оуэна','Owens-Defense':'Защита Оуэна'
};
const keys=Object.keys(FAMILIES).sort((a,b)=>b.length-a.length);
export function openingInfo(url='',eco='—'){
 let slug='';try{slug=decodeURIComponent(String(url).split('/openings/')[1]||'').split(/[?#]/)[0]}catch{}
 if(!slug)return {key:'unknown',name:'Дебют не указан',eco,slug:''};
 let family=keys.find(k=>slug===k||slug.startsWith(k+'-')||slug.startsWith(k+'...'));
 // API also calls some Sicilian branches "Alapin-Sicilian-Defense".
 if(!family&&slug.includes('Sicilian-Defense'))family='Sicilian-Defense';
 const match=slug.match(/^(.+?-(?:Defense|Opening|Game|Gambit|Attack|System|Countergambit))(?=-|\.|$)/);
 family=family||match?.[1]||slug.split(/\.\.\.|-\d/)[0];
 return {key:family,name:FAMILIES[family]||family.replaceAll('-',' '),eco,slug};
}
export function groupOpenings(games,side){
 const groups=new Map();
 for(const g of games){if(side&&g.side!==side)continue;const info=g.openingFamily||openingInfo(g.eco,g.ecoCode);let b=groups.get(info.key);
  if(!b){b={key:info.key,name:info.name,total:0,win:0,draw:0,loss:0,aborted:0,ecos:new Set()};groups.set(info.key,b)}
  b.total++;b[g.result]++;if(g.ecoCode!=='—')b.ecos.add(g.ecoCode);
 }
 return [...groups.values()].map(b=>{const codes=[...b.ecos].sort();return {...b,ecos:codes,eco:codes[0]||'—',ecoRange:codes.length>1?`${codes[0]}–${codes.at(-1)}`:codes[0]||'—'}}).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'ru'));
}
