import {assetPath} from './visuals.js';

const TAU=Math.PI*2;
const NEAR=17;
const FAR=740;
const EYE_HEIGHT=48;
const FLOOR_WIDTH=1100;
const FLOOR_DEPTH=790;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

function load(name){
  const image=new Image();
  image.src=assetPath('assets/'+name);
  return image;
}

export function createEyeView(art){
  const panorama=load('eye-horizon.webp');
  const scenery=load('eye-scenery.webp');
  const reins=load('eye-reins.webp');
  const floor=document.createElement('canvas');
  floor.width=640;
  floor.height=494;
  const floorContext=floor.getContext('2d',{alpha:false});
  const backdrop=document.createElement('canvas');
  const backdropContext=backdrop.getContext('2d',{alpha:false});
  let lastPose='';
  const visible=[], entries=[], crowdCells=new Set();
  const circlePoint={};
  let floorX,floorY,floorFx,floorFy,terrainReady=false;
  const zone=art.mapIndex;
  const palette=['#6b714a','#65704c','#8b7650'];
  const landmarks=[
    {x:art.places[1][1],y:art.places[1][2],slot:[2,2,6][zone],height:[54,68,112][zone],name:art.places[1][0]},
    {x:art.places[2][1],y:art.places[2][2],slot:[0,4,7][zone],height:[110,106,47][zone],name:art.places[2][0]},
  ];
  const props=[...landmarks];
  for(let row=-6;row<=6;row++){
    for(let col=-6;col<=6;col++){
      const k=(row+6)*13+col+6;
      const x=col*315+Math.sin(k*4.29)*115+110;
      const y=row*315+Math.cos(k*9.17)*120+82;
      if(Math.hypot(x-art.places[0][1],y-art.places[0][2])<140)continue;
      const slots=[[0,5,0,1,3],[4,5,1,4,3],[1,5,7,1,5]][zone];
      const slot=slots[k%slots.length];
      const height=[124,38,69,64,126,23,114,51][slot]*(.8+(k%7)*.06);
      props.push({x,y,slot,height});
    }
  }
  let width,height,horizon,focal,eyeY,px,py,fx,fy,rx,ry;

  function point(x,y,z=0,out={}){
    const dx=x-px,dy=y-py;
    const depth=dx*fx+dy*fy;
    if(depth<NEAR||depth>FAR)return null;
    const scale=focal/depth,side=dx*rx+dy*ry;
    out.x=width/2+side*scale;out.y=horizon+(eyeY-z)*scale;out.depth=depth;out.scale=scale;
    return out;
  }
  function fade(depth){
    return 1-.77*clamp((depth-285)/(FAR-285),0,1);
  }
  function line(ctx,x,y,xx,yy,color,lineWidth=1){
    ctx.strokeStyle=color;ctx.lineWidth=lineWidth;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke();
  }
  function ellipse(ctx,x,y,r,stretch,fill){
    ctx.fillStyle=fill;
    ctx.beginPath();ctx.ellipse(x,y,r,r*stretch,0,0,TAU);ctx.fill();
  }
  function diamond(ctx,x,y,r,color){
    ctx.fillStyle=color;ctx.beginPath();
    ctx.moveTo(x,y-r);ctx.lineTo(x+r*.65,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r*.65,y);ctx.closePath();ctx.fill();
  }
  function label(ctx,name,x,y,color='#fff0bc'){
    ctx.font='700 11px system-ui';ctx.textAlign='center';
    ctx.lineWidth=4;ctx.strokeStyle='#161c13e8';ctx.strokeText(name,x,y);
    ctx.fillStyle=color;ctx.fillText(name,x,y);
  }
  function drawSky(ctx,heading){
    const sky=ctx.createLinearGradient(0,0,0,height);
    sky.addColorStop(0,'#31454b');sky.addColorStop(.43,'#b7a27a');
    sky.addColorStop(.46,'#87896a');sky.addColorStop(1,palette[zone]);
    ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
    if(panorama.naturalWidth){
      const w=Math.max(width*1.85,height*1.01),h=w*panorama.naturalHeight/panorama.naturalWidth;
      const offset=Math.sin(heading)*(w-width)*.36;
      ctx.drawImage(panorama,(width-w)/2+offset,horizon-h*.58,w,h);
    }
    const haze=ctx.createLinearGradient(0,horizon-26,0,horizon+50);
    haze.addColorStop(0,'#d8c7a100');haze.addColorStop(.55,'#d4bf8f32');haze.addColorStop(1,'#d5c79800');
    ctx.fillStyle=haze;ctx.fillRect(0,horizon-26,width,76);
  }
  function drawFloor(ctx){
    const sx=floor.width/FLOOR_WIDTH,sy=floor.height/FLOOR_DEPTH;
    if(!terrainReady||floorX!==px||floorY!==py||floorFx!==fx||floorFy!==fy){
      floorContext.resetTransform();
      floorContext.fillStyle=palette[zone];
      floorContext.fillRect(0,0,floor.width,floor.height);
      floorContext.setTransform(rx*sx,fx*sy,ry*sx,fy*sy,floor.width/2-(px*rx+py*ry)*sx,-(px*fx+py*fy)*sy);
      terrainReady=art.terrain(floorContext,px-860,py-860,1720,1720);
      floorX=px;floorY=py;floorFx=fx;floorFy=fy;
    }
    const base=horizon+eyeY*focal/FAR;
    for(let y=Math.ceil(base);y<height;){
      const step=y-base<44?3:5;
      const bottom=Math.min(height,y+step);
      const far=eyeY*focal/(y-horizon),near=eyeY*focal/(bottom-horizon);
      const slice=width*(near+far)*.5/focal*sx;
      ctx.drawImage(floor,(floor.width-slice)/2,near*sy,slice,Math.max(.14,(far-near)*sy),0,y,width,bottom-y+.45);
      y=bottom;
    }
    const fog=ctx.createLinearGradient(0,base,0,horizon+height*.195);
    fog.addColorStop(0,'#b8b38de6');fog.addColorStop(.24,'#b8aa80a1');fog.addColorStop(1,'#b8aa8000');
    ctx.fillStyle=fog;ctx.fillRect(0,base,width,height-base);
    ctx.fillStyle='#2c281944';ctx.fillRect(0,base,width,height-base);
  }
  function drawBackdrop(ctx,heading){
    if(backdrop.width!==width||backdrop.height!==height){
      backdrop.width=width;backdrop.height=height;lastPose='';
    }
    const pose=[Math.round(px*2),Math.round(py*2),Math.round(heading*400),Math.round(horizon),panorama.naturalWidth].join('/');
    if(pose!==lastPose||!terrainReady){
      drawSky(backdropContext,heading);
      drawFloor(backdropContext);
      lastPose=pose;
    }
    ctx.drawImage(backdrop,0,0);
  }
  function groundCircle(ctx,x,y,r,color,span=TAU){
    const count=24;
    ctx.lineWidth=2;ctx.strokeStyle=color;ctx.beginPath();
    let previous=false;
    for(let i=0;i<=count;i++){
      const a=span*i/count;
      const p=point(x+Math.cos(a)*r,y+Math.sin(a)*r,0,circlePoint);
      if(!p){previous=false;continue;}
      if(previous)ctx.lineTo(p.x,p.y);
      else ctx.moveTo(p.x,p.y);
      previous=true;
    }
    ctx.stroke();
  }
  function drawSite(ctx,site){
    const p=point(site.x,site.y);
    const col=site.kind==='iron'?'#e7bb71':'#b8eac2';
    groundCircle(ctx,site.x,site.y,51,col);
    if(site.progress>0&&!site.built)groundCircle(ctx,site.x,site.y,55,'#fff0a4',TAU*Math.min(1,site.progress/site.need));
    if(!p)return;
    const mark=clamp(p.scale*9,3,16);
    const y=p.y-clamp(p.scale*38,18,height*.24);
    if(!site.built){
      line(ctx,p.x,p.y,p.x,y,col,2);
      diamond(ctx,p.x,y,mark,col);
      label(ctx,site.label,p.x,y-mark-8,col);
    }
  }
  function place(list,type,entity,x,y,troop){
    const index=list.length;
    const entry=entries[index]??(entries[index]={p:{}});
    const p=point(x,y,0,entry.p);
    if(!p||p.x < -width*.38||p.x > width*1.38||p.y > height*1.36)return;
    entry.type=type;entry.entity=entity;entry.troop=troop;entry.detail=1;
    list.push(entry);
  }
  function billboard(ctx,entry,elapsed,bossName){
    const {type,entity,p,troop,detail}=entry;
    const viewX=p.x,viewY=p.y;
    ctx.globalAlpha=fade(p.depth)*clamp((p.depth-NEAR)/23,0,1);
    if(type==='prop'){
      const size=Math.min(height*.92,p.scale*entity.height);
      if(scenery.naturalWidth){
        const cell=160,slot=entity.slot;
        ctx.drawImage(scenery,(slot%4)*cell,Math.floor(slot/4)*cell,cell,cell,viewX-size/2,viewY-size,size,size);
      }
      if(entity.name&&p.depth<390)label(ctx,entity.name,viewX,viewY-size-8,'#eddfb0');
    } else if(type==='enemy'){
      const boss=entity.boss>=0;
      const scale=boss?77+entity.boss*9:entity.elite?65:entity.kind===0?38:49;
      const size=Math.min(height*.64,p.scale*scale);
      if(detail===0){
        const w=Math.min(size*.34,55),h=size*.64;
        ctx.fillStyle=entity.kind===0?'#544437':'#743e32';
        ctx.fillRect(viewX-w/2,viewY-h*.72,w,h*.65);
        ellipse(ctx,viewX,viewY-h*.78,Math.min(w*.42,17),1,entity.kind===0?'#716454':'#a16d4d');
      }else{
        ellipse(ctx,viewX,viewY,Math.min(size*.31,72),.25,'#13160a7d');
        if(!art.enemy(ctx,entity,viewX,viewY-size*.18,size,false)){
          ellipse(ctx,viewX,viewY-size*.53,size*.19,1.7,boss?'#643227':'#a2644e');
        }
      }
      if(boss||entity.elite){
        label(ctx,boss?bossName(entity.boss):'Ganimet Muhafızı',viewX,viewY-size-7,boss?'#ffc498':'#e8d49e');
      }
    } else if(type==='ally'){
      const size=Math.min(height*.38,p.scale*(troop?40:52));
      ellipse(ctx,viewX,viewY,Math.min(size*.26,46),.24,'#121b1078');
      art.troop(ctx,entity.config[0],viewX,viewY-size*.18,size,false,entity.evolved);
    } else if(type==='site'){
      const size=Math.min(height*.68,p.scale*79);
      art.tower(ctx,entity.kind==='iron',viewX,viewY-size*.18,size);
    } else {
      const chest=entity.chest;
      const r=clamp(p.scale*(chest?8:3),1.2,chest?18:6);
      const z=(Math.sin(elapsed*5+entity.index)*.9+4)*p.scale;
      if(chest){
        const size=r*2.6;
        art.chest(ctx,viewX,viewY-size*.24-z,size,entity.relic>=0);
        if(entity.relic>=0){
          line(ctx,viewX,viewY-z,viewX,viewY-z-r*4,'#ffdc7cc5',2);
          diamond(ctx,viewX,viewY-z-r*4,r*.45,'#ffdc88');
        }
      } else diamond(ctx,viewX,viewY-z,r,'#9de6c5');
    }
    ctx.globalAlpha=1;
  }
  function drawBolts(ctx,list){
    for(const bolt of list){
      if(!bolt.active)continue;
      const p=point(bolt.x,bolt.y,22);
      if(!p||p.x < -20||p.x > width+20)continue;
      const tail=point(bolt.x-bolt.vx*.045,bolt.y-bolt.vy*.045,22);
      if(!tail)continue;
      const size=clamp(p.scale*1.4,1,4);
      line(ctx,tail.x,tail.y,p.x,p.y,bolt.enemy?'#f19770':'#f9d489',size);
    }
  }
  function drawEffects(ctx,effects){
    for(const fx of effects){
      if(!fx.active)continue;
      const a=clamp(fx.ttl/fx.max,0,1);
      if(fx.type==='ring'||fx.type==='fire'||fx.type==='hazard'){
        ctx.globalAlpha=fx.type==='hazard'?.93:a*.86;
        groundCircle(ctx,fx.x,fx.y,fx.type==='ring'?fx.r*(.58+(1-a)*.42):fx.r,fx.color);
      } else if(fx.type==='number' || fx.type==='spark'){
        const p=point(fx.x,fx.y,26+(1-a)*22);
        if(p&&p.x>=0&&p.x<=width){
          ctx.globalAlpha=a;
          if(fx.type==='number')label(ctx,fx.value,p.x,p.y,fx.color);
          else diamond(ctx,p.x,p.y,clamp(p.scale*3,2,7),fx.color);
        }
      } else if(fx.type==='charge'||fx.type==='beam'){
        const p=point(fx.x,fx.y,16),q=point(fx.xx,fx.yy,16);
        if(p&&q){ctx.globalAlpha=a*.7;line(ctx,p.x,p.y,q.x,q.y,fx.color,3);}
      }
      ctx.globalAlpha=1;
    }
  }
  function awareness(ctx,enemies){
    const pressure=[0,0,0];
    for(const e of enemies){
      if(!e.active)continue;
      const dx=e.x-px,dy=e.y-py,r=Math.hypot(dx,dy);
      if(r>82||r===0)continue;
      const depth=dx*fx+dy*fy,side=dx*rx+dy*ry;
      if(depth>NEAR&&Math.abs(side)<depth*.8)continue;
      const edge=Math.abs(side)<Math.abs(depth)*.55?1:side<0?0:2;
      pressure[edge]=Math.max(pressure[edge],(1-r/95)*(e.boss>=0?1.3:1));
    }
    for(let i=0;i<3;i++){
      if(pressure[i]<=0)continue;
      const x=[15,width/2,width-15][i],y=i===1?height*.78:height*.56;
      ctx.save();ctx.translate(x,y);ctx.rotate([Math.PI,Math.PI*.5,0][i]);
      ctx.globalAlpha=clamp(.28+pressure[i]*.65,0,1);
      ctx.fillStyle='#f99c70';ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(-4,6);ctx.lineTo(-2,0);ctx.lineTo(-4,-6);ctx.closePath();ctx.fill();
      ctx.restore();
    }
  }
  function crowdDetail(dense){
    if(!dense)return;
    crowdCells.clear();
    let detail=0;
    for(let i=visible.length-1;i>=0;i--){
      const entry=visible[i];
      if(entry.type!=='enemy'||entry.entity.boss>=0||entry.entity.elite)continue;
      const {x,depth}=entry.p;
      const cell=(Math.floor(x/22)+32)*64+Math.floor(Math.log2(depth)*6);
      if(crowdCells.has(cell)){entry.detail=-1;continue;}
      crowdCells.add(cell);
      entry.detail=detail++<30?1:0;
    }
  }
  function draw(ctx,state){
    const {player,heading,elapsed,shake,sites,enemies,gems,bolts,effectLayers,bossName,eachTroop}=state;
    width=state.width;height=state.height;px=player.x;py=player.y;
    horizon=height*.41+(player.moving?Math.sin(elapsed*9)*2:0)+Math.sin(elapsed*69)*shake*5;
    focal=width*.74;eyeY=EYE_HEIGHT;
    fx=Math.cos(heading);fy=Math.sin(heading);rx=-fy;ry=fx;
    drawBackdrop(ctx,heading);
    visible.length=0;
    for(const prop of props)place(visible,'prop',prop,prop.x,prop.y);
    for(const site of sites){
      drawSite(ctx,site);
      if(site.built)place(visible,'site',site,site.x,site.y);
    }
    for(const enemy of enemies)if(enemy.active)place(visible,'enemy',enemy,enemy.x,enemy.y);
    for(const gem of gems)if(gem.active)place(visible,'gem',gem,gem.x,gem.y);
    eachTroop((unit,x,y,index)=>place(visible,'ally',unit,x,y,index));
    visible.sort((left,right)=>right.p.depth-left.p.depth);
    crowdDetail(state.crowdSize>210&&state.lowResolution);
    for(const entry of visible)if(entry.detail>=0)billboard(ctx,entry,elapsed,bossName);
    drawBolts(ctx,bolts);
    for(const layer of effectLayers)drawEffects(ctx,layer);
    awareness(ctx,enemies);
    if(reins.naturalWidth){
      const w=width*1.09,h=w*reins.naturalHeight/reins.naturalWidth;
      const bob=player.moving?Math.sin(elapsed*10)*4:Math.sin(elapsed*2.7)*1.15;
      ctx.drawImage(reins,(width-w)/2+Math.sin(elapsed*7)*shake*4,height-h+Math.min(26,h*.19)+bob,w,h);
    }
    if(player.hit>.2){
      ctx.strokeStyle='rgba(173,57,37,'+player.hit*.57+')';ctx.lineWidth=10;
      ctx.strokeRect(0,0,width,height);
    }
  }
  return {draw};
}
