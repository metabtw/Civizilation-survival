import {assetPath} from './visuals.js';

export function createSound(profile) {
  const music=new Audio(assetPath('assets/sefer.mp3'));
  music.loop=true;
  music.preload='auto';
  music.volume=.24;
  let context, bus, noise, muted=false, running=false;

  function start(){
    running=true;
    if(profile.effects && window.AudioContext){
      context=new AudioContext();
      bus=context.createGain();
      bus.gain.value=.52;
      bus.connect(context.destination);
      noise=context.createBuffer(1,Math.ceil(context.sampleRate*.5),context.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      context.resume().catch(()=>{});
    }
    resume();
  }
  function tone(offset,from,to,volume,duration,type='sine'){
    const begin=context.currentTime+offset, stop=begin+duration;
    const oscillator=context.createOscillator(), envelope=context.createGain();
    oscillator.type=type;
    oscillator.frequency.setValueAtTime(from,begin);
    oscillator.frequency.exponentialRampToValueAtTime(to,stop);
    envelope.gain.setValueAtTime(.001,begin);
    envelope.gain.exponentialRampToValueAtTime(volume,begin+.009);
    envelope.gain.exponentialRampToValueAtTime(.001,stop);
    oscillator.connect(envelope).connect(bus);
    oscillator.start(begin);
    oscillator.stop(stop);
  }
  function burst(frequency,volume,duration,type='bandpass',end=frequency*.65){
    const begin=context.currentTime;
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),envelope=context.createGain();
    source.buffer=noise;
    filter.type=type;
    filter.frequency.setValueAtTime(frequency,begin);
    filter.frequency.exponentialRampToValueAtTime(end,begin+duration);
    envelope.gain.setValueAtTime(volume,begin);
    envelope.gain.exponentialRampToValueAtTime(.001,begin+duration);
    source.connect(filter).connect(envelope).connect(bus);
    source.start(begin);
    source.stop(begin+duration);
  }
  function chime(notes,volume){
    notes.forEach((note,index)=>tone(index*.073,note,note*.999,volume,.21,'triangle'));
  }
  function play(event){
    if(!context || muted)return;
    switch(event){
      case 'guard':
        burst(2600,.23,.10,'bandpass',970);tone(.008,420,190,.095,.12,'triangle');break;
      case 'archer':
        burst(1800,.29,.15,'bandpass',720);tone(0,240,135,.08,.13,'triangle');break;
      case 'cavalry':
        tone(0,152,54,.21,.17);tone(.082,109,47,.17,.20);burst(475,.24,.28);break;
      case 'siege':
      case 'drum':
        tone(0,126,42,event==='drum'?.28:.24,.28);burst(697,.24,.25);break;
      case 'shaman':
      case 'bard':
      case 'banner':
        tone(0,190,115,.17,.20,'triangle');tone(.03,440,201,.11,.33);break;
      case 'hurt':
        tone(0,104,55,.27,.20,'triangle');burst(455,.235,.14);break;
      case 'pickup': chime([620,890],.055);break;
      case 'choose': chime([391,523],.13);break;
      case 'level': chime([293,440,587],.17);break;
      case 'capture': chime([392,493,587,784],.18);break;
      case 'travel': chime([293,349,440],.09);break;
      case 'boss':
        tone(0,138,70,.24,.46,'triangle');tone(.15,195,94,.23,.55,'triangle');return;
      case 'bossDown':
        tone(0,135,44,.25,.40);burst(605,.24,.25);chime([293,440,523,587],.19);break;
      case 'victory':chime([293,392,440,523,587],.21);break;
    }
  }
  function intensity(stage,boss,quiet=false){
    const target=(quiet?.10:.25)+stage*.035+(boss?.055:0);
    if(Math.abs(target-music.volume)>.005)music.volume+=(target-music.volume)*.45;
    music.playbackRate=boss?1.06:1+stage*.02;
  }
  function resume(){
    running=true;
    if(profile.music&&!muted)music.play().catch(()=>{});
    if(context?.state==='suspended')context.resume().catch(()=>{});
  }
  function pause(){
    running=false;
    music.pause();
  }
  function toggle(){
    muted=!muted;
    if(muted)music.pause();
    else if(running)resume();
    return muted;
  }
  function close(){
    pause();
    context?.close().catch(()=>{});
  }
  return {start,play,intensity,resume,pause,toggle,close};
}
