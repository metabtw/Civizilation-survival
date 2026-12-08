import {decorate} from './icons.js';
import {createBattle} from './battle.js';
import {cityPlots,paintSettlement} from './settlement.js';
import {assetPath,mapIndex,portraitIndex,portraitUrl,terrainUrl} from './visuals.js';

import {achievements,BUILDING_MAX,buildingPrice,challengeFor,synergies} from './rules.js';
import {loadProfile,persistProfile,trackMetrics} from './profile.js';
import {downloadBlob,reportCard,shareReport} from './share.js';

const $ = selector => document.querySelector(selector);
const fmt = number => Math.round(number).toLocaleString('tr-TR');
async function loadData(){
  const response=await fetch('data.json');
  if(!response.ok)throw new Error('HTTP '+response.status);
  return response.json();
}
const data = await loadData().catch(()=>{
  const failure=document.createElement('section');
  failure.className='entry';
  failure.innerHTML='<h1>Oyun verisi yüklenemedi</h1><p>Sayfayı yenile veya çevrimdışı Otuken.html dosyasını aç.</p><div class="actions"><button class="primary" type="button">Yeniden Dene</button></div>';
  failure.querySelector('button').onclick=()=>location.reload();
  $('#main').append(failure);
  return null;
});
if(data)startApp(data);

