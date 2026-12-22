// El video captura únicamente el canvas. El archivo de audio, si hay uno,
// se mezcla localmente con la misma ganancia de monitorización.
export function record(canvas,sound,done) {
  const stream=canvas.captureStream(30);
  const gain=sound.gain;
  const bus=gain&&sound.ctx.createMediaStreamDestination();
  if(bus) {
    gain.connect(bus);
    stream.addTrack(bus.stream.getAudioTracks()[0]);
  }
  const mimeType=MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')?'video/webm;codecs=vp9,opus':'video/webm';
  const videoBitsPerSecond=canvas.width*canvas.height<700000?2000000:6500000;
  const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond});
  const chunks=[];
  recorder.ondataavailable=e=>chunks.push(e.data);
  const stop=()=>{if(recorder.state!=='inactive') recorder.stop();};
  const timeout=setTimeout(stop,15000);
  recorder.onstop=()=>{
    clearTimeout(timeout);
    if(bus&&sound.gain===gain) gain.disconnect(bus);
    stream.getTracks().forEach(t=>t.stop());
    done(new Blob(chunks,{type:'video/webm'}));
  };
  recorder.start();
  return stop;
}
