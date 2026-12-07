export const assetPath = path => path;
const unitSprites={guard:1,archer:2,shaman:3,cavalry:4,banner:5,siege:6,bard:7};
const terrainImages=['forest','valley','pass'];
export const regions=[
  [['Çamlık Ova',90,-48],['Yazıtlı Kurgan',285,-144],['Kurt Patikası',-226,210]],
  [['Orhun Çayırı',-138,0],['Taş Geçit',-316,-112],['Nehir Kıyısı',-217,-293]],
  [['Kervan Yolu',58,-72],['Yıkık Hisar',78,-356],['Tuzlu Yamaç',-232,200]]
];
const imageCache=new Map();
function loadImage(name){
  if(imageCache.has(name))return imageCache.get(name);
  const image=new Image();
  image.src=assetPath('assets/'+name);
  imageCache.set(name,image);
  return image;
}
export function portraitIndex(civIndex,leaderIndex){
  return civIndex?civIndex+3:leaderIndex;
}
export function portraitUrl(index){
  return assetPath('assets/leader-'+index+'.webp');
}
export function mapIndex(civIndex,localIndex){
  return (civIndex? [0,1,0,2][civIndex]:localIndex)||0;
}
export function terrainUrl(index){
  return assetPath('assets/terrain-'+terrainImages[index]+'.webp');
}
function spriteVariant(image,flip,lit){
  const tile=document.createElement('canvas');
  tile.width=image.naturalWidth;
  tile.height=image.naturalHeight;
  const layer=tile.getContext('2d');
  if(flip){
    const cell=128;
    for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      layer.setTransform(-1,0,0,1,(col+1)*cell,row*cell);
      layer.drawImage(image,col*cell,row*cell,cell,cell,0,0,cell,cell);
    }
    layer.resetTransform();
  } else layer.drawImage(image,0,0);
  if(lit){
    layer.globalCompositeOperation='source-atop';
    layer.fillStyle='#ffe8ad6b';
    layer.fillRect(0,0,tile.width,tile.height);
  }
  return tile;
}
export function battleArt(civIndex,leaderIndex,localMap){
  const index=mapIndex(civIndex,localMap);
  const ground=loadImage('terrain-'+terrainImages[index]+'.webp');
  const troops=loadImage('troops.webp');
  const story=loadImage('battle-figures.webp');
  const variants=new Map([[troops,[]],[story,[]]]);
  function sprite(ctx,atlas,slot,x,y,size,flip=false,lit=false){
    if(!atlas.naturalWidth)return false;
    let source=atlas;
    if(flip||lit){
      const cache=variants.get(atlas),index=Number(flip)+2*Number(lit);
      cache[index]??=spriteVariant(atlas,flip,lit);
      source=cache[index];
    }
    const cell=128;
    const sx=(slot%4)*cell,sy=Math.floor(slot/4)*cell;
    ctx.drawImage(source,sx,sy,cell,cell,x-size*.5,y-size*.79,size,size);
    return true;
  }
  function terrain(ctx,left,top,width,height){
    if(!ground.naturalWidth)return false;
    const side=960,offset=-side/2;
    const lastColumn=Math.floor((left+width-offset)/side),lastRow=Math.floor((top+height-offset)/side);
    for(let row=Math.floor((top-offset)/side);row<=lastRow;row++){
      for(let col=Math.floor((left-offset)/side);col<=lastColumn;col++){
        const x=col*side+offset,y=row*side+offset;
        const flipX=col%2!==0,flipY=row%2!==0;
        ctx.save();
        ctx.translate(x+(flipX?side:0),y+(flipY?side:0));
        ctx.scale(flipX?-1:1,flipY?-1:1);
        ctx.drawImage(ground,0,0,side,side);
        ctx.restore();
      }
    }
    return true;
  }
  const portrait=portraitIndex(civIndex,leaderIndex);
  return {
    terrain,mapIndex:index,places:regions[index],
    leader:(ctx,x,y,size,flip,lit)=>portrait===0?sprite(ctx,troops,0,x,y,size,flip,lit):sprite(ctx,story,portrait-1,x,y,size,flip,lit),
    troop:(ctx,kind,x,y,size,flip,lit)=>sprite(ctx,troops,unitSprites[kind],x,y,size,flip,lit),
    enemy:(ctx,enemy,x,y,size,flip)=>enemy.boss===0?sprite(ctx,story,6,x,y,size,flip,enemy.hit>0):
      enemy.boss>=2?sprite(ctx,story,enemy.boss===2?7:8,x,y,size,flip,enemy.hit>0):
      sprite(ctx,troops,8+Math.min(enemy.kind,3),x,y,size,flip,enemy.hit>0),
    tower:(ctx,iron,x,y,size)=>sprite(ctx,story,iron?10:9,x,y,size),
    chest:(ctx,x,y,size,lit)=>sprite(ctx,story,11,x,y,size,false,lit),
  };
}
