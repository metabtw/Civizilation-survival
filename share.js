import {assetPath} from './visuals.js';

export function downloadBlob(blob,name){
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download=name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}

export async function reportCard(result,run){
  const field=document.createElement('canvas');
  field.width=1080;field.height=1920;
  const ctx=field.getContext('2d');
  const sky=new Image();
  sky.src=assetPath('assets/share-horizon.webp');
  await sky.decode().catch(()=>{});
  ctx.fillStyle='#191d14';ctx.fillRect(0,0,1080,1920);
  if(sky.naturalWidth){
    const scale=Math.max(1080/sky.width,710/sky.height);
    ctx.drawImage(sky,(1080-sky.width*scale)/2,0,sky.width*scale,sky.height*scale);
  }
  const shade=ctx.createLinearGradient(0,0,0,840);
  shade.addColorStop(0,'#1217115c');shade.addColorStop(.55,'#191d1442');shade.addColorStop(1,'#191d14');
  ctx.fillStyle=shade;ctx.fillRect(0,0,1080,860);
  ctx.strokeStyle='#a98750';ctx.lineWidth=2;ctx.strokeRect(42,42,996,1836);
  ctx.textAlign='left';
  const write=(text,x,y,size=34,color='#eee3c6',weight='600',family='system-ui')=>{
    ctx.fillStyle=color;ctx.font=weight+' '+size+'px '+family;ctx.fillText(text,x,y,920);
  };
  const section=(title,y)=>{
    write(title,94,y,28,'#d8ae68','700');
    ctx.fillStyle='#695b3d';ctx.fillRect(94,y+20,892,2);
  };
  write('ÖTÜKEN',94,170,83,'#ffdfa2','700','Georgia');
  write('B O Z K I R I N   Y Ü K S E L İ Ş İ',96,226,25,'#f3ce91','700');
  write(run.civilization,94,425,60,'#fff0cd','700','Georgia');
  write(run.leader+'  ·  '+run.map,96,491,34);
  write(result.victory?'Sefer tamamlandı':'Sefer sona erdi',96,562,34,'#f1bf73');
  const stats=[['SÜRE',result.time],['DÜŞMAN',result.kills.toLocaleString('tr-TR')],['AKÇE',result.gold.toLocaleString('tr-TR')]];
  stats.forEach(([name,value],i)=>{
    const x=94+i*302;
    ctx.fillStyle='#27291d';ctx.fillRect(x,689,286,173);
    write(name,x+24,745,25,'#c8ae7e','700');
    write(value,x+24,816,54,'#ffdfa5','700','Georgia');
  });
  section('KURULTAY KARARLARI',975);
  const decisions=result.councilChoices;
  if(!decisions.length)write('Bu seferde karar verilmedi.',94,1067);
  decisions.forEach((decision,i)=>write('◆  '+decision,94,1067+i*67,38));
  section('ORDU SİNERJİLERİ',1325);
  const bonuses=result.activeSynergies;
  if(!bonuses.length)write('Bu seferde sinerji açılmadı.',94,1417);
  bonuses.forEach((bonus,i)=>write('◆  '+bonus,94,1417+i*58,34));
  write(run.mode==='daily'?'Günlük Sefer · '+run.day:run.mode==='weekly'?'Haftalık Meydan Okuma · '+run.day:'Tuğ '+run.tier,94,1720,29,'#d7b780');
  ctx.fillStyle='#695b3d';ctx.fillRect(94,1754,892,2);
  write('metabtw.github.io/Civizilation-survival',94,1822,28,'#c8ae7e','600','Georgia');
  return new Promise((resolve,reject)=>field.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG oluşturulamadı.')),'image/png'));
}

export async function shareReport(png){
  const blob=await png;
  const filename='otuken-sefer.png';
  const files=typeof File==='function'?[new File([blob],filename,{type:'image/png'})]:[];
  if(files.length&&navigator.canShare?.({files})){
    try{await navigator.share({files,title:'Ötüken · Sefer Raporu'});return;}
    catch(error){if(error.name==='AbortError')return;}
  }
  downloadBlob(blob,filename);
}
