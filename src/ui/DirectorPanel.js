import { State, PALETTES } from '../core/State.js';
import { saveSettingsSoon } from '../core/Settings.js';
import { shows, rhythms, ranges, catalog, profile } from '../director/Profiles.js';
import { styles } from '../generative/styles.js';
import { locks } from '../director/Controls.js';
import { FX_RACK } from '../config/settings.js';
import { byScene } from '../generative/Composition.js';
import { fusionModesHTML } from './FusionPanel.js';

const modes={manual:'Manual',assist:'Asistido',auto:'Autónomo'};
const liveKeys=['intensity','speed','creativity','response','drama'];
const limits=Object.keys(ranges).filter(k=>!liveKeys.includes(k)&&k!=='coherence');
const titles={scene:'Escena',palette:'Paleta',look:'Look completo',speed:'Velocidad',motion:'Movimiento',
  turb:'Turbulencia',psize:'Partículas',sat:'Saturación',bloomBase:'Bloom',abAmount:'Aberración'};
const options=list=>Object.entries(list).map(([id,item])=>
  `<option value="${id}">${item.label??item[0]}</option>`).join('');
const slider=k=>{
  const [label,min,max,step]=ranges[k];
  return `<label class="control-row"><span>${label}<b id="val-${k}"></b></span>
    <input type="range" data-dir="${k}" min="${min}" max="${max}" step="${step}"></label>`;
};
const choices=(key,items)=>items.map(([value,label])=>
  `<label><input type="checkbox" data-list="${key}" value="${value}"> ${label}</label>`).join('');
const id=k=>document.getElementById(k);
export function directorHTML(scenes,interval) {
  return `<section id="director">
    <div class="section-label">Auto Director <span id="dir-phase"></span></div>
    <div class="live-pads">${Object.entries(modes).map(([k,v])=>`<button data-mode="${k}">${v}</button>`).join('')}</div>
    <label class="look-duration">Perfil de show<select id="show-profile">${options(shows)}</select></label>
    <div id="dir-status" class="hint"></div>
    ${fusionModesHTML}
    <div class="track-controls">
      <label title="Conservar la escena mientras evoluciona el tratamiento"><input type="checkbox" id="dir-track"> Un sujeto por tema</label>
      <button data-direct="track" title="Marcar el inicio de otro tema en la mezcla">Nuevo tema</button>
    </div>
    <div class="hint" id="track-status"></div>
    <div class="btn-grid">${liveKeys.map(slider).join('')}</div>
    <div class="live-pads"><button data-direct="next">Variar ahora</button>
      <button data-direct="hold">Mantener</button><button data-direct="reduced">Bajar intensidad</button></div>
    <details class="adv-group"><summary>Dirección artística y controles</summary>
      <div class="mix-pair">
        <label class="control-row">Música<select data-dir="music">${options(rhythms)}</select></label>
        <label class="control-row">Estética<select data-dir="style">${options(styles)}</select></label>
      </div>
      ${slider('coherence')}
      <div class="btn-grid">${[['locked','Fijar universo'],
        ['force','Forzar transición'],['impact','Impacto · I'],['resume','Restaurar autonomía']]
        .map(([key,label])=>`<button data-direct="${key}">${label}</button>`).join('')}</div>
      <div class="hint">El perfil se guarda al editar. Restaurar autonomía libera bloqueos, detiene la playlist y cierra la mezcla manual.</div>
      <details class="adv-group"><summary>Permisos, tiempos y seguridad</summary>
        ${interval}${limits.map(slider).join('')}
        <label><input id="dir-themes" type="checkbox"> Permitir escenas temáticas</label>
        <div class="hint">Escenas autorizadas por universo</div>
        ${[...new Set(catalog.map(row=>row[0]))].map(u=>`<div class="dir-check"><b>${u}</b>${choices('scenes',
          scenes.flatMap((s,i)=>catalog[i][0]===u?[[i,s.name.replace(/ GPU$/,'')]]:[]))}</div>`).join('')}
        <div class="hint">Paletas</div><div class="dir-check">${choices('palettes',Object.keys(PALETTES).map(k=>[k,k]))}</div>
        <div class="hint">FX permitidos</div><div class="dir-check">${choices('effects',FX_RACK.filter(k=>k.key!=='strobe').map(d=>[d.key,d.label]))}</div>
        <div class="hint">Bloqueos hasta liberar · prioridad manual</div>
        <div class="dir-check">${choices('locks',locks.map(k=>[k,titles[k]??k]))}</div>
        <button id="dir-reset">Restaurar este perfil</button>
      </details>
      <details class="adv-group" id="dir-diag"><summary>Diagnóstico del director</summary><div class="hint" id="dir-log"></div></details>
    </details>
  </section>`;
}

