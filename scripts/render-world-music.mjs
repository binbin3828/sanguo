// 山川入夜 · original world map score and instruments. No sample libraries.
// Run with Node and FFmpeg. This is an offline renderer, never loaded by the game.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const rate=44100,tempo=60,beat=60/tempo,seconds=208;
const output=new Float32Array(rate*seconds*2);
const tau=Math.PI*2,sin=Math.sin,exp=Math.exp;
let seed=62031;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const hz=n=>440*2**((n-69)/12);
const soft=x=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,x)));
function voice(start,duration,amplitude,pan,oscillator){
  const offset=Math.round(start*rate);
  const left=amplitude*Math.sqrt((1-pan)/2),right=amplitude*Math.sqrt((1+pan)/2);
  for(let n=0;n<duration*rate&&offset+n<rate*seconds;n++){
    const t=n/rate,i=(offset+n)*2;
    const v=oscillator(t)*soft((duration-t)/.24);
    output[i]+=v*left;output[i+1]+=v*right;
  }
}
// D pentatonic, degrees span three registers. A gently falling string onset,
// a delayed left-hand vibrato and faster decay for the upper partials.
const notes=[38,45,47,50,52,54,57,59,62,64,66,69,71,74,76];
function silk(at,key,vol,pan,harmonic=false){
  const f=hz(notes[key]),ring=harmonic?1.48:1;
  const pick=.13+random()*.115,depth=.00065+random()*.00055;
  let phase=0,body=0;
  const harmonics=Array.from({length:8},(_,i)=>{
    const h=i+1;
    return [h*(1+.000072*h*h),Math.sin(pick*h*Math.PI)/h**1.24,(.8+h**1.53*.125)/ring,random()*.1];
  });
  voice(at*beat,6*ring,vol,pan,t=>{
    const bend=.004*exp(-t*31)+depth*soft(t/.65)*sin(4.1*t*tau);
    phase+=tau*f*(1+bend)/rate;
    body=body*.71+(random()-.5)*.29;
    let y=body*.27*exp(-t*45);
    for(const [h,g,k,p] of harmonics)y+=g*exp(-t*k)*sin(h*phase+p);
    return y*soft(t/(harmonic ? .029 : .011));
  });
}
function breath(at,key,length,vol,from=key){
  const f=hz(notes[key]),start=hz(notes[from])/f-1;
  let p=0,air=0,mist=0;
  voice(at*beat,length*beat,vol,.16,t=>{
    const slow=sin(tau*.71*t);
    p+=tau*f/rate*(1+start*exp(-t*23)-.007*exp(-t*14)+.0018*sin(tau*4.62*t)*soft(t/.7)+.0008*slow);
    air=.61*air+.39*(random()-.5);mist=.86*mist+.14*air;
    const wind=(air-mist)*(.09+.3*exp(-t*8));
    return (sin(p)+.16*sin(2*p+.3)+.065*sin(3*p+.6)+.023*sin(4*p)+wind)*
      soft(t/.22)*soft((length*beat-t)/.53)*(.91+.05*slow+.04*sin(t*9));
  });
}
function bow(at,key,length,volume,pan){
  const f=hz(notes[key]),drift=random()*tau;
  for(const sign of [-1,1]){
    let p=random()*tau;
    voice(at*beat,length*beat,volume*.55,pan+sign*.24,t=>{
      p+=tau*f/rate*(1+sign*.00094+.00058*sin(1.31*t+drift)+.0004*sin(24*t+sign));
      return (sin(p)+.31*sin(2*p)+.095*sin(3*p+.1)+.055*sin(4*p)+.032*sin(5*p+.2))*
        soft(t/2.1)*soft((length*beat-t)/2.7)*(.92+.08*sin(t*1.8+drift));
    });
  }
}
// Twenty-five two-bar phrases. Each entry gives beat offsets within a phrase
// and pitch degrees. The last two bars let the resonances die away.
const phrases=[
  [[.8,3],[3,6],[5.5,8]], [[0,9],[2,8],[3.5,7],[6,6]],
  [[.3,5],[2,6],[5,4]], [[0,3],[2.5,4],[4,6]],
  [[0,8],[1.5,9],[3.5,10],[6,9]], [[0,8],[3,6],[4.5,7]],
  [[1,6],[3,4],[5,5],[6,4]], [[.2,3],[4,1]],
  [[0,6],[3,8],[6,9]], [[.5,10],[3.5,9],[5,8]],
  [[0,7],[2,6],[5.5,4]], [[0,5],[2.5,6],[5,8]],
  [[.5,9],[2,10],[4.5,11],[6,10]], [[.1,9],[2.5,8],[5.5,6]],
  [[0,7],[2,9],[5,8]], [[0,6],[2.5,5],[6,3]],
  [[1,4],[3.5,7],[5.5,6]], [[.2,5],[3,4],[6,3]],
  [[.5,8],[3,6],[5,9]], [[0,10],[2.5,11],[6,9]],
  [[0,8],[2,7],[4.5,6],[6,4]], [[.5,5],[3,6],[5.5,8]],
  [[0,9],[3.5,6],[6,5]], [[.4,4],[3,3],[5.5,1]],
  [[0,3],[2,6],[5,8]]
];
const bass=[0,1,2,0,0,2,1,0,0,2,1,0,2,1,2,0,1,0,0,2,1,0,1,0,0];
for(let i=0;i<phrases.length;i++){
  const at=i*8,root=bass[i],high=i>=8&&i<16;
  bow(at,root,10.5,.092,-.05);
  bow(at+.45,[6,4,5][root],9.3,.043,.2);
  silk(at+.18,root,.31,-.25);
  if(i%4!==3&&i<24)silk(at+4.22,[3,4,5][root],.16,.33);
  for(const [n,[t,k]] of phrases[i].entries()){
    const v=(high ? .27 : .38)*(1-random()*.12)*(n===0?1:.84);
    silk(at+t+random()*.06,k,v,-.18);
  }
  if([2,7,11,16,20,23].includes(i))silk(at+6.85,root===0?11:9,.105,.44,true);
}
for(const [at,key,length,from] of [
  [34,6,3.3],[38,8,2.6],[41,7,3.2,8],[45,6,2.8],
  [64.7,8,3.9],[68.8,9,2.8,8],[72.3,10,4.4],[77,8,2.4,9],
  [82.3,7,3.2],[86,6,2.6],[89.1,4,3.7],[93,6,2.3],
  [97,8,2.5],[100,9,2.1,8],[102.2,10,3.3],[106,9,2.5],[109,8,2.8],
  [114,6,3.5],[118,7,2.7],[121,6,4],[126,3,2.8],
  [145.2,6,3.9],[150,8,2.7],[153,10,3.4,9],[157,9,3.1],
  [161.3,8,3.6],[165.4,6,2.9],[169,5,3.8],[174,6,2.5],
  [178.5,4,4.4],[184,3,5.4]
])breath(at,key,length,.089,from);
// Damped, mutually coupled delays form a diffuse stereo room. No beat echo.
const taps=[1747,2237,2687,2927,3163,3571,3907,4211].map(n=>({buf:new Float32Array(n),i:0,v:0}));
let peak=0;
for(let n=0;n<output.length;n+=2){
  const t=n/(rate*2),l=output[n],r=output[n+1];
  let sum=0,wl=0,wr=0;
  for(let k=0;k<taps.length;k++){
    const d=taps[k];
    d.v+=.36*(d.buf[d.i]-d.v);
    sum+=d.v;
    if(k%2)wl+=d.v;else wr+=d.v;
  }
  for(let k=0;k<taps.length;k++){
    const d=taps[k];
    d.buf[d.i]=(k%2?r:l)*.31+(sum*.25-d.v)*.8;
    d.i=(d.i+1)%d.buf.length;
  }
  const fade=soft(t/.55)*soft((seconds-t)/6);
  output[n]=(l+.4*wl)*fade;output[n+1]=(r+.4*wr)*fade;
  peak=Math.max(peak,Math.abs(output[n]),Math.abs(output[n+1]));
}
for(let n=0;n<output.length;n++)output[n]*=.365/peak;
const target=process.argv[2]||fileURLToPath(new URL('../src/assets/audio/music/bgm_04.mp3',import.meta.url));
const result=spawnSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0',
  '-codec:a','libmp3lame','-b:a','192k','-metadata','title=山川入夜','-metadata','artist=三国霸业 Ⅱ',target],
  {input:Buffer.from(output.buffer),stdio:['pipe','inherit','inherit']});
if(result.status!==0)throw result.error||Error('音乐编码失败');
console.log('山川入夜',seconds,'秒',tempo,'BPM',target);
