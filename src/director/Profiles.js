import { FX_RACK } from '../config/settings.js';
import { styles } from '../generative/styles.js';
import { works,workAt,legacyCount,isTheme } from '../visual/Works.js';

// Ponderación del pulso grave frente al contenido medio y percusivo.
export const rhythms = {
  multi:['Multigénero',.5], progressive:['Progressive house',.83],
  melodic:['Melodic techno',.72], techhouse:['Tech house',.76], techno:['Techno',.9],
  house:['House',.66], cumbia:['Cumbia',.24], villera:['Cumbia villera',.3],
  cachengue:['Cachengue',.42], reggaeton:['Reggaetón',.55], cuarteto:['Cuarteto',.28],
  pop:['Pop',.4], rock:['Rock',.35], retro:['Retro',.48]
};
// Universo, familia, cinética, material, energía ideal y costo relativo estimado.
export const catalog = [
  ['Abstracto','Facetas','Órbita','Cristal',.49,1],
  ['Viaje','Corredor','Avance','Neón',.72,2],
  ['Abstracto','Campo','Ondas','Partículas',.36,1],
  ['Abstracto','Curva','Órbita','Metal',.57,1],
  workAt(4).identity,
  ['Elementos','Campo','Ondas','Agua',.21,2],
  ['Viaje','Corredor','Avance','Partículas',.62,1],
  ['Cine','Figura','Impacto','Metal',.87,3],
  ['Cine','Figura','Avance','Arena',.76,3],
  ['Fiesta','Figura','Baile','Metal',.73,2],
  ['Fiesta','Arquitectura','Paseo','Noche',.41,3],
  ['Fiesta','Arquitectura','Baile','Noche',.65,2],
  ['Homenaje','Retrato','Órbita','Relieve',.55,3],
  ...works.map(w=>w.identity)
];
export const shows = {
  multi:['Multigénero','multi','electronica',.78,1,[0,1,2,3,4,5,6,7,8,9,10,11,12]],
  club:['Electrónica','progressive','electronica',.86,.95,[0,1,2,3,4,5,6,7,8]],
  tropical:['Tropical / Cumbia','cumbia','tropical',.76,1.1,[0,2,3,5,6,9,10,11,12]],
  party:['Cachengue','cachengue','urbano',.82,1.3,[0,1,2,3,4,5,6,9,10,11]],
  social:['Eventos sociales','multi','social',.53,.75,[0,2,3,5,6,10]],
  ambient:['Ambiental','multi','social',.31,.5,[0,2,3,5,6]],
  custom:['Personalizado','multi','retro',.7,1,[0,1,2,3,4,5,6]]
};
for(const show of Object.values(shows)) show[5].push(...works.map((_,i)=>legacyCount+i));
export const ranges = {
  intensity:['Intensidad máxima',.1,1,.01], creativity:['Diversidad',0,1,.01],
  drama:['Dramatismo',0,1,.01],
  coherence:['Coherencia',0,1,.01], speed:['Evolución',.35,2,.05],
  response:['Reactividad musical',0,1,.01], minutes:['Minutos por escena',.5,10,.5],
  hours:['Horas de show',1,12,.5], brightness:['Brillo del escenario',.1,1,.01],
  flash:['Flash manual',0,.6,.01], strobe:['Estrobo máximo',0,.5,.01]
};
export const effects=FX_RACK.filter(d=>d.key!=='strobe').map(d=>d.key);
const valid=(list,value)=>typeof value==='string' && Object.hasOwn(list,value);
export function profile(id,data,palettes) {
  const [,music,style,intensity,speed,scenes]=shows[id];
  const p={music,style,intensity,speed,creativity:.6,coherence:.7,response:.65,drama:.5,
    perTrack:data?.perTrack===true,
    minutes:id==='ambient'?5:2,hours:8,brightness:.85,flash:.18,strobe:0};
  for (const k in ranges) {
    const [,min,max]=ranges[k];
    if (Number.isFinite(data?.[k])) p[k]=Math.max(min,Math.min(max,data[k]));
  }
  if (valid(rhythms,data?.music)) p.music=data.music;
  if (valid(styles,data?.style)) p.style=data.style;
  const subset=(key,allowed,defaults)=>{
    if (!Array.isArray(data?.[key])) return [...defaults];
    return allowed.filter(v=>data[key].includes(v));
  };
  p.scenes=subset('scenes',catalog.map((_,i)=>i),scenes);
  if (!p.scenes.length) p.scenes=[0];
  p.palettes=subset('palettes',palettes,palettes);
  if (!p.palettes.length) p.palettes=[palettes[0]];
  p.effects=subset('effects',effects,id==='ambient'||id==='social'?['feedback']:effects);
  p.themes=typeof data?.themes==='boolean'?data.themes:id!=='ambient';
  // Evitar un catálogo vacío cuando se apagan las temáticas.
  if (!p.themes && p.scenes.every(isTheme)) p.scenes.unshift(0);
  return p;
}

export function library(data,palettes) {
  const selected=valid(shows,data?.selected)?data.selected:'multi';
  const profiles={};
  for (const id in shows) profiles[id]=profile(id,data?.profiles?.[id],palettes);
  return {selected,profiles};
}
