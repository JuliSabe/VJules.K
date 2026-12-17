import * as THREE from 'three';

// Se calcula una sola vez. Las superficies elípticas se superponen como capas de arcilla.
export function reliefFallback() {
  const canvas=document.createElement('canvas');
  canvas.width=300;
  canvas.height=390;
  const ctx=canvas.getContext('2d');
  const pixels=ctx.createImageData(canvas.width,canvas.height);
  const mound=(x,y)=>Math.max(0,1-x*x-y*y)**2;
  for(let j=0;j<canvas.height;j++){
    const y=j/195-1;
    for(let i=0;i<canvas.width;i++){
      const x=i/150-1;
      const face=x-.08;
      const eye=Math.abs(face);
      const head=mound(x/.91,(y+.14)/.94);
      const jaw=mound(face/.69,(y-.24)/.63);
      const curls=mound(x/1.02,(y+.53)/.56);
      const neck=mound(x/.45,(y-.74)/.64);
      const shoulders=mound(x/1.23,(y-1.04)/.36);
      let h=.34*head+.32*jaw+.29*curls+.18*neck+.2*shoulders;
      h+=.32*THREE.MathUtils.smoothstep(h,.003,.08);
      h+=.13*mound(face/.13,(y-.024)/.31)+.12*mound((face-.03)/.14,(y-.15)/.097);
      h-=.106*mound((eye-.258)/.245,(y+.037)/.104);
      h+=.067*mound((eye-.235)/.275,(y+.158)/.081);
      h+=.054*mound((eye-.34)/.24,(y-.17)/.19);
      h+=.065*mound(face/.25,(y-.33)/.083)-.052*mound(face/.24,(y-.338)/.025);
      h+=.05*curls*Math.sin(x*28+Math.cos(y*21))*Math.cos(y*32);
      h+=.0009*Math.sin(x*179+Math.cos(y*43))*Math.cos(y*145);
      const k=(j*canvas.width+i)*4;
      pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=h*255;
      pixels.data[k+3]=255;
    }
  }
  ctx.putImageData(pixels,0,0);
  return new THREE.CanvasTexture(canvas);
}
