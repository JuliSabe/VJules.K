// Índices de proyecto estables: agregar al final. Los planos se expresan como
// azimut, elevación, radio, FOV, centro X/Y y amplitud de travelling lateral.
import { studies,moods } from './Studies.js';
export const works = [
  {
    id:'atlas', name:'Atlas de sal', key:'J', bloom:.45,
    identity:['Umbral','Arquitectura','Suspensión','Caliza',.48,2],
    description:'Arcadas que se desprenden del horizonte y reconstruyen su propio reflejo.',
    layers:['horizon','arcades','flock'], effects:['feedback','mirror'], transitions:['strata','tide'],
    forms:['Claustro','Acrópolis','Puente roto','Corona'], accents:['Piedra','Bandada','Eclipse'],
    shots:[[.18,.13,19,43,-1,0,1],[-.48,.36,17,46,.5,-.6,2],[.63,-.06,15,50,1,1.2,-1]],
    palette:'ocre', variants:['ocre','indigo','mono'], looks:['Umbral','indigo','Salina','Solsticio','nacar'],
    voice:{bass:.6,mid:.4,treble:.2}, budget:{instances:720,agents:96}, seed:875
  },
  {
    id:'bloom', name:'Rosa de seda', key:'Y', bloom:.14,
    identity:['Bioma','Corola','Floración','Seda',.57,2],
    description:'Pétalos de terciopelo en espiral. El grave abre la corola y los ataques recorren sus bordes.',
    layers:['abyss','membranes','spores'], effects:['feedback','zoomBlur','kaleido'], transitions:['tide','shatter'],
    forms:['Capullo','Espiral','Plenitud','Repliegue'], accents:['Seda','Polen','Ribete'],
    shots:[[-.09,.13,14,44,0,0,.7],[.31,.36,13,46,-.35,0,.8],[-.44,-.23,11.6,47,.25,.2,-.6]],
    palette:'carmesi', variants:['carmesi','indigo','ocre','mono'], looks:['Porcelana','mono','Carmesí','Ámbar','ocre'],
    voice:{bass:.8,mid:.7,treble:.5}, budget:{instances:36,points:480}, seed:4621
  },
  {
    id:'delta', name:'Delta de tinta', key:'U', bloom:.035,
    identity:['Estampa','Paisaje','Migración','Tinta',.27,1],
    description:'Un paisaje de papel, montañas erosionadas y aves que se organizan en vuelo.',
    layers:['horizon','ridges','flock'], effects:['feedback'], transitions:['strata','shatter'],
    forms:['Estuario','Islas','Cañón','Cordillera'], accents:['Aguada','Migración','Sello'],
    shots:[[0,0,19,42,0,0,1.5],[-.13,.05,17,43,-1,0,1],[.16,-.08,16,45,1,-.8,-2]],
    palette:'sumi', variants:['sumi','indigo','mono'], looks:['Niebla','mono','Junco','Bermellón','ocre'],
    voice:{bass:.2,mid:.7,treble:1}, budget:{instances:9,agents:256}, seed:91
  },...studies.filter(w=>w.slot==null)
];

export const legacyCount=13;
export const isTheme=i=>i>=7 && i<legacyCount;
const replacements=[...studies.filter(w=>w.slot!=null),{
  id:'orbit',slot:6,name:'Star Voyage GPU',bloom:.09,
  identity:['Viaje','Planeta','Órbita','Hielo',.52,2],
  description:'Un gigante gaseoso cruza la luz. Los anillos proyectan su sombra sobre las nubes.',
  layers:['orbit'],effects:['zoomBlur'],transitions:['strata','tide'],
  forms:['Alba','Equinoccio','Solsticio','Eclipse'],accents:['Nubes','Anillos','Atmósfera'],
  shots:[[-.16,.1,16,42,1.8,.25,1],[.11,.24,12,45,-1.3,.1,1],[.55,.06,8.3,49,1.45,.65,-.7]],
  palette:'orbital',variants:['orbital','ocre','indigo','mono'],looks:['Nebulosa','ocre','Travesía','Salto','hielo'],
  voice:{bass:.72,mid:.62,treble:.56},budget:{points:18000},seed:701
}];
export const workAt=i=>i>=legacyCount?works[i-legacyCount]:replacements.find(w=>w.slot===i);
export function indexOfWork(id) {
  const i=works.findIndex(w=>w.id===id);
  return i<0?replacements.find(w=>w.id===id)?.slot??null:legacyCount+i;
}
export const pigments={
  mineral:studies[0].colors,
  carmesi:['#261838','#a20956','#ff3975','#ffe1db'],
  ocre:['#261832','#904534','#f28a45','#ffe6bd'],
  indigo:['#09132c','#405f91','#79c5bd','#f1d9bc'],
  nacar:['#020e1b','#136f72','#ff735d','#ffedbb'],
  sumi:['#101923','#425763','#cd371c','#f7e4c2']
};
export const controls={
  seed:['Semilla',0,999999,1], period:['Duración de plano (s)',8,120,1],
  complexity:['Complejidad',.15,1,.01], travel:['Movimiento de cámara',0,1,.01],
  response:['Respuesta musical',0,1,.01], pigment:['Contraste',.55,1.35,.01]
};
export const harmonies=['De la obra','Análoga','Complementaria','Monocroma'];
export function workConfig(work,data) {
  const config={seed:work.seed,period:28,complexity:.82,travel:.76,response:.8,pigment:1};
  if(work.study) {
    config.response=1;
    config.mood=Number.isInteger(data?.mood)&&moods[data.mood]?data.mood:0;
    for(const key of ['cut','force']) config[key]=Number.isFinite(data?.[key])?
      Math.max(0,Math.min(1,data[key])):work[key];
  }
  config.harmony=Number.isInteger(data?.harmony) && harmonies[data.harmony]?data.harmony:0;
  config.focus=Number.isInteger(data?.focus) && work.accents[data.focus]?data.focus:-1;
  for(const k in controls) {
    const [,min,max,step]=controls[k];
    if(Number.isFinite(data?.[k])) config[k]=Math.min(max,Math.max(min,step===1?Math.round(data[k]):data[k]));
  }
  return config;
}
export function studio(data) {
  return Object.fromEntries([...works,...replacements].map(w=>[w.id,workConfig(w,data?.[w.id])]));
}
export function limits(data) {
  const bound=(x,max,def)=>Number.isFinite(x)?Math.max(0,Math.min(max,x)):def;
  return {flash:bound(data?.flash,.6,.6),strobe:bound(data?.strobe,1,1),slew:bound(data?.slew,1,0)};
}
export function flashLimit(state) {
  return state.blackout?0:Math.min(state.safety?.flash??.6,state.limits.flash);
}
