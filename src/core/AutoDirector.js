import { State, PALETTES } from './State.js';
import { factoryLooks } from './Looks.js';
import { randomStream, byScene, Sequence } from '../generative/Composition.js';
import { MusicReading, TrackReading } from '../director/Music.js';
import { VisualMemory, identity, composition, rank, paletteFor, prepare } from '../director/Selection.js';
import { Controls, locks } from '../director/Controls.js';
import { PerformanceGuard } from '../director/Performance.js';
import { advanceTimeline } from '../director/Timeline.js';
import { catalog, shows, profile } from '../director/Profiles.js';
import { isTheme,workAt } from '../visual/Works.js';

export class AutoDirector {
  memory=new VisualMemory();
  music=new MusicReading();
  track=new TrackReading();
  guard=new PerformanceGuard();
  controls=new Controls();
  failed=new Set();
  sequences=new Map();
  recipes=new Map();
  timer=0; now=0; age=0; universeSince=0; lastTheme=-360;
  intensity=.2; phase='Introducción'; rate=1; pressure=false;
  hold=false; locked=false; reduced=false; forced=false; ranking=[];
  reason='Control manual'; effect=''; next=0; barRate=1;
  lastDrop=-30; elapsed=0;

  constructor(analyzer,onSceneChange,onSyncUI,variantsFor=null,services={}) {
    Object.assign(this,{analyzer,onSceneChange,onSyncUI,variantsFor,services});
    this.state=services.state??State;
    this.rand=randomStream(services.seed??Date.now());
  }
  get p() {
    const lib=this.state.shows;
    return lib.profiles[lib.selected];
  }
  get mode() {
    return !this.state.auto?'manual':this.state.autoScenes?'auto':'assist';
  }
  get pinned() {
    return !!(this.state.fusion?.enabled && this.state.fusion.locks.subject);
  }
  newTrack(reason) {
    if(this.p.perTrack) this.age=this.timer=0;
    this.motif=null;
    this.memory.decision(this.now,{track:this.track.number,reason,scene:this.state.curScene});
    this.note(`${reason} · ${this.track.number}`);
    return this.p.perTrack && this.state.autoScenes && !this.hold && !this.locked &&
      !this.pinned && !this.blocked('scene') && !this.blocked('look') && !this.state.mixAnimating &&
      this.state.sceneB<0 && !this.services.scheduler?.pending && !this.services.playlist?.playing;
  }
  blocked(key) { return (this.controls.until.get(key)??0)>this.now; }
  touch(key,seconds=18) {
    if (key==='fx.strobe' && !this.state.auto) this.state.strobeLimit=null;
    if (key==='look' || key==='scene' || this.state.directorCue?.clock===key+'Time') this.state.directorCue=null;
    if (key==='look') this.recipes.clear();
    else this.recipes.delete(key);
    if (this.state.auto && locks.includes(key) && this.controls.until.get(key)!==Infinity)
      this.controls.until.set(key,this.now+seconds);
  }
  note(reason) {
    this.reason=reason;
    this.memory.log(this.now,reason);
  }
  // Única superficie de acciones para el panel y futuros transportes.
  dispatch(action,value) {
    const s=this.state;
    if (action==='profile' && typeof value==='string' && Object.hasOwn(shows,value)) {
      s.shows.selected=value;
      this.targets=null;
      return true;
    }
    if (action==='configure' && value && typeof value==='object') {
      const id=s.shows.selected;
      s.shows.profiles[id]=profile(id,{...this.p,...value},Object.keys(PALETTES));
      if ('music' in value || 'style' in value || 'scenes' in value || 'palettes' in value ||
          'effects' in value || 'themes' in value) this.targets=null;
      return true;
    }
    if (action==='blackout') {
      this.services.blackout?.(!!value);
      s.blackout=!!value;
      return true;
    }
    if (action==='mode' && ['manual','assist','auto'].includes(value)) {
      if(!s.auto) {
        this.track=new TrackReading();
        this.motif=null;
      }
      const previous=s.safety;
      s.auto=value!=='manual';
      s.autoScenes=value==='auto';
      s.safety=s.auto?this.p:null;
      this.hold=this.locked=this.reduced=this.forced=false;
      this.targets=null;
      s.directorCue=null;
      this.timer=this.age=0;
      this.phase=s.auto?'Introducción':'Manual';
      this.controls.gains.clear();
      this.recipes.clear();
      s.directed=null;
      s.autoPalette=null;
      s.musicMacros=null;
      s.directorRate=1;
      this.effect='';
      if (!s.auto) {
        // Al detener AUTO nunca rearmar un estrobo que el perfil ocultaba.
        if (previous) s.strobeLimit=previous.strobe;
        this.setPressure(false);
        for (const key of this.memory.active.keys()) this.memory.record({[key]:null},this.now);
        this.scene=undefined;
        this.services.engine?.applyScenePalette(s.curScene);
      }
      this.note(s.auto?'Inicio de dirección':'Control manual');
      return true;
    }
    if (action==='lock' && locks.includes(value)) {
      this.recipes.delete(value);
      const map=this.controls.until;
      if (map.get(value)===Infinity) map.delete(value);
      else map.set(value,Infinity);
      return true;
    }
    if (s.blackout) return false;
    if (action==='impact') { this.services.impact?.(); return true; }
    if (action==='resume') {
      this.controls.until.clear();
      s.paletteMode='auto';
      this.services.resume?.();
      const result=this.dispatch('mode','auto');
      this.onSyncUI?.();
      return result;
    }
    if (!s.auto) return false;
    if(action==='track'){
      if(s.live.frozen || !s.autoScenes || !this.p.perTrack) return false;
      if(this.newTrack(this.track.mark('Tema marcado'))) this.pickTargets(catalog.length);
      return true;
    }
    if (action==='force' && (!s.autoScenes || this.pinned || this.locked || this.blocked('scene') ||
      this.services.playlist?.playing || s.sceneB>=0)) {
      this.note('Transición retenida por el control de escena');
      return false;
    }
    if (['hold','locked','reduced'].includes(action)) this[action]=!this[action];
    else if (action==='next' || action==='force') {
      if (s.live.frozen || s.mixAnimating || this.services.scheduler?.pending) return false;
      this.hold=false;
      if (action==='next') {
        if(s.fusion?.enabled && s.fusion.evolve && !this.blocked('look')) this.fusionVariation=s.fusion;
        if(workAt(s.curScene)) s.visualCue=s.curScene;
        const spec=byScene.get(s.curScene);
        if (spec && s.visual[spec.id].style!=='original' && !this.blocked(spec.id)) {
          const seconds=s.visual[spec.id].seconds, start=s[spec.clock];
          s.directorCue={clock:spec.clock,start,span:seconds-start%seconds,elapsed:0,
            duration:Math.max(1,240/(s.bpm||120))};
        }
      }
      this.forced=action==='force';
      try { this.pickTargets(catalog.length,!!this.services.playlist?.playing,action==='next'); }
      catch (error) { this.recover(error); }
      finally { this.forced=false; }
    } else return false;
    return true;
  }
  snapshot() {
    const {mode,phase,reason,next,intensity,pressure,hold,locked,reduced,music,memory,state:s}=this;
    return {mode,phase,reason,next,intensity,pressure,hold,locked,reduced,scene:s.curScene,
      section:music.section,confidence:music.confidence,blackout:s.blackout,
      profile:s.shows.selected,look:this.targets?.name,effect:this.effect,
      track:this.track.number,trackReason:this.track.reason,pinned:this.pinned,
      nextScene:this.nextScene,decisions:memory.writes,locks:locks.filter(k=>this.blocked(k)),
      history:memory.history.slice(-10),ranking:this.ranking.slice()};
  }
  setPressure(on) {
    if (this.state.pressure===on) return;
    this.pressure=this.state.pressure=on;
    this.services.engine?.applyQuality();
    this.note(on?'Carga alta: ahorro gráfico':'Carga estable: recuperación');
  }
  recover(error) {
    const s=this.state;
    if (this.now<(this.retryAt??0)) return;
    this.retryAt=this.now+8;
    this.note(`Respaldo: ${String(error).slice(0,110)}`);
    if (!s.auto || s.blackout || s.live.frozen) return;
    this.failed.add(s.curScene);
    this.setPressure(true);
    const safe=[6,0,2,3].find(i=>!this.failed.has(i) && this.p.scenes.includes(i))??
      [6,0,2,3].find(i=>!this.failed.has(i));
    if (safe==null) return;
    try {
      this.services.engine?.hardCut(safe);
      this.age=this.timer=0;
      this.targets=null;
      this.onSyncUI?.();
    } catch (err) {
      this.failed.add(safe);
      this.note(`Fallo de respaldo: ${err}`);
    }
  }
  observe() {
    const s=this.state,i=s.curScene;
    if (this.scene!==i) {
      if(this.scene!=null) this.memory.record({transition:`${this.scene}:${i}`},this.now);
      if(this.motif?.scene!==i) this.motif=null;
      if (this.scene!=null) s.directorCue=null;
      if (catalog[this.scene]?.[0]!==catalog[i][0]) this.universeSince=this.now;
      this.scene=i;
      if (isTheme(i)) this.lastTheme=this.now;
      this.age=0;
      this.observed=null;
      this.memory.record({...identity(i),shape:null,camera:null,composition:null,pattern:null,seed:null,mutation:null},this.now);
    }
    if (this.memory.active.get('palette')?.value!==s.paletteKey)
      this.memory.record({palette:s.paletteKey},this.now);
    const spec=byScene.get(i);
    if (!spec) return;
    const config=this.recipes.get(spec.id)??s[spec.id], time=s[spec.clock];
    if (this.observed===config && this.step===Math.floor(time/config.seconds)) {
      this.sequences.get(i).sample(config,time);
      return;
    }
    this.observed=config;
    this.step=Math.floor(time/config.seconds);
    if (!this.sequences.has(i)) this.sequences.set(i,new Sequence(spec));
    const seq=this.sequences.get(i).sample(config,time);
    if (seq) this.memory.decision(this.now,{scene:i,...composition(spec,seq.from,config.seed),
      mutation:spec.shapes[seq.to.shape],palette:s.paletteKey});
    this.memory.record(seq?{...composition(spec,seq.from,config.seed),
      mutation:`${spec.shapes[seq.from.shape]} → ${spec.shapes[seq.to.shape]}`}:
      {composition:'Original',shape:null,seed:null,camera:null,mutation:null,pattern:null},this.now);
  }
  pickTargets(count,playlist=false,internal=false) {
    const s=this.state,p=this.p;
    let i=s.curScene;
    const previous=i;
    const free=s.autoScenes && !this.pinned && !playlist && !this.locked && !internal && !s.mixAnimating &&
      s.sceneB<0 && !this.services.scheduler?.pending && !this.blocked('scene');
    if (free) {
      const choice=rank(this,count);
      if (choice!=null) {
        i=choice;
        prepare(this,i);
        const beats=this.pressure?0:this.forced?1:this.intensity>.68?2:4;
        const out=workAt(previous),incoming=workAt(i);
        const modes=(incoming??out)?.transitions.filter(mode=>!out || out.transitions.includes(mode));
        const mode=modes?.length?modes[Math.floor(this.rand()*modes.length)]:undefined;
        try { this.onSceneChange?.(i,{beats,immediate:beats===0,mode}); }
        catch (err) {
          this.failed.add(i);
          this.note(`Escena ${i+1} descartada: ${String(err).slice(0,100)}`);
          this.timer=0;
          return;
        }
        this.age=0;
      }
    }
    const spec=byScene.get(i);
    if (spec && !this.blocked(spec.id) && !this.blocked('look') && s[spec.id].style!=='original') {
      const config=this.recipes.get(spec.id)??s[spec.id];
      if (config.style!==p.style) this.recipes.set(spec.id,{...config,style:p.style});
    }
    // Acotar cada revisión interna al gesto que sugiere la música.
    const stagger=internal && this.targets && !this.forced;
    const returnToMotif=this.motif?.away && this.music.section==='groove' &&
      p.coherence>=.5 && !this.blocked('palette') && s.paletteMode==='auto';
    const lane=!stagger?'all':this.music.drop?'accent':
      this.music.boundary || returnToMotif || this.music.section==='break'?'palette':
      this.music.phrase || this.music.section==='climax'?'accent':'look';
    const looks=factoryLooks(i);
    const target=this.intensity<.29?0:this.intensity>.6?2:1;
    let best=-Infinity;
    if (lane==='look' || lane==='all') {
      for (const [n,look] of looks.entries()) {
        const score=-Math.abs(n-target)*.6-this.memory.fatigue('look',look.name,this.now)*p.creativity+
          this.rand()*.24;
        if (score>best) { best=score; this.targets=look; }
      }
    }
    const work=workAt(i);
    if(work && internal && !this.hold && (this.music.drop || this.music.boundary)) s.visualCue=i;
    const pool=p.effects.filter(k=>(!work || work.effects.includes(k)) && (!this.pressure || k==='mirror'||k==='pixelate'));
    if (this.intensity<.24 || this.phase==='Resolución' || !pool.includes(this.effect)) this.effect='';
    if (previous===i && (lane==='accent' || lane==='all') && this.intensity>=.24 && this.phase!=='Resolución') {
      this.effect=pool.sort((a,b)=>this.memory.fatigue('effect',a,this.now)-
        this.memory.fatigue('effect',b,this.now))[0]??'';
    }
    if ((lane==='palette' || lane==='all') && !this.blocked('palette') && !this.blocked('look') && s.paletteMode==='auto') {
      // Recuperar el color de la obra cuando vuelve el ritmo tras un contraste.
      const recall=this.motif?.scene===i && returnToMotif
        && p.palettes.includes(this.motif.palette);
      s.autoPalette=recall?this.motif.palette:paletteFor(this,i);
      if(recall) this.motif.away=false;
      if(this.motif?.scene!==i || !p.palettes.includes(this.motif.palette))
        this.motif={scene:i,palette:s.autoPalette,away:false};
      s.setPalette(s.autoPalette);
    }
    this.memory.record({look:this.targets.name,effect:this.effect,palette:s.paletteKey},this.now);
    this.memory.decision(this.now,{...identity(i),look:this.targets.name,effect:this.effect,
      palette:s.paletteKey,phase:this.phase,lane,track:this.track.number});
    this.note(free && this.ranking[0]?.i===i && this.ranking[0]?.score!=null ?
      `Escena ${i+1} · ${this.ranking[0].reason}`:`Variación · ${this.targets.name} · ${s.paletteKey}`);
    this.timer=0;
    this.onSyncUI?.();
  }
  update(dt,count,playlist=false) {
    const s=this.state, p=this.p, svc=this.services;
    this.now+=dt;
    if (!s.auto) {
      if (s.directed || s.safety) this.dispatch('mode','manual');
      return;
    }
    s.safety=p;
    if (s.blackout || s.live.frozen) { s.directorRate=0; return; }
    this.elapsed+=dt;
    const error=this.guard.update(dt,s,svc.engine,svc.output);
    if (error) { this.recover(error); return; }
    const lost=!!(svc.engine?.contextLost || svc.output?.outWin && svc.output.performanceReport?.lost);
    if (lost!==!!this.lost) {
      this.lost=lost;
      this.note(lost?'Contexto WebGL perdido':'Contexto WebGL recuperado');
      if (lost) svc.preview?.();
    }
    const stale=this.guard.stale>3;
    if (stale!==!!this.stale) {
      this.stale=stale;
      this.note(stale?'Salida sin respuesta · vista local':'Salida disponible');
      if (stale) svc.preview?.();
    }
    this.setPressure(this.guard.pressure || this.now<(this.retryAt??0));
    this.routes=svc.modulators?.routes;
    const m=this.music.update(dt,this.analyzer,s,p,svc.tempo);
    const trackReason=this.track.update(dt,this.analyzer);
    const changeTrack=trackReason && this.newTrack(trackReason);
    if(this.motif && ['break','build','climax','drop'].includes(m.section)) this.motif.away=true;
    const wasAmbient=!!this.ambient;
    if (m.silence>2 || this.analyzer.capture?.interrupted) this.ambient=true;
    if (m.signal>2) this.ambient=false;
    if (wasAmbient!==!!this.ambient) this.note(this.ambient?'Sin señal: ambiente':'Señal recuperada');
    this.observe();
    const action=advanceTimeline(this,dt);
    if (changeTrack && !this.stale && !this.lost) this.pickTargets(count,playlist);
    else if (action) this.pickTargets(count,playlist,action==='variation');
    s.directed=this.controls.resolve(this,dt);
  }
}