function startApp(data){
const profile=loadProfile(data);
const save=()=>{
  data.civilizations.forEach((civ,index)=>{
    if(hasCiv(civ))profile.civUnlocks[index]=true;
  });
  persistProfile(profile);
};
const metrics=trackMetrics();
metrics.increment('opened');
let activeRun,runTime=0;
const ranks = ['Oba Beyi','Kağan','Cihan Hakimi'];
const city = () => data.civilizations[profile.civilization];
const leader = () => city().leaders[profile.leaders[profile.civilization]];
const map = () => city().maps[profile.maps[profile.civilization]];
const hasCiv = civ => profile.civUnlocks[data.civilizations.indexOf(civ)] || (profile.buildings[2]>=civ.unlock[0]&&profile.glory>=civ.unlock[1]);
const hasLeader = choice => profile.buildings[2] >= choice[3];
const badge = (name, label='') => '<i data-icon="'+name+'"'+(label?' title="'+label+'"':'')+'></i>';
const headings = (label,title,desc) => '<div class="page-heading"><div class="eyebrow">'+label+'</div><h1>'+title+'</h1><p>'+desc+'</p></div>';
const button = (label, action, options={}) => '<button class="'+(options.className || 'secondary')+'" data-action="'+action+'"'+(options.disabled?' disabled':'')+'>'+label+'</button>';
const section = (title,description='') => '<div class="section-title"><div><h2>'+title+'</h2>'+(description?'<p class="section-description">'+description+'</p>':'')+'</div></div>';
const main = $('#main'), dialog = $('#dialog');
let dialogAction, battle, toastTimer, settlementView=false;
function toast(message){
  clearTimeout(toastTimer);
  $('#toast').textContent=message;
  toastTimer=setTimeout(()=>{$('#toast').textContent='';},3000);
}
function showDialog(title, desc, choices, onChoice, allowClose=false, variant='') {
  dialog.dataset.variant=variant;
  dialog.innerHTML='<h2 id="dialog-title">'+title+'</h2><p>'+desc+'</p><div class="choices">'+choices.map(([name,detail,art],i)=>{
    const symbol=art?.symbol?'<span class="choice-icon">'+badge(art.symbol)+'</span>':'';
    const label=art?.label?'<span class="choice-label">'+art.label+'</span>':'';
    return '<button class="option '+(art?.tone||'')+'" data-choice="'+i+'">'+symbol+'<span class="choice-copy">'+label+'<strong>'+name+'</strong><small>'+detail+'</small></span></button>';
  }).join('')+'</div>';
  decorate(dialog);
  dialog.setAttribute('aria-labelledby','dialog-title');
  dialogAction={onChoice,allowClose};
  if(!dialog.open) dialog.showModal();
  else dialog.querySelector('button')?.focus();
}
dialog.addEventListener('click', event=>{
  const choice=event.target.closest('[data-choice]');
  if(!choice) return;
  const {onChoice}=dialogAction;
  dialog.close();
  onChoice(Number(choice.dataset.choice));
});
dialog.addEventListener('cancel',event=>{
  event.preventDefault();
  if(dialogAction?.allowClose) dialog.close();
});
function refreshResources() {
  $('#gold').textContent=fmt(profile.gold);
  $('#glory').textContent=fmt(profile.glory);
  $('#rank').textContent=ranks[profile.rank];
  $('#side-civ').textContent=city().name;
  $('#side-era').textContent=city().stages[profile.rank];
}
const buildingName = i => city().buildings?.[i] || data.buildings[i][0];
function buildingCost(i) {return buildingPrice(data.buildings[i][2],profile.buildings[i]);}
function capital() {
  const levelCount=profile.buildings.filter(Boolean).length;
  const civ=city();
  const art=profile.civilization?' style="background-image:url('+assetPath('assets/capital-'+profile.civilization+'.webp')+')"':'';
  const title=civ.tag.split(' ');
  const first=title.shift();
  return headings('BAŞKENT YÖNETİMİ',civ.capital+' Başkenti','Yapılarını geliştir, ordunu güçlendir ve bir sonraki sefere hazırlan.')+
  '<section class="hero'+(settlementView?' settlement-view':'')+'"'+art+'>'+(settlementView?'<canvas class="settlement-map" role="img" aria-label="İnşa edilen başkent yapılarının yerleşim haritası"></canvas>':'')+'<div class="hero-content"><div class="eyebrow">'+badge(civ.icon)+civ.name+'</div><h2>'+first+'<em>'+title.join(' ')+'</em></h2><p>'+('Sancağını yükselt. Ordunla bozkıra hükmet ve '+civ.capital+'’den bir imparatorluk kur.')+'</p><a class="primary" href="#sefer">'+badge('swords')+' Sefer Başlat '+badge('arrow')+'</a></div>'+
  '<div class="city-markers">'+profile.buildings.map((level,i)=>level?'<button class="city-marker" style="--x:'+cityPlots[i][0]+'%;--y:'+(cityPlots[i][1]+5)+'%" data-action="inspect:'+i+'" aria-label="'+buildingName(i)+', seviye '+level+'" title="'+buildingName(i)+'">'+badge(data.buildings[i][3])+'<small>'+level+'</small></button>':'').join('')+'</div><div class="hero-location">'+button(badge(settlementView?'arrow':'map')+(settlementView?' Başkent Panoraması':' Yerleşim Haritası'),'settlement-view',{className:'map-toggle'})+'</div></section>'+
  '<div class="capital-actions"><a class="secondary" href="#meydan">'+badge('flag')+' Meydan Okumalar</a><a class="secondary" href="#tarih">'+badge('book')+' Bengü Notları</a></div><section id="yapilar"><div class="section-title"><div><h2>'+badge('hammer')+'Başkent Yapıları</h2><p class="section-description">Akçe harcayarak kalıcı sefer bonusları kazan.</p></div><span class="section-count">'+levelCount+' / 5 yapı</span></div><div class="buildings">'+
  data.buildings.map(([,info],i)=>{
    const name=buildingName(i);
    const level=profile.buildings[i], cost=buildingCost(i);
    const label=level===BUILDING_MAX?'Tamamlandı':(level?'Yükselt':'İnşa Et')+' <span>'+badge('coin')+fmt(cost)+'</span>';
    return '<article class="building '+(level?'built':'')+'"><div class="building-art" data-art="'+i+'"><div class="level-tag">'+(level?'SV. '+level+' / '+BUILDING_MAX:'İNŞA EDİLMEDİ')+'</div></div><div class="building-body"><h3>'+name+'</h3><p>'+info+'</p>'+button(label,'build:'+i,{disabled:level===BUILDING_MAX, className:'secondary'})+'</div></article>';
  }).join('')+'</div></section><footer class="footer"><span>'+badge('flag')+civ.stages[profile.rank]+'</span><span>Tamamlanan sefer: '+profile.runs+'</span></footer>';
}
function option(name,desc,symbol,action,chosen,disabled=false) {
  return button(badge(symbol)+'<strong>'+name+'</strong><small>'+desc+'</small>',action,{className:'option'+(chosen?' chosen':''),disabled});
}
function illustratedOption({name,description,action,art,chosen,locked,detail}){
  return '<button class="option illustrated '+(chosen?'chosen':'')+'" data-action="'+action+'" aria-pressed="'+chosen+'"'+(locked?' disabled':'')+' style="--card-art:url('+art+')">'+
    '<span class="illustrated-copy"><strong>'+name+'</strong><small>'+description+'</small></span>'+
    (chosen?'<span class="illustrated-mark">'+badge('check')+'</span>':locked?'<span class="illustrated-mark">'+badge('lock')+'</span>':'')+
    (detail?'<small class="illustrated-detail">'+detail+'</small>':'')+'</button>';
}
function leaderGrid() {
  return '<div class="selection-grid leader-grid">'+city().leaders.map((choice,i)=>illustratedOption({
    name:choice[0],description:choice[1],action:'leader:'+i,art:portraitUrl(portraitIndex(profile.civilization,i)),
    chosen:choice===leader(),locked:!hasLeader(choice),detail:hasLeader(choice)?null:buildingName(2)+' Sv. '+choice[3]
  })).join('')+'</div>';
}
function prep() {
  return headings('BOZKIR SEFERİ','Sefer Hazırlığı','Liderini ve savaş alanını seç. Sefer 20 dakika sürer.')+
  '<div class="prep-links"><a class="secondary" href="#meydan">'+badge('flag')+' Meydan Okumalar</a>'+button('20 Saniyelik İlk Sürüş','intro')+'</div>'+
  section('Tuğ Seviyesi','Zafer sonrası bir sonraki zorluğu aç. Her Tuğ düşmanların canını, hızını ve hasarını artırır.')+
  '<div class="tier-select">'+Array.from({length:6},(_,i)=>button('Tuğ '+(i+1),'tier:'+(i+1),{className:'secondary'+(i+1===profile.tier?' chosen':''),disabled:i+1>profile.unlockedTier})).join('')+'</div>'+
  section('Lider Seç',city().trait)+leaderGrid()+section('Savaş Alanı')+
  '<div class="selection-grid map-grid">'+city().maps.map((choice,i)=>illustratedOption({
    name:choice[0],description:choice[1]+' · '+data.mapThreats[mapIndex(profile.civilization,i)][1],action:'map:'+i,art:terrainUrl(mapIndex(profile.civilization,i)),chosen:choice===map()
  })).join('')+'</div>'+
  '<div class="actions prep-actions">'+button(badge('swords')+' Sancağı Yükselt','start',{className:'primary'})+'<a class="secondary" href="#baskent">Başkente dön</a></div>';
}
function leaderPage(){
  return headings(city().name,'Liderler',buildingName(2)+' yükseldikçe yeni liderler seferine katılır.')+leaderGrid()+
  section('Başlangıç Birlikleri')+'<div class="library-grid">'+city().leaders.map(([name,,id])=>'<article class="entry"><h3>'+name+'</h3><p>'+city().units.find(unit=>unit[0]===id)[1]+'</p></article>').join('')+'</div>';
}
function civPage() {
  return headings('HANEDAN','Medeniyetler','Anıtını yükselt ve seferlerden Şan kazan.')+
  '<div class="selection-grid">'+data.civilizations.map((civ,i)=>option(civ.name,civ.capital+' · '+civ.council+'<br>'+civ.trait+(hasCiv(civ)?'':'<br>'+buildingName(2)+' Sv. '+civ.unlock[0]+' · '+civ.unlock[1]+' Şan'),hasCiv(civ)?civ.icon:'lock','civ:'+i,civ===city(),!hasCiv(civ))).join('')+'</div>';
}
function library(){
  const threshold=leader()===city().leaders[2] && profile.civilization===0?4:5;
  return headings(city().name,'Birlik Rehberi','Birliği '+threshold+'. seviyeye çıkar, uyumlu eşyayı edin ve komutan ganimetini al.')+
  section('Birlik Sinerjileri','İki birlik aynı anda orduna katıldığında bonus kendiliğinden açılır.')+'<div class="library-grid">'+synergies.filter(rule=>rule.units.every(kind=>city().units.some(unit=>unit[0]===kind))).map(rule=>'<article class="entry"><h3>'+rule.name+'</h3><p>'+rule.units.map(kind=>city().units.find(unit=>unit[0]===kind)[1]).join(' + ')+'</p><p>'+rule.description+'</p></article>').join('')+'</div>'+section('Birlikler ve Doktrinler')+'<div class="library-grid">'+city().units.map(([,name,passive,doctrine,info,effect,symbol])=>'<article class="entry">'+badge(symbol)+'<h3>'+name+'</h3><p>'+info+'</p><p><b>Eşya</b> · '+passive+'</p><p><b>'+doctrine+'</b> · '+effect+'</p></article>').join('')+'</div>';
}
const history=[
  ['Ötüken','Göktürk yazıtlarında Ötüken, kağanlığın siyasi merkezi ve Türk ilinin tutulacağı yer olarak anılır.'],
  ['Bilge Kağan','Bilge Kağan adına dikilen Orhun yazıtı 735 yılına tarihlenir. Yazıtta devlet yönetimi, geçmiş seferler ve halka öğütler yer alır.'],
  ['Tonyukuk','Tonyukuk yazıtları, Göktürk devlet adamının seferleri ve siyasi kararları kendi ağzından anlattığı iki dikili taştan oluşur.']
];
function historyPage(){
  return headings('ÖTÜKEN','Bengü Notları','Oyundaki isimlerin tarihsel arka planı.')+
    '<div class="library-grid">'+history.map(([name,note])=>'<article class="entry"><h3>'+name+'</h3><p>'+note+'</p></article>').join('')+'</div>'+
    '<div class="actions"><a class="secondary" href="https://whc.unesco.org/en/list/1081/" rel="noopener noreferrer" target="_blank">UNESCO · Orhun Vadisi</a></div>';
}
function challenges(){
  const cards=[['daily','Günlük Sefer','5 dakika'],['weekly','Haftalık Meydan Okuma','8 dakika']].map(([mode,title,duration])=>{
    const {day}=challengeFor(mode);
    const scores=profile.scores.filter(score=>score.mode===mode&&score.day===day).sort((a,b)=>b.kills-a.kills||b.seconds-a.seconds).slice(0,5);
    return '<article class="entry challenge-card"><h3>'+title+'</h3><p>'+duration+' · '+day+' (UTC)</p>'+
      '<div class="actions">'+button('Meydan Okumayı Başlat',mode,{className:'primary'})+'</div><h4>Bu cihazdaki skorlar</h4>'+
      (scores.length?'<ol>'+scores.map(score=>'<li>'+fmt(score.kills)+' düşman · '+Math.floor(score.seconds/60)+':'+String(score.seconds%60).padStart(2,'0')+'</li>').join('')+'</ol>':'<p>Henüz skor yok.</p>')+'</article>';
  }).join('');
  return headings('SEFERLER','Meydan Okumalar','Bumin Kağan ile sabit koşullarda oyna ve aynı tohumla kendi skorunu geç.')+'<div class="library-grid">'+cards+'</div>'+
    section('Başarımlar')+'<div class="library-grid">'+achievements.map(([id,title,description])=>'<article class="entry achievement">'+badge(profile.achievements.includes(id)?'check':'lock')+'<h3>'+title+'</h3><p>'+description+'</p></article>').join('')+'</div>';
}
const pages={baskent:capital,sefer:prep,kaganlar:leaderPage,medeniyetler:civPage,ansiklopedi:library,meydan:challenges,tarih:historyPage};
function render(){
  const selected=location.hash.slice(1);
  const page=Object.hasOwn(pages,selected)?selected:'baskent';
  main.innerHTML=pages[page]();
  decorate(main);
  drawSettlement();
  refreshResources();
  document.querySelectorAll('[data-page]').forEach(link=>{
    const active=link.dataset.page===page;
    link.classList.toggle('active',active);
    if(active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
}
function drawSettlement(){
  const canvas=main.querySelector('.settlement-map');
  if(canvas)paintSettlement(canvas,profile.buildings,profile.civilization);
}
window.addEventListener('resize',drawSettlement);
function settlement(action,i){
  const level=profile.buildings[i], name=buildingName(i), info=data.buildings[i][1];
  if(action==='inspect'){
    showDialog(name,info+' Seviye '+level+' / '+BUILDING_MAX+'.',[['Kapat','Başkent görünümüne dön.']],()=>{},true);
    return;
  }
  if(level>=BUILDING_MAX) return;
  const cost=buildingCost(i);
  if(profile.gold<cost){toast('Bu yapı için '+fmt(cost-profile.gold)+' Akçe daha gerekli.');return;}
  profile.gold-=cost;
  profile.buildings[i]++;
  metrics.increment('purchases');
  save();
  render();
  toast(name+' · Seviye '+profile.buildings[i]);
}
function begin(mode='normal'){
  if(activeRun)return;
  const challenge=mode==='daily'||mode==='weekly';
  const scenario=challenge?challengeFor(mode):{mode,seed:crypto.getRandomValues(new Uint32Array(1))[0]};
  const chosenCiv=mode==='normal'?city():data.civilizations[0];
  const chosenLeader=mode==='normal'?leader():chosenCiv.leaders[0];
  const chosenMap=mode==='normal'?map():chosenCiv.maps[0];
  const run={...scenario,tier:mode==='normal'?Math.min(profile.tier,profile.unlockedTier):1,
    civilization:chosenCiv.name,leader:chosenLeader[0],map:chosenMap[0]};
  const fieldProfile=mode==='normal'?profile:{...profile,buildings:[1,0,0,0,0]};
  if(mode==='intro'){
    metrics.increment('introStarted');
    profile.introSeen=true;save();
  }else metrics.increment('started');
  activeRun=run;runTime=0;
  battle=createBattle({data,civ:chosenCiv,leader:chosenLeader,map:chosenMap,profile:fieldProfile,showDialog,run,
    report:result=>report(result,run),
    onLevel:()=>{if(mode!=='intro')metrics.increment('levelUps');},
    onProgress:elapsed=>{runTime=elapsed;},
    onCameraChange:cameraMode=>{profile.cameraMode=cameraMode;save();}
  });
}
function report(result,run){
  activeRun=null;
  if(run.mode==='intro'){
    if(result.victory)metrics.increment('introFinished');
    showDialog(result.victory?'İlk Sürüş Tamamlandı':'İlk Sürüş Sona Erdi',
      result.kills+' düşman düşürdün. Tam seferde ordu sinerjilerini, komutan ganimetlerini ve Kurultay kararlarını keşfet.',
      [['Tam Sefere Başla','20 dakikalık Ötüken seferine katıl.'],['Başkente Dön','Kalıcı yapılarını ve liderlerini incele.']],
      choice=>{if(choice===0)begin();else location.hash='baskent';});
    return;
  }
  metrics.exit(result.reason,result.seconds);
  if(result.reason!=='quit'){
    metrics.increment('finished');
    if(profile.runs===0)metrics.increment('firstFinished');
  }
  if(result.victory)metrics.increment('won');
  const challenge=run.mode!=='normal';
  if(challenge){
    profile.scores.push({mode:run.mode,day:run.day,kills:result.kills,seconds:result.seconds});
    profile.scores=profile.scores.slice(-70);
  }
  profile.gold+=result.gold;
  profile.glory+=result.glory;
  if(!challenge){
    profile.rank=Math.max(profile.rank,result.rank);
    if(result.victory)profile.unlockedTier=Math.max(profile.unlockedTier,Math.min(6,run.tier+1));
  }
  profile.runs++;
  const unlocked=[];
  for(const [id,title] of achievements){
    const earned={
      victory:result.victory&&!challenge,
      hold:result.victory&&!challenge&&!result.retreated,
      solo:result.victory&&!challenge&&result.unitCount===1,
      outpost:result.captures>0,
      hunt:result.bossKills===4
    }[id];
    if(earned&&!profile.achievements.includes(id)){profile.achievements.push(id);unlocked.push(title);}
  }
  save();render();
  const png=reportCard(result,run).catch(()=>null);
  const recap=()=>showDialog(result.victory?(challenge?'Meydan Okuma Tamamlandı':'Cihan Hakimi'):'Sefer Sona Erdi',
    result.time+' · '+fmt(result.kills)+' düşman · '+result.doctrines+' savaş doktrini. Kazanç '+fmt(result.gold)+' Akçe ve '+fmt(result.glory)+' Şan.'+
    (result.activeSynergies.length?' Sinerjiler · '+result.activeSynergies.join(', ')+'.':'')+
    (unlocked.length?' Başarımlar · '+unlocked.join(', ')+'.':''),
    [['Paylaşım Görseli','Story veya WhatsApp için 1080 × 1920 PNG.',{symbol:'flag',tone:'relic'}],
     ['Başkente Dön','Yapılarını geliştir ve sonraki seferi hazırla.'],
     [challenge?'Skorlara Dön':'Yeniden Hazırlan',challenge?'Yerel skor tablosunu aç.':'Lider ve savaş alanını seç.']],
    async choice=>{
      if(choice===0){
        try{
          const blob=await png;
          if(!blob)throw new Error('PNG');
          await shareReport(blob);
        }catch{toast('Paylaşım görseli oluşturulamadı.');}
        if(!activeRun)recap();
      }else location.hash=choice===1?'baskent':challenge?'meydan':'sefer';
    });
  recap();
}
window.addEventListener('pagehide',()=>{
  if(activeRun&&activeRun.mode!=='intro')metrics.exit('abandon',Math.floor(runTime));
});
main.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');
  if(!el) return;
  const [action,value]=el.dataset.action.split(':');
  const i=Number(value);
  if(action==='settlement-view'){settlementView=!settlementView;render();main.querySelector('.map-toggle').focus();return;}
  if(action==='build'||action==='inspect'){settlement(action,i);return;}
  if(action==='leader' && hasLeader(city().leaders[i])) profile.leaders[profile.civilization]=i;
  if(action==='map') profile.maps[profile.civilization]=i;
  if(action==='civ' && hasCiv(data.civilizations[i])) {
    profile.civilization=i;
    toast(city().name+' seçildi.');
  }
  if(action==='tier'&&i>=1&&i<=profile.unlockedTier)profile.tier=i;
  if(action==='start'){begin();return;}
  if(['intro','daily','weekly'].includes(action)){begin(action);return;}
  save();
  render();
});
$('#pause').onclick=()=>battle?.pause();
function settings(){
  const options=[
    ['music','Müzik','Sefer müziği','music'],
    ['effects','Efektler','Savaş sesleri','volume'],
    ['shake','Ekran sarsıntısı','Darbe ve komutan sarsıntıları','spark'],
    ['vibration','Titreşim','Desteklenen cihazlarda darbe titreşimi','flag']
  ];
  showDialog('Oyun Ayarları','Tercihlerin ve oyun sayaçların bu tarayıcıda saklanır.',[
    ...options.map(([key,title,detail,symbol])=>[title+' · '+(profile[key]?'Açık':'Kapalı'),detail,{symbol}]),
    ['Joystick hassasiyeti · '+({22:'Yüksek',28:'Orta',35:'Düşük'}[profile.sensitivity]),'Dokunmatik hareket mesafesini değiştir.',{symbol:'map'}],
    ['Yerel Ölçümü İndir','Başlatma, bitirme ve çıkış dakikalarını JSON olarak dışa aktar.',{symbol:'book'}],
    ['Tamam','Oyuna dön.']
  ],choice=>{
    if(choice===6)return;
    if(choice===5)downloadBlob(new Blob([JSON.stringify(metrics.counters,null,2)],{type:'application/json'}),'otuken-yerel-olcum.json');
    else if(choice===4)profile.sensitivity=({22:28,28:35,35:22}[profile.sensitivity]);
    else {const [key]=options[choice];profile[key]=!profile[key];}
    save();settings();
  },true);
}
$('#settings').onclick=settings;
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});
decorate();
render();

if(!profile.introSeen&&!location.hash)begin('intro');
}
