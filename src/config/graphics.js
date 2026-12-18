export const graphics = {
  eco: { label:'Eco', pixels:1280*720, fps:30, points:.25, segments:64, knot:[200,20], bloom:false, mix:.6 },
  balanced: { label:'Equilibrado', pixels:1920*1080, fps:60, points:.55, segments:104, knot:[300,32], bloom:true, mix:.8 },
  high: { label:'Alto', pixels:2560*1440, fps:60, points:1, segments:160, knot:[420,48], bloom:true, mix:1 }
};

export function profileKey(key) {
  return typeof key === 'string' && Object.hasOwn(graphics,key) ? key : 'balanced';
}

export function pixelRatio(width,height,dpr,quality,scale,profile) {
  return Math.min(2, dpr, Math.sqrt(profile.pixels/Math.max(1,width*height)))*quality*scale;
}
