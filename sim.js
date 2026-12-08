export function pool(size, factory, grow=false) {
  const objects=Array.from({length:size},(_,index)=>({...factory(),index,active:false}));
  const free=objects.slice().reverse();
  return {
    objects,
    take(){
      const item=free.pop();
      if(item){item.active=true;return item;}
      if(!grow)return;
      const overflow={...factory(),index:objects.length,active:true};
      objects.push(overflow);
      return overflow;
    },
    release(item){
      if(!item.active) return;
      item.active=false;
      free.push(item);
    },
  };
}
export function buildGrid(enemies,edge,cellSize=100) {
  const gridSize=Math.ceil(2*edge/cellSize)+2;
  const heads=new Int32Array(gridSize*gridSize);
  const cell = value=>Math.max(0,Math.min(gridSize-1,Math.floor((value+edge)/cellSize)));
  return {
    rebuild(){
      heads.fill(-1);
      for(const enemy of enemies){
        if(!enemy.active) continue;
        const index=cell(enemy.y)*gridSize+cell(enemy.x);
        enemy.next=heads[index];
        heads[index]=enemy.index;
      }
    },
    separate(enemy){
      enemy.pushX=0;
      enemy.pushY=0;
      const {x,y,r}=enemy;
      const right=cell(x+25),bottom=cell(y+25),left=cell(x-25);
      let inspected=0,samples=0;
      for(let row=cell(y-25);row<=bottom;row++){
        for(let col=left;col<=right;col++){
          for(let index=heads[row*gridSize+col];index>=0;){
            const other=enemies[index];
            index=other.next;
            if(!other.active||other===enemy)continue;
            if(inspected++>=36||samples>=12)return;
            const dx=x-other.x,dy=y-other.y,d=dx*dx+dy*dy;
            const reach=r+other.r+3;
            if(d>0&&d<reach*reach){
              enemy.pushX+=dx*.045;enemy.pushY+=dy*.045;samples++;
            }
          }
        }
      }
    },
    query(x,y,r,visit){
      const right=cell(x+r),bottom=cell(y+r),left=cell(x-r);
      for(let row=cell(y-r);row<=bottom;row++){
        for(let column=left;column<=right;column++){
          let index=heads[row*gridSize+column];
          while(index>=0){
            const enemy=enemies[index];
            if(enemy.active && visit(enemy)===false) return;
            index=enemy.next;
          }
        }
      }
    },
  };
}
