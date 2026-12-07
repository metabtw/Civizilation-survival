import {decorate} from './icons.js';
import {createBattle} from './battle.js';
import {cityPlots,paintSettlement} from './settlement.js';
import {assetPath,mapIndex,portraitIndex,portraitUrl,terrainUrl} from './visuals.js';

const data = await fetch('data.json').then(response => response.json());
const $ = selector => document.querySelector(selector);
const fmt = number => Math.round(number).toLocaleString('tr-TR');
const defaults = {gold:640, glory:0, rank:0, buildings:[1,0,0,0,0], civilization:0, leaders:[0,0,0,0], maps:[0,0,0,0], runs:0, music:true, effects:true, cameraMode:'eye'};
let saved = {};
try {saved = JSON.parse(localStorage.getItem('otuken-v1')) || {};} catch {}
const profile = {...defaults,...saved};
const save = () => {
  try {localStorage.setItem('otuken-v1',JSON.stringify(profile));} catch {}
};
const ranks = ['Oba Beyi','Kağan','Cihan Hakimi'];
const city = () => data.civilizations[profile.civilization];
const leader = () => city().leaders[profile.leaders[profile.civilization]];
const map = () => city().maps[profile.maps[profile.civilization]];
const hasCiv = civ => profile.buildings[2] >= civ.unlock[0] && profile.glory >= civ.unlock[1];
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
function buildingCost(i) {return Math.round(data.buildings[i][2]*(1+0.65*profile.buildings[i]));}
function capital() {
  const levelCount=profile.buildings.filter(Boolean).length;
  const civ=city();
  const art=profile.civilization?' style="background-image:url('+assetPath('assets/capital-'+profile.civilization+'.webp')+')"':'';
  const title=civ.tag.split(' ');
  const first=title.shift();
  return headings('BAŞKENT YÖNETİMİ',civ.capital+' Başkenti','Yapılarını geliştir, ordunu güçlendir ve bir sonraki sefere hazırlan.')+
  '<section class="hero'+(settlementView?' settlement-view':'')+'"'+art+'>'+(settlementView?'<canvas class="settlement-map" role="img" aria-label="İnşa edilen başkent yapılarının yerleşim haritası"></canvas>':'')+'<div class="hero-content"><div class="eyebrow">'+badge(civ.icon)+civ.name+'</div><h2>'+first+'<em>'+title.join(' ')+'</em></h2><p>'+('Sancağını yükselt. Ordunla bozkıra hükmet ve '+civ.capital+'’den bir imparatorluk kur.')+'</p><a class="primary" href="#sefer">'+badge('swords')+' Sefer Başlat '+badge('arrow')+'</a></div>'+
  '<div class="city-markers">'+profile.buildings.map((level,i)=>level?'<button class="city-marker" style="--x:'+cityPlots[i][0]+'%;--y:'+(cityPlots[i][1]+5)+'%" data-action="inspect:'+i+'" aria-label="'+buildingName(i)+', seviye '+level+'" title="'+buildingName(i)+'">'+badge(data.buildings[i][3])+'<small>'+level+'</small></button>':'').join('')+'</div><div class="hero-location">'+button(badge(settlementView?'arrow':'map')+(settlementView?' Başkent Panoraması':' Yerleşim Haritası'),'settlement-view',{className:'map-toggle'})+'</div></section>'+
  '<section id="yapilar"><div class="section-title"><div><h2>'+badge('hammer')+'Başkent Yapıları</h2><p class="section-description">Akçe harcayarak kalıcı sefer bonusları kazan.</p></div><span class="section-count">'+levelCount+' / 5 yapı</span></div><div class="buildings">'+
  data.buildings.map(([,info],i)=>{
    const name=buildingName(i);
    const level=profile.buildings[i], cost=buildingCost(i);
    const label=level===5?'Tamamlandı':(level?'Yükselt':'İnşa Et')+' <span>'+badge('coin')+fmt(cost)+'</span>';
    return '<article class="building '+(level?'built':'')+'"><div class="building-art" data-art="'+i+'"><div class="level-tag">'+(level?'SV. '+level+' / 5':'İNŞA EDİLMEDİ')+'</div></div><div class="building-body"><h3>'+name+'</h3><p>'+info+'</p>'+button(label,'build:'+i,{disabled:level===5, className:'secondary'})+'</div></article>';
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
  section('Lider Seç')+leaderGrid()+section('Savaş Alanı')+
  '<div class="selection-grid map-grid">'+city().maps.map((choice,i)=>illustratedOption({
    name:choice[0],description:choice[1],action:'map:'+i,art:terrainUrl(mapIndex(profile.civilization,i)),chosen:choice===map()
  })).join('')+'</div>'+
  '<div class="actions prep-actions">'+button(badge('swords')+' Sancağı Yükselt','start',{className:'primary'})+'<a class="secondary" href="#baskent">Başkente dön</a></div>';
}
function leaderPage(){
  return headings(city().name,'Liderler',buildingName(2)+' yükseldikçe yeni liderler seferine katılır.')+leaderGrid()+
  section('Başlangıç Birlikleri')+'<div class="library-grid">'+city().leaders.map(([name,,id])=>'<article class="entry"><h3>'+name+'</h3><p>'+city().units.find(unit=>unit[0]===id)[1]+'</p></article>').join('')+'</div>';
}
function civPage() {
  return headings('HANEDAN','Medeniyetler','Anıtını yükselt ve seferlerden Şan kazan.')+
  '<div class="selection-grid">'+data.civilizations.map((civ,i)=>option(civ.name,civ.capital+' · '+civ.council+(hasCiv(civ)?'':'<br>'+buildingName(2)+' Sv. '+civ.unlock[0]+' · '+civ.unlock[1]+' Şan'),hasCiv(civ)?civ.icon:'lock','civ:'+i,civ===city(),!hasCiv(civ))).join('')+'</div>';
}
function library(){
  const threshold=leader()===city().leaders[2] && profile.civilization===0?4:5;
  return headings(city().name,'Birlik Rehberi','Birliği '+threshold+'. seviyeye çıkar, uyumlu eşyayı edin ve komutan ganimetini al.')+
  '<div class="library-grid">'+city().units.map(([,name,passive,doctrine,info,effect,symbol])=>'<article class="entry">'+badge(symbol)+'<h3>'+name+'</h3><p>'+info+'</p><p><b>Eşya</b> · '+passive+'</p><p><b>'+doctrine+'</b> · '+effect+'</p></article>').join('')+'</div>';
}
const pages={baskent:capital,sefer:prep,kaganlar:leaderPage,medeniyetler:civPage,ansiklopedi:library};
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
    showDialog(name,info+' Seviye '+level+' / 5.',[['Kapat','Başkent görünümüne dön.']],()=>{},true);
    return;
  }
  if(level>=5) return;
  const cost=buildingCost(i);
  if(profile.gold<cost){toast('Bu yapı için '+fmt(cost-profile.gold)+' Akçe daha gerekli.');return;}
  profile.gold-=cost;
  profile.buildings[i]++;
  save();
  render();
  toast(name+' · Seviye '+profile.buildings[i]);
}
function report(result) {
  profile.gold+=result.gold;
  profile.glory+=result.glory;
  profile.rank=Math.max(profile.rank,result.rank);
  profile.runs++;
  save();
  render();
  showDialog(result.victory?'Cihan Hakimi':'Sefer Sona Erdi',
    result.time+' · '+fmt(result.kills)+' düşman · '+result.doctrines+' savaş doktrini. Kazanılan '+fmt(result.gold)+' Akçe ve '+fmt(result.glory)+' Şan hazineye eklendi.',
    [['Başkente Dön','Yapılarını geliştir ve sonraki seferi hazırla.'],['Yeniden Hazırlan','Lider ve savaş alanı seçimine dön.']],
    choice=>{location.hash=choice?'sefer':'baskent';});
}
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
  if(action==='start'){
    battle=createBattle({data,civ:city(),leader:leader(),map:map(),profile,showDialog,report,onCameraChange:mode=>{profile.cameraMode=mode;save();}});
    return;
  }
  save();
  render();
});
$('#pause').onclick=()=>battle?.pause();
function settings(){
  showDialog('Ses Ayarları','Sefer müziği ve savaş efektleri ayrı ayrı ayarlanır.',[
    [profile.music?'Müziği Kapat':'Müziği Aç',profile.music?'Sefer müziği açık.':'Sefer müziği kapalı.',{symbol:'music'}],
    [profile.effects?'Efektleri Kapat':'Efektleri Aç',profile.effects?'Savaş efektleri açık.':'Savaş efektleri kapalı.',{symbol:'volume'}],
    ['Tamam','Başkente dön.']
  ],choice=>{
    if(choice===2)return;
    const key=choice===0?'music':'effects';
    profile[key]=!profile[key];save();settings();
  },true);
}
$('#settings').onclick=settings;
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});
decorate();
render();
