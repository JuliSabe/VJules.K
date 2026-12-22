import { workConfig } from '../visual/Works.js';
export { studies } from '../visual/Studies.js';

export function settings(w,c={}) {
  return {...workConfig(w,{response:.92,...c}),mood:1,period:14,travel:1,complexity:1,
    finish:typeof c.finish==='string'?c.finish.slice(0,1600):''};
}
