import { SECTIONS } from '../audio/MusicStructure.js';
import { bands } from '../audio/Features.js';

export const audioPanel=`<details class="adv-group" id="audio-engine">
  <summary>Audio Engine 2.0 · Diagnóstico</summary>
  <canvas width="320" height="78" style="width:100%;display:block" aria-label="Espectro logarítmico de 20 Hz a 16 kHz"></canvas>
  <div class="hint">20 Hz · 100 Hz · 500 Hz · 2 kHz · 8 kHz · 16 kHz</div>
  <div class="hint" id="audio-readout" style="white-space:pre-line;font-variant-numeric:tabular-nums"></div>
  <div class="hint">Ajustá Sensibilidad en Estilo. Si hay saturación, bajá la ganancia en la fuente. Los porcentajes de confianza son orientativos.</div>
</details>`;

const status={demo:'DEMO',ok:'Activa',weak:'Débil',clipping:'Saturación',silence:'Silencio',
  calibrating:'Calibrando',interrupted:'Interrumpida'};
const pc=x=>`${Math.round(100*x)}%`;

export function updateAudioPanel(a,now) {
  const panel=document.getElementById('audio-engine');
  if(!panel?.open || !a.music?.section || now-(panel.lastDraw??-Infinity)<125) return;
  panel.lastDraw=now;
  const m=a.music,{features:f,rhythm:r,stats,confidence:c}=m;
  const ctx=panel.querySelector('canvas').getContext('2d');
  const {freqData:fd,audioCtx}=a.capture;
  const demo=m.status==='demo';
  ctx.fillStyle='#0b101c';
  ctx.fillRect(0,0,320,78);
  if(fd && !demo && m.status!=='interrupted') {
    const bin=2*fd.length/audioCtx.sampleRate;
    for(let i=0;i<80;i++) {
      let peak=0;
      const start=Math.floor(20*800**(i/80)*bin);
      const end=Math.min(fd.length,Math.ceil(20*800**((i+1)/80)*bin));
      for(let j=start;j<end;j++) peak=Math.max(peak,fd[j]);
      ctx.fillStyle=`hsl(${167+i},80%,62%)`;
      ctx.fillRect(i*4,78,3,-peak*.3);
    }
  } else {
    ctx.fillStyle='#adb9cc';
    ctx.fillText('Sin espectro de entrada',10,40);
  }
  const tempo=c.tempo>=.62?`${m.bpm.toFixed(1)} BPM`:m.detectedBpm?`¿${m.detectedBpm} BPM?`:'Sin tempo fiable';
  const labels=['Sub','Grave','Medio bajo','Medio','Medio alto','Agudo'];
  const text=[
    `${status[m.status]}${demo?'':` · ${a.inputDb} dBFS · calidad ${pc(f.quality)}`}`,
    `${tempo} · ${m.source} · confianza ${pc(c.tempo)}`,
    `Fase ${c.phase>=.62?pc(m.phase):'—'} (${pc(c.phase)}) · próximo ${m.next==null?'—':Math.round((m.next-m.time)*1000)+' ms'}`,
    `Beats observados ${stats.beats} · ataques de banda ancha ${stats.attacks}`,
    `Cambios de arreglo ${stats.boundaries}`,
    `Compás ${m.meter??'—'} (${pc(c.meter)}) · ${demo?'frase DEMO':`frases: ${stats.phrases}`}`,
    ...!demo && stats.lastPhrase?[`Última hace ${Math.floor(m.time-stats.lastPhrase.time)} s · ${pc(stats.lastPhrase.confidence)} · ${stats.lastPhrase.period?`timbre, ${stats.lastPhrase.period} pulsos`:'acentos'}`]:[],
    `${SECTIONS[m.section]} · confianza ${pc(c.section)}`,
    `Energía rápida / media / lenta: ${pc(f.short)} / ${pc(f.medium)} / ${pc(f.long)}`,
    `Tendencia ${f.trend>=0?'+':''}${f.trend.toFixed(2)} · intensidad ${pc(f.intensity)}`,
    `Regularidad ${pc(r.regularity)} · síncopa ${pc(r.syncopation)}`,
    `${f.density.toFixed(1)} ataques/s · estabilidad ${pc(r.stability)}`,
    ...demo?[]:[`Centroide ${Math.round(f.centroid)} Hz · rango ${f.dynamicDb.toFixed(1)} dB`,
      `Flujo ${pc(f.flux)} · densidad espectral ${pc(f.spread)}`,
      'Bandas · nivel visual / potencia relativa',
      ...bands.map((k,i)=>`${labels[i]}: ${pc(a.bands[k])} / ${pc(f.relative[k])}`)],
    `${stats.hz.toFixed(1)} Hz · ${stats.ms.toFixed(2)} ms/tick · máx. ${stats.maxMs.toFixed(2)} ms`,
    `Pausas >100 ms: ${stats.gaps} · cobertura de tempo ${stats.active?pc(stats.locked/stats.active):'—'}`
  ];
  panel.querySelector('#audio-readout').textContent=text.join('\n');
}
