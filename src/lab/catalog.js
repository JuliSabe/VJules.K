import { workConfig,works,pigments } from '../visual/Works.js';
import { studies as original } from '../visual/Studies.js';
import { fusionConfig } from '../visual/Fusion.js';
const rose=works.find(w=>w.id==='bloom');
export const studies=[...original,{...rose,title:rose.name,note:rose.description,study:true,
  labels:['Apertura','Ondulación'],cut:.5,force:.5,colors:pigments.carmesi}];

export function settings(w,c={}) {
  return {...workConfig(w,{response:.92,...c}),mood:1,period:14,travel:1,complexity:1,
    fusion:fusionConfig(c.fusion),finish:typeof c.finish==='string'?c.finish.slice(0,1600):''};
}
