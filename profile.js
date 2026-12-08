import {BUILDING_MAX} from './rules.js';

const key='otuken-v1';
function integer(value,low,high,fallback=low){
  return Number.isSafeInteger(value)?Math.max(low,Math.min(high,value)):fallback;
}
function boolean(value,fallback){
  return typeof value==='boolean'?value:fallback;
}
function index(value,length){
  return Number.isInteger(value)&&value>=0&&value<length?value:0;
}
export function sanitizeProfile(saved,data){
  const old=saved&&typeof saved==='object'?saved:{};
  const buildings=Array.from({length:data.buildings.length},(_,i)=>integer(old.buildings?.[i],0,BUILDING_MAX,i===0?1:0));
  const glory=integer(old.glory,0,Number.MAX_SAFE_INTEGER);
  const selected=index(old.civilization,data.civilizations.length);
  const priorGlory=[0,100,230,420];
  const civUnlocks=data.civilizations.map((civ,i)=>{
    const [level,requiredGlory]=civ.unlock;
    return old.civUnlocks?.[i]===true||(
      buildings[2]>=level&&
      (glory>=requiredGlory||(!old.v&&i<priorGlory.length&&glory>=priorGlory[i]))
    );
  });
  const runs=integer(old.runs,0,Number.MAX_SAFE_INTEGER);
  return {
    v:2,civUnlocks, gold:integer(old.gold,0,Number.MAX_SAFE_INTEGER,640),glory,buildings,runs,
    rank:integer(old.rank,0,2),
    civilization:civUnlocks[selected]?selected:0,
    leaders:data.civilizations.map((civ,i)=>{
      const leader=index(old.leaders?.[i],civ.leaders.length);
      return buildings[2]>=civ.leaders[leader][3]?leader:0;
    }),
    maps:data.civilizations.map((civ,i)=>index(old.maps?.[i],civ.maps.length)),
    cameraMode:old.cameraMode==='tactical'?'tactical':'eye',
    music:boolean(old.music,true),effects:boolean(old.effects,true),
    shake:boolean(old.shake,!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    vibration:boolean(old.vibration,false),
    sensitivity:[22,28,35].includes(old.sensitivity)?old.sensitivity:28,
    introSeen:boolean(old.introSeen,runs>0),
    tier:integer(old.tier,1,6), unlockedTier:integer(old.unlockedTier,1,6,old.rank===2?2:1),
    achievements:Array.isArray(old.achievements)?old.achievements.filter(id=>typeof id==='string').slice(0,20):[],
    scores:Array.isArray(old.scores)?old.scores.filter(score=>score&&typeof score==='object'&&
      ['daily','weekly'].includes(score.mode)&&typeof score.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(score.day)&&
      Number.isSafeInteger(score.kills)&&score.kills>=0&&Number.isSafeInteger(score.seconds)&&score.seconds>=0).slice(-70).map(
        ({mode,day,kills,seconds})=>({mode,day,kills,seconds})
      ):[]
  };
}
export function loadProfile(data){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key));}catch{}
  return sanitizeProfile(saved,data);
}
export function persistProfile(profile){
  try{localStorage.setItem(key,JSON.stringify(profile));}catch{}
}
export function trackMetrics(){
  const key='otuken-local-metrics-v1';
  const counters={v:1,opened:0,introStarted:0,introFinished:0,started:0,firstFinished:0,levelUps:0,purchases:0,finished:0,won:0,exits:{}};
  try{Object.assign(counters,JSON.parse(localStorage.getItem(key)));}catch{}
  if(!counters.exits||typeof counters.exits!=='object')counters.exits={};
  function write(){
    try{localStorage.setItem(key,JSON.stringify(counters));}catch{}
  }
  return {
    counters,
    increment(field){counters[field]=(Number(counters[field])||0)+1;write();},
    exit(reason,second){
      const wave=Math.max(0,Math.floor(second/60));
      const label=reason+'-'+wave;
      counters.exits[label]=(counters.exits[label]||0)+1;
      write();
    }
  };
}
