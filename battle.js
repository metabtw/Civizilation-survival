import {buildGrid,pool} from './sim.js';
import {captureTime,fixedStep,INTRO_SECONDS,runRandom,shuffle,synergies} from './rules.js';
import {icon} from './icons.js';
import {battleArt,portraitIndex,portraitUrl} from './visuals.js';
import {createSound} from './sound.js';
import {createEyeView} from './camera.js';
const TAU = Math.PI * 2;
const EDGE = 2100;
const movementKeys=new Set(['a','w','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright']);
const ring = {guard:0,archer:1,shaman:1,banner:1,bard:1,cavalry:2,siege:2};
const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
const distance = (ax,ay,bx,by) => (ax-bx)**2+(ay-by)**2;
function clock(seconds){
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(Math.floor(seconds%60)).padStart(2,'0');
}
function terrain(color) {
  const tile=document.createElement('canvas');
  tile.width=tile.height=384;
  const ctx=tile.getContext('2d');
  ctx.fillStyle=color;
  ctx.fillRect(0,0,384,384);
  let seed=1729;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<115;i++){
    const x=random()*384,y=random()*384,r=8+random()*48;
    for(const offsetX of [-384,0,384]){
      for(const offsetY of [-384,0,384]){
        const px=x+offsetX,py=y+offsetY;
        if(px+r<0||py+r<0||px-r>384||py-r>384)continue;
        const shade=ctx.createRadialGradient(px,py,0,px,py,r);
        shade.addColorStop(0,i%3?'#a1994933':'#151d1350');
        shade.addColorStop(1,'#0000');
        ctx.fillStyle=shade;
        ctx.fillRect(px-r,py-r,r*2,r*2);
      }
    }
  }
  for(let i=0;i<2400;i++){
    ctx.fillStyle=random()<.5?'#a5a06138':'#1d251d53';
    ctx.fillRect(random()*384,random()*384,1+random()*4,1+random()*2);
  }
  return tile;
}
export function createBattle({data,civ,leader,map,profile,showDialog,report,onCameraChange,run,onLevel,onProgress}) {
  const $=selector=>document.querySelector(selector);
  const root=$('#battle'), canvas=$('#field'), ctx=canvas.getContext('2d',{alpha:false});
  const pattern=ctx.createPattern(terrain(map[2]),'repeat');
  const overlay=$('#joystick'), puck=overlay.firstElementChild;
  const nodes={time:$('#timer'),era:$('#era'),notice:$('#notice'),slots:$('#slots'),score:$('#score'),
    hp:$('.hp span'),xp:$('.xp span'),age:$('.age span'),help:$('#battle-help'),boss:$('#boss-status'),place:$('#battle-place')};
  const enemies=pool(720,()=>({x:0,y:0,hp:0,max:0,r:0,speed:0,damage:0,next:-1,slow:0,stun:0,armor:0,shot:0,kind:0,boss:-1,elite:false,hit:0,pushX:0,pushY:0}));
  const gems=pool(1500,()=>({x:0,y:0,value:0,chest:false,relic:-1}));
  const bolts=pool(1050,()=>({x:0,y:0,vx:0,vy:0,ttl:0,damage:0,enemy:false}));
  const makeEffect=()=>({x:0,y:0,xx:0,yy:0,r:0,ttl:0,max:0,color:'',type:'ring',damage:0,tick:0,value:0,source:''});
  const effects=pool(96,makeEffect,true);
  const vfx=pool(300,makeEffect);
  const effectLayers=[effects.objects,vfx.objects];
  const random=runRandom(run.seed);
  const intro=run.mode==='intro';
  const grid=buildGrid(enemies.objects,EDGE);
  const units=new Map();
  const items=new Map();
  const sites=[];
  const pending=[];
  const buffs={haste:0,speed:0,damage:0,armor:0,xp:0,reward:0,area:0,magnet:0,crit:0,regen:0,volley:0,assassins:0};
  const buildings=profile.buildings.slice();
  const civIndex=data.civilizations.indexOf(civ);
  const leaderIndex=civ.leaders.indexOf(leader);
  const art=battleArt(civIndex,leaderIndex,civ.maps.indexOf(map));
  const eye=createEyeView(art);
  const viewButton=$('#battle-view');
  const builder=leader[0]==='Bumin Kağan'||leader[0]==='Augustus';
  const rider=leader[0]==='İstemi Yabgu'||leader[0]==='Osman Gazi';
  const berserk=leader[0]==='Tomris Hatun'||leader[0]==='Freydís';
  const threshold=civIndex===0&&leaderIndex===2?4:5;
  const {loadout}=data;
  const baseTiming=data.timing;
  const timing={
    intro:{duration:INTRO_SECONDS,stages:[Infinity,Infinity],sites:Infinity,elites:Infinity,bosses:[],councils:[]},
    daily:{...baseTiming,duration:300,stages:[90,205],sites:68,elites:85,bosses:[45,110,202,260],councils:[69,148,224]},
    weekly:{...baseTiming,duration:480,stages:[135,345],sites:88,elites:95,bosses:[58,180,319,426],councils:[110,240,370]}
  }[run.mode]||baseTiming;
  const threat=data.mapThreats[art.mapIndex];
  const tier=Math.max(1,run.tier||1);
  const activeSynergies=[];
  const councilChoices=[];
  const startMax=100+buildings[4]*12;
  const sound=createSound(profile);
  const keys=new Set();
  const input={pointer:null,x:0,y:0,dx:0,dy:0};
  const player={x:art.places[0][1],y:art.places[0][2],max:startMax,hp:startMax,hit:0,moving:false,angle:0,rage:0,rageSpent:false};
  let width,height,ratio,cameraX=player.x,cameraY=player.y;
  let heading=Math.atan2(art.places[1][2]-player.y,art.places[1][1]-player.x);
  let eyeMode=profile.cameraMode!=='tactical', helpUntil=8;
  let elapsed=0,last=performance.now(),updateUI=0,animation,ended=false,paused=false;
  let kills=0,gold=0,xp=0,level=1,goal=6,nextSpawn=.35,activeEnemies=0;
  let nextSite=timing.sites,nextBoss=0,nextElite=timing.elites,nextCouncil=0,decisionNumber=0;
  let aggression=0,noticeUntil=5,rerolls=buildings[0],notice='Sancağını koru';
  let lastPickupSound=-1, placeIndex=-1, placeUntil=0, bossEnemy, shake=0;
  const decisions=shuffle(data.decisions.map((_,i)=>i),random.council);
  let introBeat=0,bossKills=0,retreatSeconds=0,retreated=false,soundStarted=false;
  const step=fixedStep(update);
  const maxRatio=Math.min(2,window.devicePixelRatio||1);
  let smoothMs=16.7,lastScaleCheck=0;
  let lastAttackSound=-1;
  const decor=Array.from({length:210},(_,i)=>{
    const x=Math.sin(i*45.513)*EDGE, y=Math.cos(i*61.87)*EDGE;
    return {x,y,r:4+i%13,type:i%5};
  });

  function resize(){
    ratio??=maxRatio;
    width=canvas.clientWidth;
    height=canvas.clientHeight;
    canvas.width=width*ratio;
    canvas.height=height*ratio;
  }
  function addUnit(config) {
    const current=units.get(config[0]);
    if(current) current.level=Math.min(loadout.maxLevel,current.level+1);
    else if(units.size<loadout.slots){
      units.set(config[0],{config,level:1,cooldown:.25,evolved:false,nextWave:50,x:0,y:0});
      for(const synergy of synergies){
        if(!activeSynergies.includes(synergy)&&synergy.units.every(kind=>units.has(kind))){
          activeSynergies.push(synergy);
          announce('Sinerji · '+synergy.name,4);
          sound.play('capture');
        }
      }
    }
  }
  function itemLevel(config){
    return items.get(config[0])?.level || 0;
  }
  function canUpgradeItem(config){
    const level=itemLevel(config);
    return level<loadout.maxLevel && (level>0 || items.size<loadout.slots);
  }
  function modifyItem(stats,steps){
    for(const [stat,bonus] of Object.entries(stats)){
      if(stat==='health'){
        player.max+=bonus*steps;
        player.hp=clamp(player.hp+Math.max(0,bonus*steps),1,player.max);
      } else buffs[stat]+=bonus*steps;
    }
  }
  function addPassive(config){
    if(!canUpgradeItem(config)) return;
    const [kind,,name,,,,symbol]=config;
    const [,stat,bonus]=data.passives[data.mechanics.indexOf(kind)];
    const stats={[stat]:bonus};
    if(kind==='bard')stats.health=8;
    items.set(kind,{name,symbol,stats,level:itemLevel(config)+1,relic:false});
    modifyItem(stats,1);
  }
  function visitRegions(){
    for(let index=0;index<art.places.length;index++){
      const [name,x,y]=art.places[index];
      if(distance(player.x,player.y,x,y)>120**2)continue;
      if(index!==placeIndex){
        placeIndex=index;placeUntil=elapsed+3.8;
        nodes.place.innerHTML='<span>'+map[0]+'</span><strong>'+name+'</strong>';
        if(elapsed>2)sound.play('travel');
      }
      return;
    }
    placeIndex=-1;
  }
  function announce(text,seconds=3){notice=text;noticeUntil=elapsed+seconds;}
  function stage(){return elapsed>=timing.stages[1]?2:elapsed>=timing.stages[0]?1:0;}
  function bossName(index){return civ.bossNames?.[index] || data.bosses[index][0];}
  function flash(type,x,y,r,color,ttl=.33,xx=x,yy=y,damage=0,source=''){
    const gameplay=type==='hazard'||type==='fire';
    const fx=(gameplay?effects:vfx).take();
    if(!fx)return;
    fx.type=type;fx.x=x;fx.y=y;fx.xx=xx;fx.yy=yy;fx.r=r;fx.color=color;
    fx.ttl=fx.max=ttl;fx.damage=damage;fx.tick=0;fx.value=0;fx.source=source;
    return fx;
  }
  function addGem(x,y,value,chest=false,relic=-1){
    const gem=gems.take();
    if(!gem){if(chest)pending.push({type:'chest',relic});else xp+=value*(1+buffs.xp+.08*buildings[2]);return;}
    gem.x=x;gem.y=y;gem.value=value;gem.chest=chest;gem.relic=relic;
  }
  function shoot(x,y,xx,yy,damage,enemy=false,source=''){
    const bolt=bolts.take();
    if(!bolt) return;
    const angle=Math.atan2(yy-y,xx-x),speed=enemy?165:340;
    bolt.x=x;bolt.y=y;bolt.vx=Math.cos(angle)*speed;bolt.vy=Math.sin(angle)*speed;
    bolt.ttl=enemy?2.3:1.05;bolt.damage=damage;bolt.enemy=enemy;bolt.source=source;
  }
  function spawn(kind,x,y,boss=-1,elite=false,threatened=false){
    const enemy=enemies.take();
    if(!enemy) return;
    const base=boss>=0?data.bosses[boss]:elite?data.elite:data.enemies[kind];
    const era=stage();
    enemy.x=clamp(x,-EDGE,EDGE);enemy.y=clamp(y,-EDGE,EDGE);
    enemy.max=enemy.hp=base[1]*(boss>=0?1:1+elapsed/790+era*.26)*(1+(tier-1)*.16);
    enemy.speed=base[2]*(1+(tier-1)*.035)*(threatened?threat[2]:1);enemy.damage=base[3]*(1+(tier-1)*.06);enemy.kind=kind;enemy.boss=boss;enemy.elite=elite;
    enemy.r=boss>=0?18+boss*3:elite?15:kind===0?7:8+kind;
    enemy.slow=0;enemy.stun=0;enemy.hit=0;enemy.pushX=0;enemy.pushY=0;enemy.armor=kind===3?.24:boss>=0?.2:0;
    enemy.shot=1.1+((Math.round(x*31+y*17)&255)/255);
    activeEnemies++;
    if(boss>=0)bossEnemy=enemy;
  }
  function around(kind,boss=-1,elite=false,enabled=true,threatened=false) {
    const angle=random.spawn()*TAU;
    const margin=random.spawn();
    const r=boss>=0?166:226+margin*105;
    if(enabled)spawn(kind,player.x+Math.cos(angle)*r,player.y+Math.sin(angle)*r,boss,elite,threatened);
  }
  function hit(enemy,amount,critical=false,source=''){
    if(!enemy.active) return;
    const weakness=enemy.boss>=0?data.bossWeaknesses[enemy.boss]:null;
    const weak=weakness?.[0].includes(source);
    const damage=amount*(weak?1+weakness[1]:1)*(1-Math.max(0,enemy.armor-buildings[1]*.035));
    enemy.hp-=damage;
    enemy.hit=.14;
    if(critical || enemy.boss>=0){
      const fx=flash('number',enemy.x,enemy.y,0,weak?'#97f5c0':critical?'#ffcf75':'#fff3cd',.45);
      if(fx) fx.value=Math.round(damage);
    }
    if(critical || enemy.index%7===0)flash('spark',enemy.x,enemy.y,8,'#ffd395',.21);
    if(enemy.hp>0) return;
    const frozen=enemy.slow>elapsed && units.get('shaman')?.evolved;
    enemies.release(enemy);
    activeEnemies--;
    kills++;
    if(kills%3===0) gold++;
    if(enemy.boss>=0) {
      addGem(enemy.x,enemy.y,16+16*enemy.boss,true,enemy.boss);
      gold+=35+35*enemy.boss;
      flash('ring',enemy.x,enemy.y,112,'#ffd976',.85);
      sound.play('bossDown');
      if(bossEnemy===enemy)bossEnemy=enemies.objects.find(candidate=>candidate.active&&candidate.boss>=0);
      if(profile.shake)shake=.42;
      announce(data.relics[enemy.boss][0]+' düştü',4);
      bossKills++;
    } else if(enemy.elite){
      addGem(enemy.x,enemy.y,10,true);
      addGem(enemy.x+13,enemy.y-7,10);
    } else if(activeEnemies<250 || kills%2===0) addGem(enemy.x,enemy.y,enemy.kind===0?1:2+stage());
    if(frozen) {
      flash('ring',enemy.x,enemy.y,38,'#c1e7f2');
      blast(enemy.x,enemy.y,38,amount*.32,other=>{other.slow=Math.min(other.slow,elapsed);});
    }
  }
  function blast(x,y,size,damage,modifier,source){
    grid.query(x,y,size,enemy=>{
      if(distance(x,y,enemy.x,enemy.y)>size*size) return;
      modifier?.(enemy);
      hit(enemy,damage,false,source);
    });
  }
  function nearest(x,y,range){
    let target,best=range*range;
    grid.query(x,y,range,enemy=>{
      const d=distance(x,y,enemy.x,enemy.y);
      if(d<best){best=d;target=enemy;}
    });
    return target;
  }
  function heavyTargets(){
    const sorted=[];
    grid.query(player.x,player.y,450,enemy=>{
      const i=sorted.findIndex(target=>target.hp<enemy.hp);
      if(i>=0) sorted.splice(i,0,enemy);
      else if(sorted.length<3) sorted.push(enemy);
      if(sorted.length>3) sorted.pop();
    });
    return sorted;
  }
  function injury(damage){
    if(player.hit>0 || player.rage>0) return;
    const guardArmor=units.has('guard')?(civIndex===1?.235:.085):0;
    const armor=activeSynergies.reduce((total,synergy)=>total+(synergy.armor||0),buffs.armor+buildings[4]*.025+guardArmor);
    player.hp=Math.max(intro?1:-Infinity,player.hp-damage*(1-clamp(armor,-.25,.72)));
    player.hit=.42;
    if(berserk && player.hp<=player.max*.3 && !player.rageSpent){
      player.rageSpent=true;player.rage=6;player.hp=Math.max(player.hp,player.max*.16);
      announce('Öfke · 6 saniye',6);
    }
    sound.play('hurt');
    if(profile.shake)shake=.24;
    if(profile.vibration)navigator.vibrate?.(35);
  }
  function formation(unit, index, counts, position){
    const kind=unit.config[0], layer=ring[kind];
    const total=counts[layer];
    const angle=position[layer]*TAU/total+elapsed*(layer%2?-.5:.65)+layer*.85+index*.06;
    const radius=[29,53,82][layer];
    unit.x=player.x+Math.cos(angle)*radius;
    unit.y=player.y+Math.sin(angle)*radius;
  }
  function useUnit(unit,x,y){
    const [kind,,,,,,,baseDamage,interval]=unit.config;
    const target=nearest(x,y,kind==='guard'?106:300);
    if(kind==='banner' && !unit.evolved) return;
    if(!target && !['guard','shaman','bard'].includes(kind)) return;
    const bonus=activeSynergies.filter(synergy=>synergy.units.includes(kind));
    const bonusPower=bonus.reduce((total,synergy)=>total+(synergy.power||0),0);
    const bonusArea=bonus.reduce((total,synergy)=>total+(synergy.area||0),0);
    const fury=civIndex===2&&player.hp/player.max<.45?.25:0;
    const size=1+buffs.area+buffs.volley*.07+bonusArea+(civIndex===3&&kind==='siege'?.3:0);
    const critical=random.combat()<.08+buffs.crit+(units.has('banner')?.07+.025*units.get('banner').level:0);
    const power=baseDamage*(1+(unit.level-1)*.37+buffs.damage+buildings[1]*.1+bonusPower+fury)*(critical?(berserk?2.24:1.6):1)*(player.rage>0?1.55:1)*(unit.evolved?1.45:1);
    const {evolved}=unit;
    const aura=sites.some(site=>site.built&&site.kind!=='iron'&&distance(player.x,player.y,site.x,site.y)<147**2);
    unit.cooldown=interval/Math.max(.5,1+buffs.haste+(aura?.25:0)+(rider&&player.moving?.2:0)+(civIndex===0&&kind==='archer'&&player.moving?.2:0));
    if(target && elapsed-lastAttackSound>.18){sound.play(kind);lastAttackSound=elapsed;}
    if(kind==='archer'){
      for(let i=0;i<1+Math.min(2,buffs.volley);i++) shoot(x,y,target.x+i*20,target.y,power,false,kind);
      if(evolved){
        const bx=player.x-Math.cos(player.angle)*53, by=player.y-Math.sin(player.angle)*53;
        if(player.moving) flash('fire',bx,by,44*size,'#cbdd87',2.2,bx,by,power*.21,kind);
        for(let i=0;i<4;i++){
          const theta=i*TAU/4+elapsed;
          shoot(target.x+Math.cos(theta)*72,target.y+Math.sin(theta)*72,target.x,target.y,power*.55,false,kind);
        }
      }
    }
    if(kind==='guard'){
      const radius=(evolved?88:70)*size;
      flash('ring',player.x,player.y,radius,evolved?'#ffe0a2':'#e4c487',.27);
      blast(player.x,player.y,radius,power,enemy=>{
        const dx=enemy.x-player.x,dy=enemy.y-player.y,dis=Math.hypot(dx,dy)||1;
        const push=evolved?35:14;
        if(enemy.boss<0){enemy.x+=dx/dis*push;enemy.y+=dy/dis*push;}
      },kind);
    }
    if(kind==='shaman'||kind==='bard'){
      const radius=(evolved?146:90)*size,tint=kind==='shaman'?'#b5e6ef':'#dfcb96';
      flash('ring',player.x,player.y,radius,tint,.59);
      blast(player.x,player.y,radius,power,enemy=>{
        if(kind==='shaman'){enemy.slow=elapsed+(evolved?3.3:1.8);if(evolved)enemy.stun=elapsed+1.2;}
        else {enemy.stun=elapsed+.3;if(evolved)enemy.armor=0;}
      },kind);
      if(kind==='shaman'&&evolved&&target) flash('beam',target.x-20,target.y-240,4,tint,.32,target.x,target.y);
    }
    if(kind==='cavalry'){
      const yLine=target.y,tolerance=(evolved?62:32)*size;
      const start=player.x-360,end=player.x+360;
      flash('charge',start,yLine,tolerance,'#facd85',.48,end,yLine);
      grid.query(player.x,yLine,380,enemy=>{if(Math.abs(enemy.y-yLine)<tolerance)hit(enemy,power,critical,kind);});
      if(evolved) flash('fire',target.x,yLine,74,'#e7ab62',1.1,target.x,yLine,power*.26,kind);
    }
    if(kind==='banner'&&evolved){
      unit.cooldown=15;
      heavyTargets().forEach((enemy,i)=>{
        flash('wolf',x+i*14,y,10,'#c9eff6',.75,enemy.x,enemy.y);
        hit(enemy,power*2,critical,kind);
        player.hp=Math.min(player.max,player.hp+player.max*.028);
      });
    }
    if(kind==='siege'){
      const radius=(evolved?62:47)*size;
      flash('ring',target.x,target.y,radius,'#ffb879',.52);
      flash('beam',x,y-55,3,'#ffc18a',.35,target.x,target.y);
      blast(target.x,target.y,radius,power,undefined,kind);
      if(evolved) for(let i=-1;i<=1;i++) flash('fire',target.x+i*44,target.y+Math.abs(i)*28,radius*.7,'#ee8f53',4,0,0,power*.26,kind);
    }
  }
  function walk(dt){
    const ax=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
    const ay=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
    const dx=ax||ay?ax:input.dx,dy=ax||ay?ay:input.dy;
    let moveX=dx,moveY=dy,effort=1;
    if(eyeMode){
      if(Math.abs(dx)>.12)heading=(heading+clamp(dx,-1,1)*2.55*dt+TAU)%TAU;
      const forward=clamp(-dy,-.64,1);
      const side=Number(keys.has('e'))-Number(keys.has('q'));
      moveX=Math.cos(heading)*forward-Math.sin(heading)*side;
      moveY=Math.sin(heading)*forward+Math.cos(heading)*side;
      effort=Math.min(1,Math.hypot(moveX,moveY));
    }
    player.moving=Math.hypot(moveX,moveY)>.15;
    if(player.moving){
      player.angle=Math.atan2(moveY,moveX);
      if(!eyeMode){
        player.angle=Math.round(player.angle/(Math.PI/4))*(Math.PI/4);
        heading=player.angle;
      }
      const speed=136*Math.max(.5,1+buffs.speed+(rider?.2:0)+(player.rage>0?.22:0))*effort;
      player.x=clamp(player.x+Math.cos(player.angle)*speed*dt,-EDGE,EDGE);
      player.y=clamp(player.y+Math.sin(player.angle)*speed*dt,-EDGE,EDGE);
    }
    const danger=!retreated&&player.moving&&nearest(player.x,player.y,86);
    if(danger&&(danger.x-player.x)*Math.cos(player.angle)+(danger.y-player.y)*Math.sin(player.angle)<-12){
      retreatSeconds+=dt;
      if(retreatSeconds>=.5)retreated=true;
    }else retreatSeconds=0;
    player.hit=Math.max(0,player.hit-dt);
    player.rage=Math.max(0,player.rage-dt);
    player.hp=Math.min(player.max,player.hp+dt*(buildings[4]*.43+buffs.regen));
    cameraX+=(player.x-cameraX)*Math.min(1,dt*10);
    cameraY+=(player.y-cameraY)*Math.min(1,dt*10);
  }
  function bossAttack(enemy){
    const index=enemy.boss;
    const damage=enemy.damage*1.15;
    const hazard=(x,y,r,delay)=>flash('hazard',x,y,r,'#ff7d53',delay,0,0,damage);
    if(index===0){
      const dx=player.x-enemy.x,dy=player.y-enemy.y;
      const length=Math.min(1,118/(Math.hypot(dx,dy)||1));
      for(let i=1;i<=3;i++)hazard(enemy.x+dx*length*i/3,enemy.y+dy*length*i/3,27,.58+i*.11);
    } else if(index===1){
      hazard(enemy.x,enemy.y,77,.86);
      for(let i=0;i<7;i++){
        const angle=i*TAU/7+elapsed;
        shoot(enemy.x,enemy.y,enemy.x+Math.cos(angle)*80,enemy.y+Math.sin(angle)*80,enemy.damage*.72,true);
      }
    } else if(index===2){
      hazard(player.x,player.y,70,.91);
      for(let i=-1;i<=1;i++)shoot(enemy.x,enemy.y,player.x+i*52,player.y,enemy.damage,true);
    } else {
      const heading=player.moving?player.angle:elapsed;
      for(let i=0;i<3;i++)hazard(player.x+Math.cos(heading)*i*73,player.y+Math.sin(heading)*i*73,57,.8+i*.22);
    }
    sound.play('drum');
  }
  let separationTurn=0;
  function updateEnemies(dt){
    grid.rebuild();
    separationTurn^=1;
    for(const enemy of enemies.objects){
      if(!enemy.active) continue;
      const dx=player.x-enemy.x,dy=player.y-enemy.y,dist=Math.hypot(dx,dy)||1;
      let vx=dx/dist,vy=dy/dist;
      if(enemy.kind===2 && enemy.boss<0 && dist<155){
        vx*=dist<112?-.74:0;vy*=dist<112?-.74:0;
      }
      if((enemy.index&1)===separationTurn)grid.separate(enemy);
      vx+=enemy.pushX;vy+=enemy.pushY;
      const rate=enemy.speed*(aggression>elapsed?1.3:1)*(enemy.slow>elapsed?.44:1);
      if(enemy.stun<elapsed){
        enemy.x=clamp(enemy.x+vx*rate*dt,-EDGE,EDGE);
        enemy.y=clamp(enemy.y+vy*rate*dt,-EDGE,EDGE);
      }
      enemy.hit=Math.max(0,enemy.hit-dt);
      if(dist<enemy.r+9) injury(enemy.damage);
      if((enemy.kind===2||enemy.boss>=0)&&dist<320){
        enemy.shot-=dt;
        if(enemy.shot<=0){
          enemy.shot=enemy.boss>=0?[2.5,2.3,2.15,1.95][enemy.boss]:2.75;
          if(enemy.boss>=0)bossAttack(enemy);
          else shoot(enemy.x,enemy.y,player.x,player.y,enemy.damage,true);
        }
      }
    }
    grid.rebuild();
  }
  function updateSites(dt){
    for(const site of sites){
      const near=distance(player.x,player.y,site.x,site.y)<51**2;
      if(!site.built){
        site.progress=near?site.progress+dt:0;
        const time=site.need;
        if(site.progress>=time){
          site.built=true;
          site.turn=0;
          gold+=25;
          announce(site.kind==='iron'?'Savaş Demirhanesi kuruldu':'Gözcü Kulesi kuruldu');
          sound.play('capture');
          const structure=shuffle(civ.units.filter(unit=>!itemLevel(unit) && canUpgradeItem(unit)),random.field)[0];
          if(structure) addPassive(structure);
        } else if(near) announce(site.label+' · '+Math.max(1,Math.ceil(time-site.progress))+' sn',.15);
      } else if(site.kind==='iron'){
        site.turn-=dt;
        if(site.turn<=0){
          site.turn=1.2;
          const target=nearest(site.x,site.y,170);
          if(target){
            flash('ring',target.x,target.y,38,'#fcb275');
            blast(target.x,target.y,38,22+stage()*12);
          }
        }
      }
    }
  }
  function updateObjects(dt){
    for(const bolt of bolts.objects){
      if(!bolt.active) continue;
      bolt.x+=bolt.vx*dt;bolt.y+=bolt.vy*dt;bolt.ttl-=dt;
      if(bolt.ttl<=0){bolts.release(bolt);continue;}
      if(bolt.enemy){
        const radius=units.get('guard')?.evolved?75:11;
        if(distance(player.x,player.y,bolt.x,bolt.y)<radius**2){
          if(radius===11) injury(bolt.damage);
          else flash('ring',bolt.x,bolt.y,12,'#fbd38a',.16);
          bolts.release(bolt);
        }
      } else {
        grid.query(bolt.x,bolt.y,20,enemy=>{
          if(!bolt.active || distance(enemy.x,enemy.y,bolt.x,bolt.y)>(enemy.r+5)**2) return;
          hit(enemy,bolt.damage,false,bolt.source);
          bolts.release(bolt);
          return false;
        });
      }
    }
    for(const gem of gems.objects){
      if(!gem.active) continue;
      const d=distance(player.x,player.y,gem.x,gem.y);
      const magnet=gem.chest?(gem.relic>=0?72:46):57+buffs.magnet;
      if(!gem.chest && sites.some(site=>site.built&&site.kind==='iron'&&distance(site.x,site.y,gem.x,gem.y)<132**2)){
        xp+=gem.value*(1+buffs.xp+.08*buildings[2]);
        gems.release(gem);
        continue;
      }
      if(d<magnet*magnet){
        const speed=gem.chest?118:220;
        const r=Math.sqrt(d)||1;
        gem.x+=(player.x-gem.x)/r*speed*dt;
        gem.y+=(player.y-gem.y)/r*speed*dt;
      }
      if(d<15**2){
        xp+=gem.value*(1+buffs.xp+.08*buildings[2]);
        if(gem.chest)pending.push({type:'chest',relic:gem.relic});
        if(elapsed-lastPickupSound>.14){sound.play('pickup');lastPickupSound=elapsed;}
        gems.release(gem);
      }
    }
    for(const fx of effects.objects){
      if(!fx.active) continue;
      fx.ttl-=dt;
      if(fx.type==='fire'){
        fx.tick-=dt;
        if(fx.tick<=0){blast(fx.x,fx.y,fx.r,fx.damage,undefined,fx.source);fx.tick=.43;}
      }
      if(fx.ttl<=0){
        if(fx.type==='hazard'&&distance(fx.x,fx.y,player.x,player.y)<fx.r**2) injury(fx.damage);
        effects.release(fx);
      }
    }
    for(const fx of vfx.objects)if(fx.active&&(fx.ttl-=dt)<=0)vfx.release(fx);
  }
  function schedule(){
    if(elapsed>=nextSite){
      const angle=random.field()*TAU;
      const landmark=sites.length===0?art.places[1]:null;
      const kind=random.field()<Math.min(.9,.43+buildings[3]*.07)?'iron':random.field()<.5?'spring':'mound';
      const label=kind==='iron'?'Demir Madeni':kind==='spring'?'Kutsal Pınar':'Eski Kurgan';
      sites.push({x:landmark?landmark[1]:clamp(player.x+Math.cos(angle)*260,-EDGE+60,EDGE-60),y:landmark?landmark[2]:clamp(player.y+Math.sin(angle)*260,-EDGE+60,EDGE-60),kind,label,need:captureTime(builder,kind,timing),progress:0,built:false});
      announce(label+' keşfedildi',3.8);
      nextSite+=timing.sites;
    }
    if(nextBoss<timing.bosses.length&&elapsed>=timing.bosses[nextBoss]){
      around(3,nextBoss);
      announce(bossName(nextBoss)+' sahada!',5);
      sound.play('boss');
      nextBoss++;
    }
    if(elapsed>=nextElite){
      around(3,-1,true);
      nextElite+=timing.elites;
    }
    if(nextCouncil<timing.councils.length&&elapsed>=timing.councils[nextCouncil]){
      pending.push({type:'council'});
      nextCouncil++;
    }
    if(elapsed>=nextSpawn){
      const era=stage(),final=elapsed>=timing.bosses.at(-1), surge=intro?3:final?18:era===2?10:era===1?5:2+Math.floor(elapsed/72);
      const max=final?660:era===2?520:era===1?270:105;
      for(let i=0;i<surge;i++){
        const roll=random.spawn();
        const variant=!intro&&elapsed>25&&roll>.88;
        const kind=variant?threat[0]:buffs.assassins&&roll<.12?4:era===0?Number(roll>.45):roll<.28?2:roll<.56?3:roll<.8?1:0;
        around(kind,-1,false,activeEnemies<max,variant);
      }
      nextSpawn+=intro?1.15:final?.22:era===2?.36:era===1?.52:Math.max(.6,1.15-elapsed*.002);
    }
  }
  function draft(){
    const max=buildings[0]>0?4:3;
    const skills=[], gear=[];
    for(const config of civ.units){
      const [kind,name,passive,doctrine,info,,symbol]=config,unit=units.get(kind),passiveLevel=itemLevel(config);
      const [stat,,amount]=data.passives[data.mechanics.indexOf(kind)];
      const bonus=['banner','siege'].includes(kind)?Math.round(amount):'%'+Math.round(amount*100);
      if(unit?unit.level<loadout.maxLevel:units.size<loadout.slots) skills.push({
        name:name+' · Sv. '+((unit?.level||0)+1),info:info+' · '+doctrine,symbol,
        label:unit?'Yetenek yükseltmesi':'Yeni yetenek',tone:'skill',apply:()=>addUnit(config)
      });
      if(canUpgradeItem(config)) gear.push({
        name:passive+' · Sv. '+(passiveLevel+1),info:stat+' +'+bonus+' · '+name,symbol,
        label:passiveLevel?'Eşya yükseltmesi':'Yeni eşya',tone:'gear',apply:()=>addPassive(config)
      });
    }
    shuffle(skills,random.draft);shuffle(gear,random.draft);
    const choices=[];
    if(skills.length)choices.push(skills.pop());
    if(gear.length)choices.push(gear.pop());
    choices.push(...shuffle(skills.concat(gear),random.draft).slice(0,max-choices.length));
    if(!choices.length){
      player.hp=Math.min(player.max,player.hp+player.max*.3);
      gold+=30;
      announce('Seviye '+level+' · +30 Akçe ve can yenileme');
      resume();
      return;
    }
    if(rerolls>0&&choices.length>1) choices.push({name:'Kartları Yenile',info:rerolls+' yenileme hakkı kaldı.',symbol:'spark',apply:()=>{rerolls--;draft();return true;}});
    showDialog('Seviye '+level,units.size+' / '+loadout.slots+' yetenek · '+items.size+' / '+loadout.slots+' eşya',
      choices.map(({name,info,symbol,label,tone})=>[name,info,{symbol,label,tone}]),index=>{
        if(!choices[index].apply()){sound.play('choose');resume();}
      },false,'draft');
  }
  function evolveOrResume(){
    const unit=[...units.values()].find(candidate=>!candidate.evolved&&candidate.level>=threshold&&items.has(candidate.config[0]));
    if(!unit){resume();return;}
    showDialog('Savaş Doktrini',unit.config[5],[[unit.config[3],unit.config[1]+' + '+unit.config[2],{symbol:unit.config[6],label:'Doktrin',tone:'relic'}]],()=>{
      unit.evolved=true;
      unit.cooldown=0;
      announce(unit.config[3]+' etkin',4);
      sound.play('capture');
      resume();
    });
  }
  function chest(index=-1){
    if(index<0){
      gold+=65;
      announce('Ganimet sandığı · +65 Akçe');
      evolveOrResume();
      return;
    }
    const [name,detail,symbol,stats]=data.relics[index];
    const full=items.size>=loadout.slots;
    const equipped=Array.from(items.entries());
    const equip=()=>{
      items.set('relic-'+index,{name,symbol,stats,level:1,relic:true});
      modifyItem(stats,1);
      announce(name+' takıldı',4);
      sound.play('capture');
      evolveOrResume();
    };
    const choices=full
      ? equipped.map(([,item])=>[item.name+' yerine tak',(item.relic?'Komutan eşyası':'Sv. '+item.level)+' · Mevcut bonuslar kaldırılır.',{symbol:item.symbol,tone:'gear'}])
      : [['Eşyayı Tak','Boş bir eşya yuvasına yerleştir.',{symbol,tone:'relic'}]];
    choices.push(['Hazineye Gönder','+100 Akçe',{symbol:'coin'}]);
    showDialog(name,bossName(index)+' ganimeti · '+detail+(full?' · Değiştireceğin eşyayı seç.':''),choices,i=>{
      if(i===choices.length-1){gold+=100;evolveOrResume();return;}
      if(full){
        const [key,item]=equipped[i];
        modifyItem(item.stats,-item.level);
        items.delete(key);
      }
      equip();
    },false,'loot');
  }
  function council(){
    const index=decisions[decisionNumber++%decisions.length];
    const [title,...base]=civ.decisions?.[index]||data.decisions[index];
    const recruit=shuffle(civ.units.filter(unit=>!units.has(unit[0])),random.council)[0];
    const alternatives=[
      ['Savaş payı','Tüm birliklerin hasarı +%20.',{damage:.20}],
      ['Şifacıları çağır','Maksimum canın %35’ini yenile.',{heal:.35}],
      ['Hafif teçhizat','Hareket hızı +%12 ve toplama menzili +15.',{speed:.12,magnet:15}]
    ];
    const third=recruit&&units.size<loadout.slots
      ? ['Birlik topla','Yeni birlik · '+recruit[1],{recruit:true}]
      : alternatives[Math.floor(random.council()*alternatives.length)];
    const options=shuffle([...base,third],random.council);
    showDialog(civ.council+' · '+title,decisionNumber+' / '+timing.councils.length+' karar · Seçim bu sefer boyunca geçerli.',options.map(([name,detail])=>[name,detail]),i=>{
      councilChoices.push(options[i][0]+(options[i][2].recruit?' · '+recruit[1]:''));
      for(const [key,value] of Object.entries(options[i][2])){
        if(key==='gold')gold+=value;
        else if(key==='aggression')aggression=Math.max(elapsed+value,aggression);
        else if(key==='heal')player.hp=Math.min(player.max,player.hp+player.max*value);
        else if(key==='recruit')addUnit(recruit);
        else if(key==='passive'){
          const config=shuffle(civ.units.filter(canUpgradeItem),random.council)[0];
          if(config)addPassive(config);
        } else buffs[key]+=value;
      }
      resume();
    });
  }
  function checkPrompts(){
    if(paused||ended) return;
    const bossLoot=pending.findIndex(event=>event.type==='chest'&&event.relic>=0);
    if(bossLoot>=0){
      paused=true;resetInput();sound.intensity(stage(),false,true);
      chest(pending.splice(bossLoot,1)[0].relic);
      return;
    }
    if(xp>=goal&&!intro){
      xp-=goal;level++;goal=Math.round(8+level*4.8+level**1.29);
      onLevel();
      paused=true;resetInput();sound.play('level');sound.intensity(stage(),false,true);draft();
      return;
    }
    const next=pending.shift();
    if(!next) return;
    paused=true;resetInput();sound.intensity(stage(),false,true);
    if(next.type==='chest')chest(next.relic);
    else council();
  }
  function update(dt) {
    elapsed=Math.min(timing.duration,elapsed+dt);
    walk(dt);visitRegions();schedule();updateEnemies(dt);updateSites(dt);
    if(intro&&introBeat<2&&elapsed>=[4,9][introBeat]){
      announce(['Birliklerin otomatik saldırır.','Şan taşlarına yaklaş, birliğini güçlendir.'][introBeat++],4);
      if(introBeat===2){
        level=2;
        addUnit(civ.units.find(unit=>unit[0]==='archer'));
        xp=0;
        announce('Şan topladın · Atlı okçular katıldı',4);
        sound.play('level');
      }
    }
    shake=Math.max(0,shake-dt);
    const counters=[0,0,0],counts=[0,0,0];
    for(const kind of units.keys())counts[ring[kind]]++;
    let index=0;
    for(const unit of units.values()){
      const kind=unit.config[0],layer=ring[kind];
      unit.cooldown-=dt;
      formation(unit,index++,counts,counters);
      counters[layer]++;
      if(unit.cooldown<=0)useUnit(unit,unit.x,unit.y);
      if(kind==='bard'&&unit.evolved&&kills>=unit.nextWave){
        unit.nextWave=50*(Math.floor(kills/50)+1);
        flash('ring',player.x,player.y,Math.hypot(width,height)*.59,'#ffe09a',.8);
        blast(player.x,player.y,Math.hypot(width,height)*.59,105+stage()*70);
      }
    }
    updateObjects(dt);
    if(player.hp<=0){finish(false,'defeat');return;}
    if(elapsed+1e-7>=timing.duration){elapsed=timing.duration;finish(true,'complete');return;}
    checkPrompts();
  }
  function disc(x,y,r,fill,stroke){
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function path(points,color,width=1){
    ctx.lineWidth=width;ctx.strokeStyle=color;
    ctx.beginPath();ctx.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
    ctx.stroke();
  }
  function diamond(x,y,r,fill){
    ctx.fillStyle=fill;ctx.beginPath();
    ctx.moveTo(x,y-r);ctx.lineTo(x+r*.8,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r*.8,y);
    ctx.closePath();ctx.fill();
  }
  function drawGround(left,top) {
    const painted=art.terrain(ctx,left-7,top-7,width+14,height+14);
    if(painted){ctx.fillStyle='#26231229';ctx.fillRect(left-7,top-7,width+14,height+14);}
    if(!painted){
      ctx.fillStyle=pattern;
      ctx.fillRect(left-7,top-7,width+14,height+14);
    }
    for(const tile of decor){
      if(painted&&tile.type===0)continue;
      const {x,y,r,type}=tile;
      if(!visible(x,y,left,top,35))continue;
      if(type===0){
        disc(x+4,y+7,r+2,'#18211862');
        disc(x,y,r,'#253324');
        disc(x-4,y-4,r*.76,'#3e5035');
        disc(x+3,y-6,r*.53,'#526142');
      } else {
        path([x-r/2,y+3,x,y-2,x+r/2,y+1],type===1?'#aa9a635c':'#202d215a',1.6);
        path([x-2,y+5,x+2,y-4],'#afaa6b52');
      }
    }
    ctx.strokeStyle='#b9954fb3';
    ctx.lineWidth=2;
    ctx.strokeRect(-EDGE,-EDGE,EDGE*2,EDGE*2);
  }
  function visible(x,y,left,top,extra=28){
    return x>=left-extra&&x<=left+width+extra&&y>=top-extra&&y<=top+height+extra;
  }
  function drawSite(site,left,top){
    const {x,y,progress,built,kind}=site;
    const iron=kind==='iron';
    if(!visible(x,y,left,top,65)){
      if(built)return;
      const angle=Math.atan2(y-cameraY,x-cameraX);
      const cx=clamp(cameraX+Math.cos(angle)*width*.46,left+18,left+width-18);
      const cy=clamp(cameraY+Math.sin(angle)*height*.44,top+110,top+height-80);
      ctx.save();ctx.translate(cx,cy);ctx.rotate(angle);
      ctx.fillStyle='#f7cf83';ctx.beginPath();ctx.moveTo(11,0);ctx.lineTo(-7,-9);ctx.lineTo(-7,9);ctx.closePath();ctx.fill();
      ctx.restore();return;
    }
    ctx.lineWidth=2;
    disc(x,y,51,built?'#b49a3d18':'#d2ad4b34',iron?'#e2b679':'#a1e4bb');
    if(built&&!iron){ctx.lineWidth=1;disc(x,y,147,null,'#bce5a650');}
    if(progress>0&&!built){
      ctx.beginPath();ctx.arc(x,y,56,-Math.PI/2,-Math.PI/2+TAU*progress/site.need);
      ctx.strokeStyle='#ffe2a6';ctx.lineWidth=4;ctx.stroke();
    }
    if(built && !art.tower(ctx,iron,x,y,58)){
      ctx.fillStyle='#26291a';ctx.fillRect(x-15,y-19,30,37);
      ctx.fillStyle=iron?'#ba633e':'#bdae79';ctx.fillRect(x-13,y-13,26,24);
      diamond(x,y-19,20,iron?'#463726':'#735a37');
      if(iron)disc(x,y+3,6,'#f7a34a');
      else path([x-5,y+11,x-5,y-26,x+12,y-24,x-5,y-18],'#f2cd85',2);
    } else if(!built)diamond(x,y,12,iron?'#d9b97c':'#8dd6b7');
    ctx.textAlign='center';ctx.font='700 11px system-ui';ctx.fillStyle='#fff1c8';
    ctx.fillText(built?(iron?'Demirhane':'Gözcü Kulesi'):site.label,x,y+37);
  }
  function actor(x,y,r,body,head,gear,horsed=false,wolf=false){
    ctx.fillStyle='#161b1599';
    ctx.beginPath();ctx.ellipse(x+1,y+r*.48,r*1.18,r*.63,0,0,TAU);ctx.fill();
    if(horsed||wolf){
      ctx.fillStyle=wolf?body:'#513d2d';
      ctx.beginPath();ctx.ellipse(x,y+2,r*1.35,r*.68,.10,0,TAU);ctx.fill();
      disc(x+r*.92,y-r*.35,r*.47,wolf?head:'#75614b');
      path([x-r*.55,y+r*.27,x-r*.78,y+r*.95,x-r*.32,y+r*.83],gear,1.5);
      if(wolf)return;
    }
    path([x-r*.41,y+r*.33,x-r*.52,y+r*.85,x-r*.12,y+r*.71],gear,Math.max(1,r*.23));
    path([x+r*.33,y+r*.38,x+r*.56,y+r*.84],gear,Math.max(1,r*.23));
    disc(x,y,r*.73,body,'#211d13');
    disc(x,y-r*.53,r*.37,head,'#211d13');
    path([x-r*.22,y-r*.75,x+r*.16,y-r*.81],gear,Math.max(1,r*.13));
    path([x+r*.49,y+r*.23,x+r*1.05,y-r*.62],gear,Math.max(1,r*.14));
  }
  function eachTroop(visit){
    for(const unit of units.values()){
      const {x,y}=unit;
      const allies=unit.evolved?9:Math.min(7,2+unit.level);
      for(let i=0;i<allies;i++){
        const angle=i*TAU/allies+elapsed*.5;
        const r=i===0?0:10+unit.level;
        visit(unit,x+Math.cos(angle)*r,y+Math.sin(angle)*r+Math.sin(elapsed*9+i)*.85,i,Math.cos(angle)<0);
      }
    }
  }
  function drawTroop(unit,x,y,index,flip){
    const kind=unit.config[0];
    const tint=unit.evolved?'#f0c988':['#a9b666','#78aa9c','#bda374'][ring[kind]];
    ctx.fillStyle='#10170d8a';
    ctx.beginPath();ctx.ellipse(x,y+4,index?5.4:7,2.7,0,0,TAU);ctx.fill();
    if(!art.troop(ctx,kind,x,y,index?19:30,flip,unit.evolved&&index===0))
      actor(x,y,5.6,tint,'#ebe1b3','#dfd2a7',kind==='cavalry'||kind==='archer');
    if(kind==='banner'&&index===0)path([x,y+4,x,y-14,x+9,y-11,x,y-7],'#efd288',1.4);
  }
  function drawEffect(fx){
    const {x,y,r,color,type,xx,yy,ttl,max}=fx;
    const fade=ttl/max;
    ctx.globalAlpha=Math.max(.1,fade);
    if(type==='ring'){
      ctx.lineWidth=2.4;
      disc(x,y,r*(.55+(1-fade)*.45),null,color);
    } else if(type==='fire'||type==='hazard'){
      ctx.globalAlpha=type==='hazard'?.35:.2;
      disc(x,y,r,color);
      ctx.globalAlpha=.85;
      ctx.lineWidth=1.4;
      disc(x,y,r,null,color);
      if(type==='hazard')disc(x,y,r*(1-fade),null,color);
    } else if(type==='charge'){
      ctx.globalAlpha=fade*.32;
      path([x,y,xx,yy],color,r*1.35);
      ctx.globalAlpha=fade;
      const advance=(1-fade)*(xx-x);
      for(let i=0;i<6;i++)actor(x+advance-i*14,y+((i%3)-1)*r*.48,10,'#d7b16d','#ecd9a0','#f4e2ad',true);
    } else if(type==='spark'){
      for(let i=0;i<4;i++){
        const angle=i*TAU/4+x+y,advance=(1-fade)*r;
        path([x+Math.cos(angle)*advance,y+Math.sin(angle)*advance,x+Math.cos(angle)*(advance+4),y+Math.sin(angle)*(advance+4)],color,1.4);
      }
    } else if(type==='number'){
      ctx.fillStyle=color;ctx.textAlign='center';ctx.font='700 11px system-ui';
      ctx.fillText(fx.value,x,y-13-(1-fade)*21);
    } else if(type==='wolf'){
      actor(x+(xx-x)*(1-fade),y+(yy-y)*(1-fade),r,color,'#e4fbfa','#a2d7dc',false,true);
    } else {
      path([x,y,x+(xx-x)*.4+13,y+(yy-y)*.44,xx,yy],color,r);
    }
    ctx.globalAlpha=1;
  }
  function mapLabel(name,x,y,color){
    ctx.font='700 10px system-ui';ctx.textAlign='center';
    ctx.lineWidth=3;ctx.strokeStyle='#151911e8';ctx.strokeText(name,x,y);
    ctx.fillStyle=color;ctx.fillText(name,x,y);
  }
  function miniMap(){
    const size=64,x=width-size-11,y=102,cx=x+32,cy=y+32;
    const sin=Math.sin(heading),cos=Math.cos(heading);
    function local(wx,wy){
      const dx=(wx-player.x)*.045,dy=(wy-player.y)*.045;
      return eyeMode?[-dx*sin+dy*cos,-dx*cos-dy*sin]:[dx,dy];
    }
    function mark(wx,wy,r,color){
      const [mx,my]=local(wx,wy);
      diamond(cx+clamp(mx,-28,28),cy+clamp(my,-28,28),r,color);
    }
    ctx.fillStyle='#141c14e6';ctx.fillRect(x,y,size,size);
    ctx.strokeStyle='#b7a16e';ctx.lineWidth=1;ctx.strokeRect(x,y,size,size);
    if(eyeMode){
      ctx.fillStyle='#d9c58828';
      ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx-17,cy-27);ctx.lineTo(cx+17,cy-27);ctx.closePath();ctx.fill();
      path([cx-2,cy-4,cx,cy-7,cx+2,cy-4],'#f7e9bb');
    }
    for(const site of sites)mark(site.x,site.y,site.built?2:3,site.kind==='iron'?'#e2b679':'#a1e4bb');
    for(const [,wx,wy] of art.places){
      const [mx,my]=local(wx,wy);
      if(Math.abs(mx)<28&&Math.abs(my)<28)disc(cx+mx,cy+my,2,'#bcb48c');
    }
    if(bossEnemy?.active&&bossEnemy.boss>=0)mark(bossEnemy.x,bossEnemy.y,3,'#ed855f');
    for(const loot of gems.objects)if(loot.active&&loot.relic>=0)mark(loot.x,loot.y,3,'#f8c96e');
    disc(cx,cy,2.4,'#f7e9bb');
  }
  function draw(){
    const left=cameraX-width/2,top=cameraY-height/2;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    if(eyeMode){
      eye.draw(ctx,{width,height,player,heading,elapsed,shake,bossName,eachTroop,sites,crowdSize:activeEnemies,lowResolution:smoothMs>22,
        enemies:enemies.objects,gems:gems.objects,bolts:bolts.objects,effectLayers});
      miniMap();
      return;
    }
    ctx.save();
    ctx.translate(-left+(shake?Math.sin(elapsed*100)*shake*8:0),-top+(shake?Math.cos(elapsed*80)*shake*5:0));
    ctx.lineJoin='round';ctx.lineCap='round';
    drawGround(left,top);
    for(const site of sites)drawSite(site,left,top);
    for(const gem of gems.objects){
      if(!gem.active||!visible(gem.x,gem.y,left,top))continue;
      if(gem.chest){
        const relic=gem.relic>=0;
        const bob=Math.sin(elapsed*5)*3;
        if(relic){
          const glow=ctx.createRadialGradient(gem.x,gem.y-8,0,gem.x,gem.y-8,31);
          glow.addColorStop(0,'#fce696c0');glow.addColorStop(1,'#f0b44600');
          disc(gem.x,gem.y-8,31,glow);
          path([gem.x,gem.y-5,gem.x,gem.y-51-bob],'#f4d3809c',2);
        }
        if(!art.chest(ctx,gem.x,gem.y+bob,relic?35:26,relic)){
          ctx.fillStyle='#81572f';ctx.fillRect(gem.x-10,gem.y-7,20,14);
          ctx.strokeStyle='#f0be75';ctx.lineWidth=2;ctx.strokeRect(gem.x-10,gem.y-7,20,14);
          diamond(gem.x,gem.y,4,'#fae2a4');
        }
        if(relic)mapLabel(data.relics[gem.relic][0],gem.x,gem.y-31,'#ffdfa0');
      } else {
        diamond(gem.x,gem.y,gem.value>1?4.8:3.4,gem.value>1?'#6fd3ba':'#53b69e');
        diamond(gem.x,gem.y-1,1.7,'#e1ffe9');
      }
    }
    for(const enemy of enemies.objects){
      if(!enemy.active||!visible(enemy.x,enemy.y,left,top))continue;
      const {x,y,r}=enemy;
      const color=enemy.hit?'#f0cf9e':enemy.slow>elapsed?'#8bc6db':['#bd8260','#ba6850','#99574d','#914e44','#bf535f'][enemy.kind];
      const heavy=enemy.boss>=0||enemy.elite;
      const size=enemy.boss>=0?67+enemy.boss*7:enemy.elite?43:25+enemy.kind*2;
      ctx.fillStyle='#130e0b8c';
      ctx.beginPath();ctx.ellipse(x,y+4,r*.9,r*.41,0,0,TAU);ctx.fill();
      if(heavy){ctx.lineWidth=1.5;disc(x,y,r+4,null,enemy.boss>=0?'#f1a05e':'#e8c284');}
      const bob=Math.sin(elapsed*(enemy.boss>=0?6:10)+enemy.index)*1.25;
      if(!art.enemy(ctx,enemy,x,y+bob,size,player.x>x))
        actor(x,y,r,color,'#e4b196','#cd9380',false,enemy.kind===0);
      if(enemy.slow>elapsed){ctx.lineWidth=1;disc(x,y,r+2,null,'#aee6ff');}
      if(enemy.elite)mapLabel(data.elite[0],x,y-r-18,'#ffe3a7');
    }
    ctx.lineWidth=1;
    for(const r of [29,53,82])disc(player.x,player.y,r,null,'#dfcc8033');
    eachTroop(drawTroop);
    const {x,y}=player;
    ctx.lineWidth=1.6;
    disc(x,y,17,'#23271b84',player.rage?'#ff9a56':'#e5d7a0');
    if(player.hit>.21)disc(x,y,21,null,'#fc9778bb');
    if(!art.leader(ctx,x,y+(player.moving?Math.sin(elapsed*13)*1.35:0),56+stage()*5,Math.cos(player.angle)<-.1,player.hit>0))
      actor(x,y,11.8,player.hit?'#f4dbaf':'#51868c','#eacda0','#fbe7ad',true);
    for(const bolt of bolts.objects){
      if(bolt.active&&visible(bolt.x,bolt.y,left,top))path([bolt.x,bolt.y,bolt.x-bolt.vx*.028,bolt.y-bolt.vy*.028],bolt.enemy?'#e79a75':'#ffdfa1',1.55);
    }
    for(const layer of effectLayers)for(const fx of layer)if(fx.active&&visible(fx.x,fx.y,left,top,Math.max(fx.r,300)))drawEffect(fx);
    ctx.restore();
    miniMap();
  }
  function hud(){
    nodes.time.textContent=clock(elapsed);
    nodes.era.textContent=intro?'İlk Sürüş · 20 sn':civ.stages[stage()];
    nodes.hp.style.width=clamp(player.hp/player.max*100,0,100)+'%';
    nodes.xp.style.width=clamp(xp/goal*100,0,100)+'%';
    nodes.age.style.width=elapsed/timing.duration*100+'%';
    nodes.score.textContent='◈ '+gold+'  ·  ⚔ '+kills+(tier>1?' · Tuğ '+tier:'');
    if(!intro)onProgress(elapsed);
    nodes.notice.textContent=elapsed<noticeUntil?notice:'';
    nodes.help.hidden=elapsed>helpUntil;
    nodes.place.classList.toggle('show',elapsed<placeUntil);
    const bossActive=Boolean(bossEnemy?.active&&bossEnemy.boss>=0);
    nodes.boss.hidden=!bossActive;
    if(bossActive)nodes.boss.title=data.bossWeaknesses[bossEnemy.boss][2];
    if(bossActive){
      nodes.boss.firstElementChild.textContent=bossName(bossEnemy.boss);
      nodes.boss.querySelector('small').textContent=data.bossWeaknesses[bossEnemy.boss][2];
      nodes.boss.querySelector('.meter span').style.width=clamp(bossEnemy.hp/bossEnemy.max*100,0,100)+'%';
    }
    sound.intensity(stage(),bossActive,paused);
    const skillSlots=Array.from(units.values(),unit=>slot(unit.config[1],unit.config[6],unit.level,unit.evolved));
    const itemSlots=Array.from(items.values(),item=>slot(item.name,item.symbol,item.level,item.relic));
    const row=(label,icons)=>'<div class="inventory-row" role="group" aria-label="'+label+'"><span>'+label+'</span>'+icons.join('')+'<i class="empty-slot" aria-hidden="true"></i>'.repeat(loadout.slots-icons.length)+'</div>';
    const slots=row('Yetenek',skillSlots)+row('Eşya',itemSlots);
    if(nodes.slots.innerHTML!==slots)nodes.slots.innerHTML=slots;
  }
  function slot(name,symbol,level,special){
    return '<i class="'+(special?'special-slot':'')+'" title="'+name+' · Sv. '+level+'" aria-label="'+name+' · Seviye '+level+'">'+icon(symbol)+'<small>'+(special?'✦':level)+'</small></i>';
  }
  function frame(now){
    const frameMs=now-last;
    last=now;
    if(!paused && !ended){
      smoothMs+=.04*(Math.min(frameMs,90)-smoothMs);
      if(now-lastScaleCheck>1600&&smoothMs>22&&ratio>1){
        ratio=Math.max(1,ratio-.25);resize();lastScaleCheck=now;
      }
      step.update(frameMs/1000,()=>!paused&&!ended);
      if(!ended)draw();
    }
    if(now>=updateUI){hud();updateUI=now+130;}
    if(!ended) animation=requestAnimationFrame(frame);
  }
  function down(event){
    if(paused||input.pointer!==null)return;
    ensureSound();
    const rect=canvas.getBoundingClientRect();
    input.pointer=event.pointerId;
    input.x=event.clientX;input.y=event.clientY;
    overlay.style.left=(event.clientX-rect.left-35)+'px';
    overlay.style.top=(event.clientY-rect.top-35)+'px';
    overlay.classList.add('active');
    canvas.setPointerCapture(event.pointerId);
  }
  function move(event){
    if(input.pointer!==event.pointerId) return;
    const dx=event.clientX-input.x,dy=event.clientY-input.y;
    input.dx=dx/profile.sensitivity;input.dy=dy/profile.sensitivity;
    const dis=Math.max(27,Math.hypot(dx,dy));
    puck.style.transform='translate('+dx/dis*19+'px,'+dy/dis*19+'px)';
  }
  function resetInput(){
    keys.clear();input.pointer=null;input.dx=input.dy=0;
    overlay.classList.remove('active');puck.style.transform='';
  }
  const release = event=>{if(event.pointerId===input.pointer)resetInput();};
  function refreshView(){
    const current=eyeMode?'Hükümdar gözünden':'Taktik görünüm';
    const next=eyeMode?'Taktik görünüme geç':'Hükümdar gözüne geç';
    root.dataset.camera=eyeMode?'eye':'tactical';
    canvas.setAttribute('aria-label',current+' savaş alanı');
    viewButton.innerHTML=icon(eyeMode?'map':'eye');
    viewButton.title=next+' (V)';
    viewButton.setAttribute('aria-label',next);
    nodes.help.textContent=eyeMode?'Sürükle · Yukarı ilerle, sağa veya sola dön':'Sürükle · Sekiz yönde hareket et';
    $('#battle-view-label').textContent=current;
  }
  function toggleView(){
    if(paused||ended)return;
    eyeMode=!eyeMode;
    helpUntil=elapsed+6;
    resetInput();
    refreshView();
    onCameraChange(eyeMode?'eye':'tactical');
    canvas.focus({preventScroll:true});
  }
  function keyDown(event){
    const key=event.key.toLowerCase();
    if((key==='escape'||key==='p')&&!paused){event.preventDefault();pause();return;}
    if(paused)return;
    if(key==='v'&&!event.repeat){event.preventDefault();toggleView();return;}
    if(movementKeys.has(key)){event.preventDefault();keys.add(key);ensureSound();}
  }
  const keyUp=event=>keys.delete(event.key.toLowerCase());
  function resume(){
    paused=false;
    ensureSound();
    sound.resume();
    step.reset();
    last=performance.now();
    canvas.focus({preventScroll:true});
  }
  function pause(){
    if(ended||paused)return;
    paused=true;resetInput();sound.pause();
    showDialog('Sefer Duraklatıldı',map[0]+' · '+clock(elapsed),[['Sefere Dön','Kaldığın yerden devam et.'],['Seferi Bitir','Topladığın ganimetlerle başkente dön.']],i=>i?finish(false,'quit'):resume());
  }
  function suspend(){
    if(document.hidden)pause();
  }
  function finish(victory,reason){
    if(ended)return;
    ended=true;
    cancelAnimationFrame(animation);
    window.removeEventListener('resize',resize);
    window.removeEventListener('keydown',keyDown);
    window.removeEventListener('keyup',keyUp);
    window.removeEventListener('blur',resetInput);
    document.removeEventListener('visibilitychange',suspend);
    canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;
    resetInput();root.hidden=true;
    $('#battle-mute').onclick=null;
    viewButton.onclick=null;
    $('#main').closest('.layout').inert=false;
    $('.topbar').inert=false;
    sound.close();
    report({victory,reason,seconds:Math.floor(elapsed+1e-7),time:clock(elapsed),kills,unitCount:units.size,bossKills,retreated,captures:sites.filter(site=>site.built).length,councilChoices,activeSynergies:activeSynergies.map(synergy=>synergy.name),doctrines:[...units.values()].filter(unit=>unit.evolved).length,
      gold:Math.round((gold+Math.floor(elapsed/18)+(victory?350:0))*(1+buffs.reward)*(1+buildings[3]*.12)),
      glory:Math.floor(kills*.21+elapsed/24)+(victory?120:0),rank:victory?2:Number(elapsed>=timing.stages[0])});
  }
  function ensureSound(){
    if(soundStarted)return;
    soundStarted=true;
    sound.start();
  }
  root.hidden=false;
  $('.layout').inert=true;
  $('.topbar').inert=true;
  $('#battle-leader').textContent=leader[0];
  $('#battle-portrait').src=portraitUrl(portraitIndex(civIndex,leaderIndex));
  const mute=$('#battle-mute');
  mute.innerHTML=icon('volume');
  mute.title=mute.ariaLabel='Sesi Kapat';
  mute.ariaPressed='false';
  mute.onclick=()=>{
    ensureSound();
    const muted=sound.toggle();
    mute.innerHTML=icon(muted?'muted':'volume');
    mute.title=mute.ariaLabel=muted?'Sesi Aç':'Sesi Kapat';
    mute.ariaPressed=String(muted);
  };
  viewButton.onclick=toggleView;
  refreshView();
  visitRegions();
  addUnit(civ.units.find(unit=>unit[0]===leader[2]));
  resize();
  const initialUnit=units.values().next().value;
  formation(initialUnit,0,[1,1,1],[0,0,0]);
  if(intro){
    for(let i=-1;i<=1;i++)spawn(i===0?1:0,player.x+Math.cos(heading+i*.42)*(82+Math.abs(i)*15),player.y+Math.sin(heading+i*.42)*(82+Math.abs(i)*15));
  }else ensureSound();
  canvas.onpointerdown=down;canvas.onpointermove=move;
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
  window.addEventListener('resize',resize);
  window.addEventListener('keydown',keyDown);
  window.addEventListener('keyup',keyUp);
  window.addEventListener('blur',resetInput);
  document.addEventListener('visibilitychange',suspend);
  canvas.focus();
  draw();hud();
  animation=requestAnimationFrame(frame);
  return {pause};
}
