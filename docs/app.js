
import {CONTROLS,normalize,summarize,prioritizeOpponents} from './analytics.js';
import {api,loadPlayer,loadAllTime,validUsername} from './api.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('ru-RU');
const fmt=(n,d=0)=>n==null?'—':new Intl.NumberFormat('ru-RU',{maximumFractionDigits:d,minimumFractionDigits:d}).format(n);
const pct=b=>b.win+b.draw+b.loss?100*b.win/(b.win+b.draw+b.loss):null;
const num=n=>nf.format(n);
const date=t=>new Date(t*1000).toLocaleDateString('ru-RU',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
const monthName=m=>new Date(m+'-01T00:00:00Z').toLocaleDateString('ru-RU',{month:'short',year:'2-digit',timeZone:'UTC'}).replace(' г.','');
const region=new Intl.DisplayNames(['ru'],{type:'region'});
let data=null,normalized=[],period='2026',control='all',chartMode='games',ratingControl='rapid',demo=false,controller=null,geoBusy=false,geoController=null,archiveController=null,openingColor='white',lastUser='',geoPaused=false,geoError='',geoLimit=2000,geoAttempts=new Set(),geoRenderTimer=null;
const countries=new Map();
let mapFeatures=null,iso3=null;
const leagues={Legend:'Легенда',Champion:'Чемпион',Elite:'Элита',Crystal:'Кристалл',Pearl:'Жемчуг',Stone:'Камень',Bronze:'Бронза',Silver:'Серебро',Wood:'Дерево'};
function countryName(code){try{return region.of(code)||code}catch{return code}}
const leagueName=n=>leagues[n]||'Не указана';
const metric=(value,label,sub='',attr='')=>`<div class="metric" ${attr}><strong>${value}</strong><span>${label}</span><small>${sub}</small></div>`;
const card=(title,body,sub='',attrs='')=>`<article class="card" ${attrs}><h3>${title}</h3>${sub?`<p class="card-sub">${sub}</p>`:''}${body}</article>`;
const svg=(body,w=600,h=200,label='График')=>`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
const text=(x,y,t,anchor='start',size=11)=>`<text x="${x}" y="${y}" fill="#aaa7a4" font-size="${size}" font-family="Arial" text-anchor="${anchor}">${esc(t)}</text>`;
function stack(b){const n=b.win+b.draw+b.loss;if(!n)return '<div class="stack"></div>';return `<div class="stack" aria-label="${b.win} побед, ${b.draw} ничьих, ${b.loss} поражений"><i style="width:${b.win/n*100}%"></i><i style="width:${b.draw/n*100}%;background:#92918e"></i><i style="width:${b.loss/n*100}%;background:#c55b53"></i></div>`}
function table(headers,rows,label){return `<details class="table-details"><summary>Данные таблицей</summary><div class="data-table-wrap" tabindex="0" role="region" aria-label="${esc(label)}"><table class="data-table"><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`}
function lineChart(points){
 if(!points.length)return '<p class="empty">Нет рейтинговых партий в этом контроле.</p>';
 let min=Math.floor(Math.min(...points.map(p=>p[1]))/100)*100-50,max=Math.ceil(Math.max(...points.map(p=>p[1]))/100)*100+50;
 const x=i=>45+i*510/Math.max(1,points.length-1),y=v=>145-(v-min)/(max-min)*120;
 let body='';for(let i=0;i<4;i++){let v=Math.round(min+(max-min)*i/3);body+=`<path d="M40 ${y(v)}H570" stroke="#484541"/>`+text(32,y(v)+4,num(v),'end',10)}
 const pts=points.map((p,i)=>`${x(i)},${y(p[1])}`).join(' ');
 body+=`<polygon points="45,145 ${pts} ${x(points.length-1)},145" fill="#81b64c" opacity=".08"/><polyline points="${pts}" fill="none" stroke="#a3c96a" stroke-width="3"/>`;
 points.forEach((p,i)=>{body+=`<circle cx="${x(i)}" cy="${y(p[1])}" r="3.5" fill="#a3c96a"><title>${esc(p[0])}: ${num(p[1])}</title></circle>`;if(i%Math.max(1,Math.ceil(points.length/6))===0)body+=text(x(i),174,monthName(p[0]),'middle',10)});
 return svg(body,600,185,'Рейтинг в последней рейтинговой партии каждого месяца')+table(['Месяц','Рейтинг'],points.map(p=>[esc(p[0]),num(p[1])]),'Рейтинг по месяцам');
}
function monthlyChart(r){
 const entries=Object.entries(r.monthly),values=entries.map(([,m])=>chartMode==='games'?m.total:m.accuracyCount?m.accuracySum/m.accuracyCount:null);
 if(!entries.length)return '<p class="empty">Нет партий в этом периоде.</p>';
 const max=chartMode==='games'?Math.max(1,...values):100,width=510/entries.length;let body='';
 [0,.5,1].forEach(f=>body+=`<path d="M38 ${145-f*120}H570" stroke="#484541" opacity=".7"/>`+text(30,149-f*120,fmt(max*f,0),'end',10));
 entries.forEach(([key,m],i)=>{const v=values[i],x=43+i*width,y=145-(v||0)/max*120;
  body+=`<rect x="${x}" y="${y}" width="${Math.max(3,width*.6)}" height="${145-y}" rx="2" fill="${chartMode==='games'?'#8b91ae':'#a3c96a'}"><title>${key}: ${v===null?'нет данных':fmt(v,chartMode==='games'?0:1)}${chartMode==='accuracy'?` · ${m.accuracyCount} разобранных`:''}</title></rect>`;
  if(i%Math.max(1,Math.ceil(entries.length/6))===0)body+=text(x,173,monthName(key),'start',10);
 });
 return svg(body,600,185,chartMode==='games'?'Количество партий по месяцам':'Средняя точность по месяцам')+table(['Месяц','Партии','Разобрано','Точность'],entries.map(([key,m])=>[key,num(m.total),num(m.accuracyCount),m.accuracyCount?fmt(m.accuracySum/m.accuracyCount,1):'—']),'Партии и точность по месяцам');
}
const oppLabels=['Ниже на 200+','Ниже на 51–199','В пределах ±50','Выше на 51–199','Выше на 200+'];
function opponentChart(r){
 let body='';r.opponents.forEach((b,i)=>{const x=44+i*104,n=b.win+b.draw+b.loss;let y=15;for(const [v,col] of [[b.loss,'#c55b53'],[b.draw,'#92918e'],[b.win,'#81b64c']]){const h=n?v/n*135:0;body+=`<rect x="${x}" y="${y}" width="74" height="${h}" fill="${col}"><title>${oppLabels[i]}: ${b.win} побед / ${b.draw} ничьих / ${b.loss} поражений</title></rect>`;y+=h}if(!n)body+=text(x+37,92,'—','middle',19);body+=text(x+37,171,oppLabels[i],'middle',9)+text(x+37,189,`${num(n)} партий`,'middle',10)});
 return svg(body,600,203,'Результаты в зависимости от разницы рейтингов')+'<div class="legend"><span class="green">Победы</span><span class="gray">Ничьи</span><span class="red">Поражения</span></div>'+table(['Разница','Победы','Ничьи','Поражения'],r.opponents.map((b,i)=>[oppLabels[i],num(b.win),num(b.draw),num(b.loss)]),'Соперники и рейтинг');
}
function heatmap(r){
 const labels=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];let s='<div class="heat-scroll" tabindex="0" role="region" aria-label="Победы по дням и часам — местное время"><div class="heat-grid">';
 r.heat.forEach((row,i)=>{s+=`<span class="heat-label">${labels[i]}</span>`;row.forEach((b,j)=>{const rate=pct(b);const color=!b.total?'#3c3a34':rate===null?'#49473d':rate<25?'#4d5b39':rate<50?'#627d43':rate<75?'#81a64d':'#a4cf69';s+=`<div class="heat-cell" style="background:${color}" title="${labels[i]}, ${j}:00 · ${b.total} партий · ${fmt(rate,0)}% побед"></div>`})});
 s+='</div><div class="heat-times"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23</span></div></div>';
 let best=null;r.heat.forEach((row,i)=>row.forEach((b,j)=>{if(b.win+b.draw+b.loss>=5&&(!best||pct(b)>pct(best.b)||(pct(b)===pct(best.b)&&b.total>best.b.total)))best={b,i,j}}));
 return s+`<div class="insight"><b>${best?`${labels[best.i]}, ${String(best.j).padStart(2,'0')}:00–${String(best.j+1).padStart(2,'0')}:00`:'Пока мало данных для лучшего часа'}</b><span>${best?`${fmt(pct(best.b),0)}% побед · ${best.b.total} партий в этой ячейке. Минимум 5 для сравнения.`:'Сравниваем часы, в которых сыграно хотя бы 5 завершённых партий.'} Это наблюдение, а не прогноз.</span></div>`+table(['День','Час','Партии','Победы'],r.heat.flatMap((row,i)=>row.flatMap((b,j)=>b.total?[[labels[i],`${j}:00`,b.total,b.win]]:[])),'Шахматный календарь');
}
function profileHtml(){
 const p=data.profile,code=p.country?.split('/').at(-1)||'',premium=p.status==='premium'?'Премиум':p.status==='basic'?'Базовый аккаунт':p.status?.includes('closed')?'Закрытый аккаунт':'Тип аккаунта не указан';
 const avatar=typeof p.avatar==='string'&&/^https:\/\/images\.chesscomfiles\.com\//.test(p.avatar)?esc(p.avatar):'assets/wn.svg';
 const best=data.stats.chess_rapid;
 return `<section class="profile"><div class="avatar ${avatar==='assets/wn.svg'?'fallback':''}"><img src="${avatar}" alt="Аватар ${esc(p.username)}" referrerpolicy="no-referrer"></div><div class="profile-text"><div>${p.title?`<span class="title-badge">${esc(p.title)}</span>`:''}<h2>${esc(p.username)}</h2>${code?`<span class="country-code" title="${esc(countryName(code))}">${esc(code)}</span>`:''}</div><p>${premium} · Лига «${leagueName(p.league)}»</p><small>С ${date(p.joined)}${code?' · '+esc(countryName(code)):''}${demo?' · Вымышленный игрок':''}</small></div><div class="profile-rating"><strong>${fmt(best?.last?.rating)}</strong><span>Рапид · лучший ${fmt(best?.best?.rating)}</span></div></section>`;
}
function ratingCards(r){
 return '<div class="ratings">'+Object.entries(CONTROLS).map(([key,label])=>{const v=data.stats['chess_'+key],b=r.byControl[key];return `<div class="rating"><span>${label}</span><strong>${fmt(v?.last?.rating)}</strong><small>Лучший: ${fmt(v?.best?.rating)}</small><div class="record">${b?`${num(b.win)} / ${num(b.draw)} / ${num(b.loss)}`:'0 / 0 / 0'}</div><small>победы / ничьи / поражения</small>${b?.aborted?`<small>Отменено: ${b.aborted}</small>`:''}</div>`}).join('')+'</div>';
}
function render(){
 if(!data)return;
 const r=summarize(normalized,{period,control});let ratingReport=control==='all'?summarize(normalized,{period,control:ratingControl}):r;
 if(control==='all')r.ratingControl=ratingControl;
 const growth=ratingReport.ratingChange,n=r.completed;
 const subtitle=period==='all'?'Всё время':'2026 год';
 let ratings=card('Рейтинг по контролям',ratingCards(r),'Рейтинги — текущие и лучшие за всё время. Результаты — за выбранный период и контроль.','id="ratings"');
 let chart=card('Рост рейтинга',`${control==='all'?`<label class="sr-only" for="rating-control">Контроль графика рейтинга</label><select id="rating-control">${Object.entries(CONTROLS).map(([k,v])=>`<option value="${k}" ${ratingControl===k?'selected':''}>${v}</option>`).join('')}</select>`:''}<div class="rating-chart-summary">${CONTROLS[ratingReport.ratingControl]} · ${growth===null?'мало данных':(growth>=0?'+':'')+fmt(growth)+' пунктов'} между первой и последней партией</div>${lineChart(ratingReport.ratingSeries)}<p class="chart-caption">Рейтинг перед партией из архива, не оценка после неё. Только рейтинговые партии одного контроля.</p>`);
 let monthly=card('Партии и точность',`<div class="mini-tabs" role="group" aria-label="Показатель по месяцам"><button data-chart="games" aria-pressed="${chartMode==='games'}">Партии</button><button data-chart="accuracy" aria-pressed="${chartMode==='accuracy'}">Точность</button></div>${monthlyChart(r)}<div class="acc-note">Средняя точность — <b>${fmt(r.accuracy,1)}</b> · разобрано ${num(r.accuracyCount)} из ${num(r.total)} партий. Отсутствующие значения не считаем нулём.</div>`,'Точность — только для уже разобранных на Chess.com партий');

 const openingGroups=r.openingsByColor[openingColor];
 const openingRows=openingGroups.slice(0,6).map(b=>`<div class="opening"><span class="eco">${esc(b.eco)}</span><b class="opening-name">${esc(b.name)}<small>ECO ${esc(b.ecoRange)}</small></b><span class="games-count">${num(b.total)}</span>${stack(b)}<strong>${fmt(pct(b),0)}%</strong></div>`).join('');
 const openings=card('Твои дебюты',`<div class="mini-tabs" role="group" aria-label="Цвет в дебютах"><button data-opening-color="white" aria-pressed="${openingColor==='white'}">Белыми</button><button data-opening-color="black" aria-pressed="${openingColor==='black'}">Чёрными</button></div><div class="table-head"><span>Семейство / диапазон ECO</span><span>Партии / победы</span></div>${openingRows||'<p class="empty">Нет партий этим цветом.</p>'}`+table(['Семейство','ECO','Партии','Победы','Ничьи','Поражения'],openingGroups.map(b=>[esc(b.name),esc(b.ecoRange),b.total,b.win,b.draw,b.loss]),'Все дебюты выбранного цвета'),'Семейства из названий Chess.com, отдельно за каждый цвет. Варианты объединены.');
 let castling=card('Рокировка и результат',Object.entries({short:'Короткая рокировка',long:'Длинная рокировка',none:'Без рокировки'}).map(([k,v])=>{const b=r.castling[k];return `<div class="castle"><span>${v} <small>· ${b.total}</small></span><strong>${fmt(pct(b),0)}%</strong></div>${stack(b)}`}).join('')+'<small class="muted">Доля побед среди завершённых партий · рокировка только твоей стороны по ходам PGN.</small>');
 const lengthMax=Math.max(1,...r.lengths);
 let streaks=card('Длина партий и серии',`<div class="streaks">${metric(fmt(r.averageMoves,1),'хода в среднем')}${metric(num(r.winStreak),'побед подряд')}</div><div class="length-bars">${r.lengths.map((v,i)=>`<div><i style="height:${v/lengthMax*72}px" title="${num(v)} партий"></i><span>${['0–15','16–25','26–35','36–45','46+'][i]}</span></div>`).join('')}</div><small class="muted">Длина — номер достигнутого хода (включая неполный). Серия активности: ${r.dayStreak} дней подряд по UTC.</small>`);
 const whites=r.games.filter(g=>g.side==='white'),blacks=r.games.filter(g=>g.side==='black');
 const rate=gs=>{const c=gs.filter(g=>g.result!=='aborted');return c.length?100*c.filter(g=>g.result==='win').length/c.length:null};
 let wins=card('Как ты побеждаешь',`<div class="win-card"><div class="donut" style="--win:${n?r.win/n*100:0}%;--draw:${n?(r.win+r.draw)/n*100:0}%"><div><strong>${fmt(pct(r),1)}%</strong><small>побед</small></div></div><div><p><b class="green">${num(r.win)}</b> побед</p><p><b>${num(r.draw)}</b> ничьих</p><p><b class="red">${num(r.loss)}</b> поражений</p></div></div><div class="by-color"><span>Белыми <b>${fmt(rate(whites),1)}%</b></span><span>Чёрными <b>${fmt(rate(blacks),1)}%</b></span></div><small class="muted">Отменённые (${r.aborted}) не входят в долю побед.</small>`);
 $('#report-root').innerHTML=`<section class="report" id="overview"><div class="report-top"><div><span class="eyebrow">💡 ${demo?'ПРИМЕР · ВСЕ ДАННЫЕ ВЫМЫШЛЕНЫ':'ТВОЙ ЛИЧНЫЙ ОТЧЁТ'}</span><h1 tabindex="-1">Твой шахматный ${period==='all'?'путь':'2026'}</h1></div><div class="report-actions"><button class="secondary" id="new-player">Другой ник</button><button class="secondary" id="share">Поделиться итогами</button></div></div><div id="share-status" role="status" class="share-note"></div>${demo?'<div class="notice">Это пример интерфейса. Игрок alex_volkov и все его данные вымышлены. Введи свой ник, чтобы увидеть реальные итоги.</div>':''}${profileHtml()}<div class="filters"><div class="tabs" role="group" aria-label="Контроль времени">${Object.entries({all:'Все партии',...CONTROLS}).map(([k,v])=>`<button data-control="${k}" aria-pressed="${control===k}">${v}</button>`).join('')}</div><label><span class="sr-only">Период отчёта</span><select id="period" class="period"><option value="2026" ${period==='2026'?'selected':''}>2026 год</option><option value="all" ${period==='all'?'selected':''}>Всё время</option></select></label></div><p class="chart-caption" style="margin:-7px 0 18px">По ${r.games.length?date(r.games.at(-1).end_time):'выбранному периоду'} включительно · стандартные шахматы · рейтинговые и товарищеские партии</p>${!r.total?'<div class="notice">За этот период и контроль партий нет. Попробуй «Всё время» или другой контроль.</div>':''}<div class="summary">${metric(num(r.total),'партий '+(period==='all'?'за всё время':'за год'),`${num(r.win+r.draw+r.loss)} завершено · ${r.aborted} отменено`,'data-testid="total"')}${metric(fmt(pct(r),1)+'%','побед',`${num(r.win)} побед · ${num(r.draw)} ничьих · ${num(r.loss)} поражений`,'data-testid="winrate"')}${metric(fmt(r.accuracy,1),'средняя точность',`По ${num(r.accuracyCount)} разобранным партиям`,'data-testid="accuracy"')}${metric(growth===null?'—':(growth>=0?'+':'')+num(growth),'к рейтингу · '+CONTROLS[ratingReport.ratingControl],growth===null?'Недостаточно рейтинговых партий':`${num(ratingReport.ratingFirst)} → ${num(ratingReport.ratingLast)} · от первой до последней партии`,'data-testid="growth"')}</div>${ratings}<div class="grid">${chart}${monthly}</div><h2 class="section-label" id="style">Твой стиль игры</h2><div class="grid">${openings}${card('Результат против рейтинга',opponentChart(r),'Рейтинг соперника относительно твоего · отменённые исключены')}</div><h2 class="section-label" id="calendar">Твой шахматный календарь</h2><div class="grid">${card('Когда ты играешь лучше',heatmap(r),'Доля побед по дням недели и часам · '+r.calendarLabel)}${card('Шахматы без границ','<div id="geo-content"></div>','Текущие страны из публичных профилей соперников','id="geography"')}</div><div class="grid three">${castling}${streaks}${wins}</div><div class="closing"><h2>В новом году — на ход сильнее.</h2><span>Открытые данные. Только твои шахматы.</span></div></section>`;
 bindReport();renderGeo(r);window.__reportMetrics={total:r.total,win:r.win,draw:r.draw,loss:r.loss,aborted:r.aborted,accuracy:r.accuracy,accuracyCount:r.accuracyCount,averageMoves:r.averageMoves,winStreak:r.winStreak,dayStreak:r.dayStreak,byControl:r.byControl,monthly:r.monthly,castling:r.castling};document.title=`${data.profile.username} — ${subtitle} · Шахматные итоги`;
 const avatar=$('.profile .avatar img');avatar?.addEventListener('error',()=>{avatar.src='assets/wn.svg';avatar.parentElement.classList.add('fallback')},{once:true});
}
function updateUrl(){if(demo)return;const u=new URL(location.href);u.search='';u.searchParams.set('nick',data.profile.username.toLowerCase());u.searchParams.set('period',period);if(control!=='all')u.searchParams.set('control',control);u.hash='';history.replaceState(null,'',u)}
function bindReport(){
 $('#new-player').onclick=reset;
 $('#share').onclick=async()=>{const url=new URL(location.href);if(demo){url.search='?example=1'}else updateUrl();const value=demo?url.href:location.href;try{await navigator.clipboard.writeText(value);$('#share-status').textContent='Ссылка скопирована. По ней откроется отчёт для этого ника.'}catch{$('#share-status').textContent='Скопируй адрес из строки браузера: '+value}};
 $('#period').onchange=e=>changePeriod(e.target.value);
 document.querySelectorAll('[data-control]').forEach(b=>b.onclick=()=>{control=b.dataset.control;render();updateUrl()});
 document.querySelectorAll('[data-chart]').forEach(b=>b.onclick=()=>{chartMode=b.dataset.chart;render()});
 document.querySelectorAll('[data-opening-color]').forEach(b=>b.onclick=()=>{openingColor=b.dataset.openingColor;render()});
 if($('#rating-control'))$('#rating-control').onchange=e=>{ratingControl=e.target.value;render()};
}
function geoSummary(r){
 const counts={};let covered=0,known=0;for(const g of r.games){const nick=g.opp.username.toLowerCase();if(!countries.has(nick))continue;covered++;const code=countries.get(nick);if(code){known++;counts[code]=(counts[code]||0)+1}}
 const unique=[...new Set(r.games.map(g=>g.opp.username.toLowerCase()))];return {counts,covered,known,unique,pending:prioritizeOpponents(r.games,countries)};
}
function renderMap(counts){
 if(!mapFeatures||!iso3)return '<div class="empty">Карта готовится…</div>';
 const vals={};for(const [code,n]of Object.entries(counts))vals[iso3[code]]=n;const max=Math.max(1,...Object.values(vals));
 const reverse=Object.fromEntries(Object.entries(iso3).map(([a,b])=>[b,a]));let b='';for(const f of mapFeatures){if(['ATA','ATF'].includes(f.id))continue;const n=vals[f.id]||0,color=!n?'#46443e':n/max>.6?'#a3cf72':n/max>.2?'#81a64e':n/max>.05?'#637c47':'#53633f';const polys=f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[f.geometry.coordinates];for(const poly of polys){const d='M'+poly[0].map(([lon,lat])=>`${((lon+180)*1.5).toFixed(1)},${((85-lat)*1.5).toFixed(1)}`).join('L')+'Z';b+=`<path d="${d}" fill="${color}" stroke="#312e2b" stroke-width=".65"><title>${esc(reverse[f.id]?countryName(reverse[f.id]):'Регион')}: ${n}</title></path>`}}
 return svg(b,540,218,'Карта указанных стран соперников; яркость соответствует количеству партий');
}

function renderGeo(r=summarize(normalized,{period,control})){
 const el=$('#geo-content');if(!el)return;const g=geoSummary(r),entries=Object.entries(g.counts).sort((a,b)=>b[1]-a[1]);
 const resolved=g.unique.length-g.pending.length,cap=geoAttempts.size>=geoLimit;
 el.innerHTML=`<div class="map-wrap">${renderMap(g.counts)}</div><div class="country-list">${entries.slice(0,3).map(([code,n])=>`<span>${esc(countryName(code))} <b>${num(n)}</b></span>`).join('')||'<span>Узнаём страны соперников…</span>'}</div><div class="geo-progress-row"><span>${geoBusy?'Загружаем страны':geoPaused?'Загрузка остановлена':g.pending.length?'Карта частичная':'Страны загружены'} · ${num(resolved)} / ${num(g.unique.length)} профилей</span>${!demo&&g.pending.length?`<button class="geo-inline" id="load-countries">${geoBusy?'Остановить':geoError?'Повторить':cap?'Догрузить':'Продолжить'}</button>`:''}</div><progress class="geo-progress" aria-label="Прогресс загрузки стран соперников" max="${Math.max(1,g.unique.length)}" value="${resolved}"></progress><p class="geo-status">${entries.length} стран · страна известна для ${num(g.known)} из ${num(r.total)} партий.<br>Страна указана самими игроками, не геолокация.${cap&&g.pending.length?' Лимит 2 000 профилей на этап; можно догрузить.':''}${demo?' Демонстрационные страны вымышлены.':''}</p>${entries.length?table(['Страна','Партии'],entries.map(([c,n])=>[esc(countryName(c)),num(n)]),'Страны соперников'):''}<p id="geo-error" class="geo-status" role="status">${esc(geoError)}</p>`;
 if($('#load-countries'))$('#load-countries').onclick=()=>{if(geoBusy){geoPaused=true;geoController?.abort()}else{geoPaused=false;if(cap)geoLimit+=2000;loadCountries()}};
}
function scheduleGeoRender(){
 if(geoRenderTimer)return;geoRenderTimer=setTimeout(()=>{geoRenderTimer=null;if(data)renderGeo()},250);
}
async function loadCountries(){
 if(demo||!data||geoBusy||geoPaused)return;
 const pending=prioritizeOpponents(normalized,countries).slice(0,Math.max(0,geoLimit-geoAttempts.size));
 if(!pending.length){renderGeo();return}
 geoBusy=true;geoError='';const current=new AbortController();geoController=current;const signal=current.signal;renderGeo();let next=0;
 async function worker(){
  while(next<pending.length&&!signal.aborted){
   const user=pending[next++];geoAttempts.add(user);
   try{
    const p=await api('/player/'+encodeURIComponent(user),{signal});
    if(signal.aborted)return;const code=p.country?.split('/').at(-1)||null;countries.set(user,code);
    try{localStorage.setItem('chess-itogi-country:'+user,JSON.stringify({code,at:Date.now()}))}catch{}
   }catch(e){if(e.name==='AbortError')return;if(e.status===404)countries.set(user,null);else throw e}
   scheduleGeoRender();await new Promise(resolve=>setTimeout(resolve,150));
  }
 }
 try{await Promise.all([worker(),worker()])}
 catch(e){if(e.name!=='AbortError'){geoError=e.message;geoPaused=true;current.abort()}}
 finally{if(geoController===current){geoBusy=false;geoController=null;if(data){renderGeo();if(!geoPaused&&geoAttempts.size<geoLimit&&prioritizeOpponents(normalized,countries).length)queueMicrotask(loadCountries)}}}
}
async function changePeriod(nextPeriod){
 if(nextPeriod==='all'&&data.archives?.some(a=>!data.loadedArchives.includes(a))){
  archiveController?.abort();const current=new AbortController();archiveController=current;
  const el=$('#archive-progress');el.hidden=false;
  const progress=t=>{el.innerHTML=`<span>${esc(t)} Остальные годы.</span> <button class="geo-inline" id="cancel-archives">Отменить</button>`;$('#cancel-archives').onclick=()=>current.abort()};
  $('#period').disabled=true;
  const original=data;
  try{await loadAllTime(original,progress,current.signal);if(current.signal.aborted||data!==original)return;normalized=normalize(data.games,data.profile.username);cacheCountries();period='all';render();updateUrl();if(!geoPaused)loadCountries()}
  catch(e){if(e.name!=='AbortError'&&!current.signal.aborted&&data===original)showError(e.message,true)}
  finally{if(archiveController===current){el.hidden=true;if($('#period')){$('#period').disabled=false;$('#period').value=period}archiveController=null}}
 }else{period=nextPeriod;render();updateUrl()}
}
async function prepareMap(){try{const [w,c]=await Promise.all([fetch('assets/world.json').then(r=>r.json()),fetch('assets/country-iso.json').then(r=>r.json())]);mapFeatures=w.features;iso3=c;if(data)renderGeo()}catch{if($('#geo-content'))$('#geo-content').textContent='Не удалось загрузить карту. Попробуй обновить страницу.'}}
function cacheCountries(){for(const g of normalized){const user=g.opp.username.toLowerCase();try{const v=JSON.parse(localStorage.getItem('chess-itogi-country:'+user));if(v&&Date.now()-v.at<604800000)countries.set(user,v.code)}catch{}}}
function reset(){
 controller?.abort();geoController?.abort();archiveController?.abort();geoBusy=false;geoPaused=false;geoError='';geoLimit=2000;geoAttempts.clear();archiveController=null;$('#archive-progress').hidden=true;data=null;normalized=[];demo=false;countries.clear();$('#report-root').innerHTML='';$('#landing').hidden=false;$('#load-state').hidden=true;$('#error').hidden=true;history.replaceState(null,'',location.pathname);document.title='Шахматные итоги 2026 — твой год за доской';$('#nickname').focus();window.scrollTo({top:0,behavior:'instant'});
}
async function start(user){
 if(!validUsername(user)){showError('Ник: от 2 до 25 латинских букв, цифр, дефисов или подчёркиваний.');return}
 controller?.abort();geoController?.abort();archiveController?.abort();geoBusy=false;geoPaused=false;geoError='';geoLimit=2000;geoAttempts.clear();lastUser=user;controller=new AbortController();const current=controller;demo=false;countries.clear();$('#error').hidden=true;$('#landing').hidden=true;$('#report-root').innerHTML='';$('#load-state').hidden=false;window.scrollTo({top:0,behavior:'instant'});
 try{const loaded=await loadPlayer(user,t=>{if(controller===current)$('#progress').textContent=t},current.signal,period);if(current.signal.aborted||controller!==current)return;data=loaded;normalized=normalize(data.games,user);cacheCountries();$('#load-state').hidden=true;render();updateUrl();loadCountries();$('.report h1').focus({preventScroll:true});$('#overview').scrollIntoView({behavior:'instant'});}
 catch(e){if(e.name==='AbortError'||current.signal.aborted||controller!==current)return;$('#load-state').hidden=true;$('#landing').hidden=false;showError(e.message,true)}
}

function showError(msg,retry=false){
 $('#error').innerHTML=`<p>${esc(msg)}</p>${retry?'<p class="error-hint">Проверь сеть и блокировщик. Если используешь VPN, попробуй отключить его или открыть другой браузер.</p><div class="error-actions"><button id="retry-api" class="secondary">Повторить</button><a href="?example=1" id="error-example">Посмотреть пример →</a></div>':''}`;
 $('#error').hidden=false;$('#error').scrollIntoView({block:'center'});
 if($('#retry-api'))$('#retry-api').onclick=()=>start(lastUser);
 if($('#error-example'))$('#error-example').onclick=e=>{e.preventDefault();showDemo()};
}
function demoData(){
 const games=[];let index=0;for(let m=1;m<=12;m++){const count=[74,92,86,110,80,120,94,112,105,119,125,131][m-1];for(let j=0;j<count;j++){
 const side=index%2?'black':'white',result=index%100<55?'win':index%100<60?'agreed':'resigned',myRating=1480+Math.round(index/1248*304);
 const me={username:'alex_volkov',rating:myRating,result},opp={username:'example_opponent_'+(index%20),rating:myRating+(index%5-2)*120,result:result==='win'?'resigned':result==='agreed'?'agreed':'win'};
 games.push({uuid:'demo-'+index,url:'demo-'+index,rules:'chess',eco:'https://www.chess.com/openings/'+['Italian-Game','Caro-Kann-Defense','Queens-Pawn-Opening','Sicilian-Defense'][index%4],rated:true,time_class:['blitz','blitz','rapid','bullet','daily'][index%5],end_time:Date.UTC(2026,m-1,1+j%27,10+j%14)/1000,pgn:'[ECO "'+['C50','B12','D02','B20'][index%4]+'"]\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. O-O Bc5 1-0',white:side==='white'?me:opp,black:side==='black'?me:opp,...(index%3?{accuracies:{[side]:74+index%13}}:{})});index++;
 }}return {profile:{username:'alex_volkov',joined:1575158400,status:'premium',country:'https://api.chess.com/pub/country/RU',league:'Legend'},stats:{chess_bullet:{last:{rating:1612},best:{rating:1688}},chess_blitz:{last:{rating:1784},best:{rating:1826}},chess_rapid:{last:{rating:1921},best:{rating:1954}},chess_daily:{last:{rating:1506},best:{rating:1560}}},games};
}
function showDemo(){controller?.abort();geoController?.abort();archiveController?.abort();archiveController=null;$('#archive-progress').hidden=true;geoBusy=false;geoPaused=true;geoError='';demo=true;period='2026';control='all';data=demoData();normalized=normalize(data.games,'alex_volkov');countries.clear();for(let i=0;i<20;i++)countries.set('example_opponent_'+i,['RU','IN','US','DE','BR','TR','FR','KZ','ES','CN'][i%10]);$('#landing').hidden=true;$('#load-state').hidden=true;$('#error').hidden=true;history.replaceState(null,'',location.pathname+'?example=1');render();$('.report h1').focus({preventScroll:true});$('#overview').scrollIntoView({behavior:'instant'})}
$('#nickname-form').onsubmit=e=>{e.preventDefault();period='2026';control='all';start($('#nickname').value.trim().toLowerCase())};
$('#cancel-load').onclick=reset;$('#show-example').onclick=showDemo;
document.querySelector('a[href="#features"]').onclick=e=>{e.preventDefault();if(data)reset();$('#features').scrollIntoView()};
$('#example-link').onclick=e=>{e.preventDefault();if(data)reset();$('#example').scrollIntoView()};
document.querySelectorAll('.sidebar nav a').forEach(a=>a.onclick=e=>{document.querySelectorAll('.sidebar nav a').forEach(l=>l.classList.remove('active'));a.classList.add('active');if(!data){e.preventDefault();$('#features').scrollIntoView()}});
$('#board').innerHTML=Array.from({length:64},(_,i)=>`<i style="background:${(Math.floor(i/8)+i%8)%2?'#769656':'#eeeed2'}"></i>`).join('');
$('.garland').innerHTML=Array.from({length:20},(_,i)=>`<i style="left:${2+i*5}%"></i>`).join('');
$('.snowfall').innerHTML=Array.from({length:18},(_,i)=>`<i style="left:${(i*43+7)%100}%;top:${i%3*20}px;animation-delay:-${i*1.7}s;animation-duration:${12+i%5}s"></i>`).join('');
prepareMap();
const params=new URLSearchParams(location.search);
if(params.get('example')==='1')showDemo();else if(params.has('nick')){period=params.get('period')==='all'?'all':'2026';control=Object.hasOwn(CONTROLS,params.get('control'))?params.get('control'):'all';$('#nickname').value=params.get('nick');start(params.get('nick').toLowerCase())}
