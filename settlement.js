export const cityPlots = [[72,49],[79,67],[60,57],[87,46],[66,76]];
export function paintSettlement(canvas,levels,civilization) {
  const {width,height}=canvas.getBoundingClientRect();
  const scale=Math.min(2,devicePixelRatio||1);
  canvas.width=width*scale;
  canvas.height=height*scale;
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);
  const coordinates=([x,y])=>[width*x/100,height*y/100];
  function shape(points,color,outline){
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fillStyle=color;ctx.fill();
    if(outline){ctx.strokeStyle=outline;ctx.stroke();}
  }
  function oval(x,y,rx,ry,color){
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.fillStyle=color;ctx.fill();
  }
  const ground=ctx.createLinearGradient(0,0,width,height);
  ground.addColorStop(0,'#161c13');
  ground.addColorStop(.62,'#343d27');
  ground.addColorStop(1,'#202b21');
  ctx.fillStyle=ground;
  ctx.fillRect(0,0,width,height);
  for(let i=0;i<56;i++){
    const x=((Math.sin(i*19.72)+1)/2)*width,y=((Math.cos(i*69.31)+1)/2)*height;
    const r=6+i%17;
    oval(x,y,r,r*.43,i%3?'#a7aa6620':'#111a1460');
    if(i%4===0){
      shape([[x-r*.4,y],[x,y-r*.85],[x+r*.43,y]],'#27392a','#465341');
      shape([[x-r*.32,y-4],[x,y-r*1.15],[x+r*.32,y-4]],'#344936');
    }
  }
  const [centerX,centerY]=coordinates(cityPlots[0]);
  for(let i=1;i<levels.length;i++){
    if(!levels[i])continue;
    const [x,y]=coordinates(cityPlots[i]);
    ctx.beginPath();ctx.moveTo(centerX,centerY+10);ctx.quadraticCurveTo((centerX+x)/2,y+17,x,y+10);
    ctx.lineWidth=6;ctx.strokeStyle='#94835450';ctx.stroke();
    ctx.lineWidth=2;ctx.strokeStyle='#d1ba7e4a';ctx.stroke();
  }
  const order=cityPlots.map((_,i)=>i).sort((a,b)=>cityPlots[a][1]-cityPlots[b][1]);
  for(const i of order){
    const level=levels[i];
    if(!level)continue;
    const [x,y]=coordinates(cityPlots[i]);
    const r=(13+level*2)*(width<480?.8:1);
    const gold=level>2?'#d5a95a':'#a98a59';
    const tint=['#56858a','#9b4e40','#675d87','#536b49'][civilization];
    oval(x+4,y+9,r*1.35,r*.42,'#0c120c9c');
    if(i===0 && civilization===0){
      oval(x,y+3,r*.94,r*.51,'#e0c899');
      shape([[x-r*.94,y-7],[x-r*.94,y+3],[x+r*.94,y+3],[x+r*.94,y-7]],'#bfa375');
      shape([[x-r*1.04,y-6],[x,y-r*1.06],[x+r*1.04,y-6],[x,y+2]],level>3?'#dac480':'#e8d2a2');
      shape([[x-r*.95,y-7],[x,y],[x+r*.92,y-7],[x+r*.92,y-3],[x,y+4],[x-r*.95,y-3]],tint);
    } else if(i===2){
      for(let j=-1;j<=Math.min(2,level-1);j++){
        const sx=x+j*r*.45,sy=y+Math.abs(j)*3;
        shape([[sx-4,sy],[sx-4,sy-r],[sx+1,sy-r-3],[sx+5,sy-r],[sx+5,sy]],'#a9a78d','#6d6e59');
        ctx.fillStyle=gold;ctx.fillRect(sx,sy-r+5,2,r*.44);
      }
    } else {
      const wall=i===4;
      const side=wall&&level>2?'#767761':'#584c36';
      const face=wall&&level>2?'#9e9c7c':'#857151';
      shape([[x-r,y-5],[x,y],[x,y-r],[x-r,y-r-5]],side);
      shape([[x+r,y-5],[x,y],[x,y-r],[x+r,y-r-5]],face);
      shape([[x-r*1.15,y-r-4],[x,y-r*.65],[x+r*1.15,y-r-4],[x,y-r*1.55]],wall?gold:tint,'#262a1e');
      if(i===1)oval(x+6,y-6,4,2.5,'#efa05b');
      if(i===3)shape([[x-r,y+2],[x-r*.57,y-11],[x+r*.5,y-8],[x+r*.72,y+4]],gold);
      if(wall)for(let j=-1;j<=1;j++)shape([[x+j*r*.7-3,y-r-4],[x+j*r*.7+3,y-r-4],[x+j*r*.7+3,y-r-12],[x+j*r*.7-3,y-r-12]],face);
    }
    if(level>=4)oval(x-r*.98,y+4,3,2,'#fcc982');
  }
}