export class DirectorPanel {
  constructor(hud) {
    this.hud=hud;
    this.d=hud.director;
    this.root=id('director');
    this.fields=this.root.querySelectorAll('[data-dir]');
    this.lists=this.root.querySelectorAll('[data-list]');
    id('show-profile').onchange=e=>{
      this.d.dispatch('profile',e.target.value);
      this.changed();
    };
    id('dir-themes').onchange=e=>{ this.d.dispatch('configure',{themes:e.target.checked}); this.changed(); };
    id('dir-track').onchange=e=>{ this.d.dispatch('configure',{perTrack:e.target.checked}); this.changed(); };
    id('dir-reset').onclick=()=>{
      const k=State.shows.selected;
      this.d.dispatch('configure',profile(k,null,Object.keys(PALETTES)));
      this.changed();
    };
    for (const el of this.fields) el.oninput=()=>{
      const k=el.dataset.dir;
      this.d.dispatch('configure',{[k]:ranges[k]?+el.value:el.value});
      if (ranges[k]) id('val-'+k).textContent=el.value;
      else this.changed();
      saveSettingsSoon();
    };
    for (const el of this.lists) el.onchange=()=>{
      const k=el.dataset.list;
      if (k==='locks') this.d.dispatch('lock',el.value);
      else {
        const next=[...this.lists].filter(x=>x.dataset.list===k && x.checked).map(x=>k==='scenes'?+x.value:x.value);
        if (next.length || k==='effects') this.d.dispatch('configure',{[k]:next});
        this.changed();
      }
      this.sync();
    };
    this.root.onclick=e=>{
      const {mode,direct}=e.target.dataset;
      if (mode) this.d.dispatch('mode',mode);
      else if (direct) this.d.dispatch(direct);
      else return;
      this.hud.syncMusic();
      this.sync();
    };
  }
  changed() {
    this.sync();
    saveSettingsSoon();
  }
  sync() {
    const d=this.d,p=d.p;
    id('show-profile').value=State.shows.selected;
    id('dir-themes').checked=p.themes;
    id('dir-track').checked=p.perTrack;
    for (const el of this.fields) {
      const k=el.dataset.dir;
      el.value=p[k];
      if (ranges[k]) id('val-'+k).textContent=el.value;
    }
    for (const el of this.lists) {
      const k=el.dataset.list;
      el.checked=k==='locks'?d.controls.until.get(el.value)===Infinity:p[k].includes(k==='scenes'?+el.value:el.value);
    }
    for (const el of this.root.querySelectorAll('[data-mode],[data-direct]')) {
      const {mode,direct}=el.dataset;
      const active=mode?mode===d.mode:d[direct]===true;
      el.classList.toggle('active',active);
      el.setAttribute('aria-pressed',String(active));
      el.disabled=!!direct && !['resume','impact'].includes(direct) &&
        (!State.auto || (['locked','force'].includes(direct) && !State.autoScenes));
    }
    const btn=id('btn-auto');
    btn.textContent=State.auto?`${modes[d.mode]} · Parar`:'Iniciar AUTO · A';
    btn.classList.toggle('active',State.auto);
    id('manual-music').hidden=State.auto;
    id('manual-motion').checked=State.manualMotion;
    id('manual-motion').disabled=State.auto;
    this.last=-Infinity;
    this.tick(performance.now());
  }
  tick(now) {
    if (now-this.last<400) return;
    this.last=now;
    const d=this.d,s=State,i=s.curScene, spec=byScene.get(i);
    const shape=spec && s.visual[spec.id].style!=='original'?d.sequences.get(i)?.from?.shape:null;
    const name=this.hud.engine.scenes[i].name.replace(/ GPU$/,'');
    const owner=this.hud.playlist.playing?'Playlist':s.sceneB>=0&&!s.mixAnimating?'Mezcla manual':
      d.pinned?'Sujeto fijo':d.locked||!s.autoScenes||d.blocked('scene')?'Escena fija':
      d.p.perTrack?'Por tema':'Selección libre';
    id('track-status').hidden=!d.p.perTrack;
    id('track-status').textContent=d.p.perTrack?
      (d.pinned?'Fijado en Componer, incluso al cambiar de tema.':
        d.mode!=='auto'?'Activá Autónomo para cambiar de sujeto entre temas.':
        `Tema ${d.track.number} · ${d.track.reason??'Inicio'} · En mezclas continuas marcá el cambio con Nuevo tema.`):
      '';
    this.root.querySelector('[data-direct="track"]').disabled=!d.p.perTrack || d.mode!=='auto' || s.blackout || s.live.frozen;
    id('dir-phase').textContent=s.blackout?'Blackout':!s.auto?'Manual':d.hold?'Mantener':d.phase;
    id('dir-status').textContent=!s.auto?`${name} · Control manual. Asistido conserva la escena.`:
      `${name}${shape!=null?' · '+spec.shapes[shape]:''} · ${owner}\n`+
      (d.stale?'Salida sin respuesta':d.lost?'Esperando WebGL':d.ambient?'Esperando señal':d.hold?'Composición retenida':
        `${d.blocked('look')?'Look manual':d.targets?.name??'Preparando'} · ${d.effect||'Sin acento'} · revisión en ~${Math.ceil(d.next)} s`);
    if (!id('dir-diag').open) return;
    const report=this.hud.outputSync.performanceReport??this.hud.engine.metrics;
    id('dir-log').textContent=[
      `Tempo: ${Math.round(d.music.confidence*100)} % · energía ${d.music.energy.toFixed(2)} · ${d.music.section}`,
      `Intensidad ${d.intensity.toFixed(2)} · ${report.fps} FPS · ${report.ms} ms · ${d.pressure?'ahorro':'normal'}`,
      `Escena: ${owner} · tema ${d.track.number} · ${d.track.reason??'Inicio'}`,
      `Último criterio: ${d.reason}`,
      `Dirección: ${s.auto?'movimiento, cámara generativa, paleta automática, looks, macros y FX':'inactiva'}`,
      `Decisiones: ${d.memory.writes} · ${spec?'semilla '+s.visual[spec.id].seed:'escena temática o clásica'}`,
      `Prioridad manual: ${d.snapshot().locks.join(', ')||'—'}`,
      `Fatiga actual: ${d.memory.fatigue('scene',i,d.now).toFixed(2)} · ${d.memory.stats.size} recursos`,
      ...d.ranking.map(r=>`${r.i+1} · ${r.score?.toFixed(2)??'fuera'} · ${r.reason}`),
      ...d.memory.history.slice(-9).map(h=>`${h.time}s · ${h.reason}`)
    ].join('\n');
  }
}
