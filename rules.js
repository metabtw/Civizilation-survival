export const BUILDING_MAX = 8;
export const STEPS_PER_SECOND = 60;
export const INTRO_SECONDS = 20;

export function randomStream(seed){
  return () => {
    seed=(seed+0x6d2b79f5)|0;
    let bits=Math.imul(seed^(seed>>>15),seed|1);
    bits^=bits+Math.imul(bits^(bits>>>7),bits|61);
    return ((bits^(bits>>>14))>>>0)/4294967296;
  };
}
export function runRandom(seed){
  return {
    spawn:randomStream(seed),
    draft:randomStream(seed^0x9e3779b9),
    field:randomStream(seed^0x85ebca6b),
    combat:randomStream(seed^0x27d4eb2d),
    council:randomStream(seed^0xc2b2ae35)
  };
}
export function shuffle(values,random){
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}
export function challengeFor(mode,now=new Date()){
  const date=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
  if(mode==='weekly')date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  const day=date.toISOString().slice(0,10);
  const seed=Number(day.replaceAll('-',''))^(mode==='weekly'?0x51ed270b:0);
  return {mode,day,seed};
}
export function fixedStep(advance){
  const step=1/STEPS_PER_SECOND;
  let time=0;
  return {
    update(delta,canAdvance){
      time+=Math.min(.1,Math.max(0,delta));
      for(let n=0;n<6&&time+1e-9>=step&&canAdvance();n++){
        time-=step;
        advance(step);
      }
      if(!canAdvance())time=0;
    },
    reset(){time=0;}
  };
}
export function captureTime(builder,kind,timing){
  return builder&&kind!=='iron'?5:timing.capture;
}
export function buildingPrice(base,level){
  return Math.round(base*1.47**level);
}
export const synergies = [
  {units:['archer','cavalry'],name:'Bozkır Kıskacı',description:'Okçu ve süvari +%20 hasar.',power:.2},
  {units:['guard','banner'],name:'Sancak Siperi',description:'Lider +%12 zırh.',armor:.12},
  {units:['shaman','siege'],name:'Fırtına Ocağı',description:'Kam ve kuşatma saldırılarının etki alanı +%25.',area:.25},
  {units:['bard','guard'],name:'Çelik Ezgi',description:'Muhafızlar +%22 hasar.',power:.22}
];
export const achievements = [
  ['victory','Cihan Yolu','İlk tam seferini zaferle bitir.'],
  ['hold','Geri Adım Yok','Yakın bir düşman karşısında geri çekilmeden tam sefer kazan.'],
  ['solo','Tek Sancak','Tam seferi tek birlikle kazan.'],
  ['outpost','Bozkır Nöbeti','Bir seferde stratejik bölge ele geçir.'],
  ['hunt','Kurt Avcısı','Bir seferde dört komutanı da düşür.']
];
