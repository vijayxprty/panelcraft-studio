const formats = ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'];

export function animaticFormat() {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function'
    ? formats.find(format=>MediaRecorder.isTypeSupported(format)) : undefined;
}

export async function recordAnimatic(frames, signal, onProgress) {
  signal.throwIfAborted();
  const mimeType=animaticFormat();
  if (!mimeType) throw new Error('This browser does not support exporting an animatic.');
  const screen=document.createElement('canvas');
  screen.width=frames[0].canvas.width;
  screen.height=frames[0].canvas.height;
  const ctx=screen.getContext('2d',{alpha:false});
  const stream=screen.captureStream(24);
  const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4_000_000});
  const chunks=[];
  let timer;
  const stop=()=>{if(recorder.state==='recording') recorder.stop();};
  const end=frames.reduce((length,frame)=>{
    frame.end=length+frame.duration*1000;
    return frame.end;
  },0);
  const result=new Promise((resolve,reject)=>{
    recorder.ondataavailable=(event)=>{if(event.data.size) chunks.push(event.data);};
    recorder.onerror=(event)=>reject(event.error || new Error('The video recorder stopped unexpectedly.'));
    recorder.onstop=()=>{
      if (signal.aborted) reject(new DOMException('Export canceled.','AbortError'));
      else if (!chunks.length) reject(new Error('The browser did not create a recording.'));
      else resolve({blob:new Blob(chunks,{type:mimeType.split(';')[0]}),extension:mimeType.includes('mp4')?'mp4':'webm'});
    };
  });
  signal.addEventListener('abort',stop,{once:true});
  try {
    recorder.start(1000);
    let index=0, lastSecond=-1;
    const start=performance.now();
    function tick() {
      if (recorder.state!=='recording') return;
      const elapsed=performance.now()-start;
      while (index<frames.length-1 && elapsed>=frames[index].end) index++;
      ctx.drawImage(frames[index].canvas,0,0);
      if (Math.floor(elapsed/1000)!==lastSecond) {
        lastSecond=Math.floor(elapsed/1000);
        onProgress(Math.min(100,Math.floor(100*elapsed/end)));
      }
      if (elapsed>=end) stop();
      else timer=setTimeout(tick,1000/24);
    }
    tick();
    return await result;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort',stop);
    stream.getTracks().forEach(track=>track.stop());
  }
}
