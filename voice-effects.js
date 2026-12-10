export const voicePresets = [
  ['original','Original voice'], ['child','Childlike'], ['bright','Bright / feminine'],
  ['bass','Deep bass'], ['warm','Warm'], ['custom','Custom']
];

const settings = {
  original:{pitch:0,bass:0,brightness:0,gain:0},
  child:{pitch:6,bass:-4,brightness:4,gain:0},
  bright:{pitch:3.5,bass:-2,brightness:3,gain:0},
  bass:{pitch:-5,bass:6,brightness:-2,gain:0},
  warm:{pitch:-1.5,bass:3,brightness:-1.5,gain:0},
  custom:{pitch:0,bass:0,brightness:0,gain:0},
};

const ranges={pitch:[-12,12],bass:[-15,15],brightness:[-15,15],gain:[-18,12]};
let worker;
let messageId=0;
const pending=new Map();

export function voicePreset(id) {
  const preset=Object.hasOwn(settings,id)?id:'original';
  return {preset,...settings[preset]};
}

export function normalizeVoiceEffects(input) {
  const effects=voicePreset(input?.preset);
  for (const [name,[minimum,maximum]] of Object.entries(ranges)) {
    const value=input?.[name];
    if (typeof value==='number' && Number.isFinite(value)) effects[name]=Math.min(maximum,Math.max(minimum,value));
  }
  return effects;
}

function filterShelf(data,sampleRate,gain,frequency,low) {
  if (!gain) return;
  const a=10**(gain/40);
  const w=2*Math.PI*Math.min(frequency,sampleRate*.36)/sampleRate;
  const c=Math.cos(w);
  const two=Math.SQRT2*Math.sqrt(a)*Math.sin(w);
  const plus=a+1;
  const minus=a-1;
  const b=low?
    [a*(plus-minus*c+two),2*a*(minus-plus*c),a*(plus-minus*c-two)]:
    [a*(plus+minus*c+two),-2*a*(minus+plus*c),a*(plus+minus*c-two)];
  const d=low?
    [plus+minus*c+two,-2*(minus+plus*c),plus+minus*c-two]:
    [plus-minus*c+two,2*(minus-plus*c),plus-minus*c-two];
  let z1=0,z2=0;
  const [b0,b1,b2]=b.map(value=>value/d[0]);
  const a1=d[1]/d[0],a2=d[2]/d[0];
  for (let index=0;index<data.length;index++) {
    const value=data[index];
    const output=value*b0+z1;
    z1=value*b1-output*a1+z2;
    z2=value*b2-output*a2;
    data[index]=output;
  }
}

function makeResampled(input,factor,frames) {
  const length=Math.max(1,Math.floor(frames/factor));
  const step=factor>1.04?Math.max(.9,(Math.PI*.92)/factor):0;
  const taps=step?9:1;
  const output=new Float32Array(length);
  for (let index=0;index<length;index++) {
    const at=index*factor;
    const first=Math.floor(at);
    if (!step) {
      const a=input[first] ?? 0;
      output[index]=a+(at-first)*((input[first+1] ?? a)-a);
      continue;
    }
    let sum=0, weight=0;
    for (let offset=-4;offset<=4;offset++) {
      const distance=at-first-offset;
      const angle=distance*step;
      const kernel=(Math.abs(angle)<.001?1:Math.sin(angle)/angle)*(.5+.5*Math.cos(Math.PI*distance/(taps/2)));
      const position=Math.max(0,Math.min(input.length-1,first+offset));
      sum+=input[position]*kernel;weight+=kernel;
    }
    output[index]=sum/(weight||1);
  }
  return output;
}

function fitDuration(resampled,length,sampleRate) {
  const input=resampled[0];
  const output=resampled.map(()=>new Float32Array(length));
  const frame=Math.min(Math.round(sampleRate*.041),length,input.length);
  if (frame<12) {
    for (const [channel,source] of resampled.entries()) output[channel].set(source.subarray(0,length));
    return output;
  }
  const stride=Math.floor(frame/2);
  const overlap=frame-stride;
  const radius=Math.round(sampleRate*.011);
  const candidateStep=Math.max(2,Math.round(sampleRate/5250));
  const probeStep=Math.max(4,Math.round(sampleRate/6500));
  const limit=Math.max(0,input.length-frame);
  const progressScale=limit/Math.max(1,length-frame);
  const transition=Float32Array.from({length:overlap},(_,index)=>.5-.5*Math.cos(Math.PI*index/Math.max(1,overlap-1)));

  for (const [channel,source] of resampled.entries()) output[channel].set(source.subarray(0,frame));
  for (let start=stride;start+overlap<length;start+=stride) {
    const expected=Math.max(0,Math.min(limit,Math.round(start*progressScale)));
    const from=Math.max(0,expected-radius),to=Math.min(limit,expected+radius);
    let compareEnergy=0;
    for (let offset=0;offset<overlap;offset+=probeStep) {
      const value=output[0][start+offset];
      compareEnergy+=value*value;
    }
    const similarity=(candidate)=>{
      let dot=0, sourceEnergy=0;
      for (let offset=0;offset<overlap;offset+=probeStep) {
        const source=input[candidate+offset];
        dot+=output[0][start+offset]*source;
        sourceEnergy+=source*source;
      }
      return dot/Math.sqrt(compareEnergy*sourceEnergy+1e-10)-Math.abs(expected-candidate)/Math.max(1,radius)*.022;
    };
    let best=expected;
    if (to>from && compareEnergy>1e-5) {
      let score=similarity(expected);
      for (let candidate=from;candidate<=to;candidate+=candidateStep) {
        const next=similarity(candidate);
        if (next>score) {best=candidate;score=next;}
      }
      const coarse=best;
      for (let candidate=Math.max(from,coarse-candidateStep+1);candidate<=Math.min(to,coarse+candidateStep-1);candidate++) {
        const next=similarity(candidate);
        if (next>score) {best=candidate;score=next;}
      }
    }
    const stop=Math.min(frame,length-start);
    for (const [channel,source] of resampled.entries()) {
      const destination=output[channel];
      for (let index=0;index<overlap;index++) {
        const own=transition[index];
        destination[start+index]=destination[start+index]*(1-own)+source[best+index]*own;
      }
      destination.set(source.subarray(best+overlap,best+stop),start+overlap);
    }
  }
  return output;
}

export function processVoiceSamples(channels,sampleRate,input) {
  const effects=normalizeVoiceEffects(input);
  const length=channels[0]?.length || 0;
  if (!channels.length || !length || !sampleRate) return channels;
  const factor=2**(effects.pitch/12);
  const changed=Math.abs(effects.pitch)>.015;
  const output=changed ? fitDuration(channels.map(data=>makeResampled(data,factor,length)),length,sampleRate) : channels;
  const gain=10**(effects.gain/20);
  for (const data of output) {
    filterShelf(data,sampleRate,effects.bass,250,true);
    filterShelf(data,sampleRate,effects.brightness,2850,false);
    for (let index=0;index<data.length;index++) {
      const value=data[index]*gain,absolute=Math.abs(value);
      data[index]=absolute<=.94?value:Math.sign(value)*(.94+.06*Math.tanh((absolute-.94)/.06));
    }
  }
  return output;
}

function voiceWorker() {
  if (worker) return worker;
  worker=new Worker(new URL(import.meta.url),{type:'module',name:'Panelcraft voice effects'});
  worker.addEventListener('message',({data})=>{
    const registration=pending.get(data.id);
    if (!registration) return;
    pending.delete(data.id);
    if (data.error) registration.reject(new Error(data.error));
    else registration.resolve(data.channels);
  });
  worker.addEventListener('error',()=>{
    for (const registration of pending.values()) registration.reject(new Error('The browser could not open voice effects.'));
    pending.clear();worker?.terminate();worker=null;
  });
  return worker;
}

export async function processVoice(buffer,input,audioContext) {
  const effects=normalizeVoiceEffects(input);
  if (!Object.keys(ranges).some(name=>effects[name])) return buffer;
  if (buffer.length*buffer.numberOfChannels>60_000_000) throw new Error('This voice take is too long to process at its current quality. Use a shorter take.');
  const copy=()=>Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i).slice());
  let processed;
  if (typeof Worker==='function') {
    try {
      const channels=copy();
      const id=++messageId;
      const activeWorker=voiceWorker();
      processed=await new Promise((resolve,reject)=>{
        pending.set(id,{resolve,reject});
        try {activeWorker.postMessage({id,channels,sampleRate:buffer.sampleRate,effects},channels.map(channel=>channel.buffer));}
        catch(error) {pending.delete(id);reject(error);}
      });
    } catch {
      processed=processVoiceSamples(copy(),buffer.sampleRate,effects);
    }
  } else processed=processVoiceSamples(copy(),buffer.sampleRate,effects);
  const result=audioContext.createBuffer(buffer.numberOfChannels,buffer.length,buffer.sampleRate);
  processed.forEach((channel,index)=>result.copyToChannel(channel,index));
  return result;
}

if (typeof WorkerGlobalScope!=='undefined' && globalThis instanceof WorkerGlobalScope) {
  globalThis.addEventListener('message',({data})=>{
    const {id,channels,sampleRate,effects}=data;
    try {
      const processed=processVoiceSamples(channels,sampleRate,effects);
      globalThis.postMessage({id,channels:processed},processed.map(channel=>channel.buffer));
    } catch(error) {globalThis.postMessage({id,error:error.message || 'Voice processing failed.'});}
  });
}
