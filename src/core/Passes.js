import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const QUAD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Tonemapping fílmico, viñeta y grano. La dispersión cromática vive en RGBSplitPass.
export const FinalShader = {
  uniforms: {
    tDiffuse: { value: null },
    uT: { value: 0 }
  },
  vertexShader: QUAD_VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uT;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // Tone mapping fílmico suave que evita empastar los brillos del Bloom
      col = (col * (2.2 * col + 0.04)) / (col * (2.1 * col + 0.65) + 0.16);

      // Viñeta sutil y grano fino
      col *= 1.0 - smoothstep(0.22, 0.82, r2) * 0.75;
      col += (hash(vUv * 900.0 + uT) - 0.5) * 0.022;

      gl_FragColor = vec4(pow(max(col, 0.0), vec3(0.95)), 1.0);
    }
  `
};

// Dispersión óptica de lente: centro nítido, separación suave hacia las esquinas.
export const RGBSplitShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAb: { value: 0 },
    uAmt: { value: 0.65 }
  },
  vertexShader: QUAD_VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAb, uAmt;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      vec2 dir = centered * pow(r2, 0.9) * uAb * uAmt * 0.026;

      vec3 cR  = texture2D(tDiffuse, vUv + dir).rgb;
      vec3 cRG = texture2D(tDiffuse, vUv + dir * 0.5).rgb;
      vec3 cG  = texture2D(tDiffuse, vUv).rgb;
      vec3 cGB = texture2D(tDiffuse, vUv - dir * 0.5).rgb;
      vec3 cB  = texture2D(tDiffuse, vUv - dir).rgb;

      vec3 col = vec3(
        cR.r * 0.72 + cRG.r * 0.28,
        cRG.g * 0.25 + cG.g * 0.50 + cGB.g * 0.25,
        cGB.b * 0.28 + cB.b * 0.72
      );
      gl_FragColor = vec4(col, 1.0);
    }
  `
};

import { ports,finishMaterial,portUniforms } from '../visual/FusionShader.js';
const MIX_FRAGMENT = ports+finishMaterial+/* glsl */ `
  uniform float legacyA,legacyB;
  uniform sampler2D tA, tB;
  uniform sampler2D depthA, depthB;
  uniform float uMix;
  uniform float uMode;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  vec3 readLayer(sampler2D image,sampler2D depthMap,vec2 uv,float legacy){
    if(legacy<.5||fxAmount<.001)return texture2D(image,uv).rgb;
    vec2 st=.5+(uv-.5)*(1.-.29*fxZoom)+currentAt(uv)*.46;
    vec3 rgb=texture2D(image,st).rgb;
    float lum=dot(rgb,vec3(.26,.64,.1));
    float depth=clamp((1.-texture2D(depthMap,st).x)*68.,0.,1.);
    float height=.55*depth+.45*sqrt(clamp(lum,0.,1.));
    vec3 n=normalize(vec3(-18.*vec2(dFdx(height),dFdy(height)),1.));
    return veil(coat(rgb,st,height,n,smoothstep(.01,.18,height)),uv);
  }
  void main() {
    vec3 a=readLayer(tA,depthA,vUv,legacyA);
    vec3 b=readLayer(tB,depthB,vUv,legacyB);
    float m = clamp(uMix, 0.0, 1.0);
    vec3 col;

    if (uMode > 3.5 && m>0. && m<1.) {
      float envelope=4.*m*(1.-m);
      vec2 uv=vUv;
      if(uMode<4.5){
        float w=sin(uv.y*9.+m*6.+sin(uv.x*8.))+sin(uv.x*17.-m*4.)*.42;
        vec2 drift=vec2(w,cos(uv.x*12.+w))*.064*envelope;
        float d=.68*uv.x+.32*uv.y+.09*w;
        float x=smoothstep(d-.18,d+.18,m*1.7-.35);
        col=mix(readLayer(tA,depthA,uv+drift,legacyA),readLayer(tB,depthB,uv-drift,legacyB),x);
      }else if(uMode<5.5){
        vec2 scale=vec2(76.,48.);
        vec2 id=floor(uv*scale);
        float z=hash(id);
        float x=smoothstep(z*.78,z*.78+.22,m);
        vec2 offset=(vec2(hash(id+32.),z)-.5)*envelope*.19;
        float shrink=1.-smoothstep(.14,.49,abs(x-.5));
        vec2 point=(fract(uv*scale)-.5);
        vec2 src=uv-point/scale*shrink;
        col=mix(readLayer(tA,depthA,src+offset*m,legacyA),readLayer(tB,depthB,src-offset*(1.-m),legacyB),x);
        col*=1.-.68*shrink*smoothstep(.18,.5,length(point));
      }else{
        float nearA=clamp((1.-texture2D(depthA,uv).x)*90.,0.,1.);
        float nearB=clamp((1.-texture2D(depthB,uv).x)*90.,0.,1.);
        // Retener las siluetas cercanas de A y descubrir antes las de B.
        // La luminancia aporta relieve también en obras sin profundidad escrita.
        vec3 luma=vec3(.26,.64,.10);
        float reliefA=max(nearA,.58*sqrt(clamp(dot(a,luma),0.,1.)));
        float reliefB=max(nearB,.58*sqrt(clamp(dot(b,luma),0.,1.)));
        float d=.5+.26*(reliefA-reliefB)+.21*(uv.y-.5)+.08*(uv.x-.5);
        float x=smoothstep(d-.2,d+.2,1.24*m-.12);
        vec2 flow=(uv-.5)*envelope*.083;
        col=mix(readLayer(tA,depthA,uv-flow*reliefA,legacyA),readLayer(tB,depthB,uv+flow*reliefB,legacyB),x);
      }
    } else if (uMode > 0.5 && uMode < 1.5) {
      // Aditivo
      col = a + b * m;
    } else if (uMode > 1.5 && uMode < 2.5) {
      // Screen
      vec3 s = 1.0 - (1.0 - a) * (1.0 - b);
      col = mix(a, s, m);
    } else if (uMode > 2.5) {
      // Luma wipe con máscara de ruido en celdas
      vec2 cell = floor(vUv * vec2(28.0, 16.0));
      float n = hash(cell) * 0.65 + (vUv.x * 0.2 + vUv.y * 0.15);
      float th = m * 1.3 - 0.15;
      float mask = 1.0 - smoothstep(th - 0.12, th + 0.12, n);
      col = mix(a, b, mask);
    } else {
      // Crossfade
      col = mix(a, b, m);
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Mezcla dos escenas renderizadas en texturas separadas (A y B). */
export class MixPass extends Pass {
  constructor() {
    super();
    this.needsSwap = false;
    this.uniforms = {
      ...portUniforms(),legacyA:{value:0},legacyB:{value:0},
      tA: { value: null },
      tB: { value: null },
      depthA:{value:null},depthB:{value:null},
      uMix: { value: 0 },
      uMode: { value: 0 }
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: QUAD_VERTEX,
      fragmentShader: MIX_FRAGMENT,
      depthTest: false,
      depthWrite: false
    });
    this._fsQuad = new FullScreenQuad(this.material);
  }

  render(renderer, writeBuffer, readBuffer) {
    this._fsQuad.material = this.material;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.clear();
    this._fsQuad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this._fsQuad.dispose();
  }
}

const FEEDBACK_FRAGMENT = /* glsl */ `
  uniform sampler2D tCur, tPrev;
  uniform float uAmt;
  varying vec2 vUv;

  void main() {
    vec3 cur = texture2D(tCur, vUv).rgb;
    vec2 p = (vUv - 0.5) * (1.0 - 0.015 * uAmt) + 0.5;
    vec3 prev = texture2D(tPrev, p).rgb;
    vec3 col = max(cur, prev * (0.45 + 0.5 * uAmt));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const COPY_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb, 1.0);
  }
`;

/** Feedback ping-pong: mezcla el cuadro actual con el anterior con leve zoom. */
export class FeedbackPass extends Pass {
  constructor() {
    super();
    this.needsSwap = true;
    this.uniforms = {
      tCur: { value: null },
      tPrev: { value: null },
      uAmt: { value: 0.5 }
    };
    this.feedbackMaterial = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: QUAD_VERTEX,
      fragmentShader: FEEDBACK_FRAGMENT,
      depthTest: false,
      depthWrite: false
    });
    this.copyMaterial = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: QUAD_VERTEX,
      fragmentShader: COPY_FRAGMENT,
      depthTest: false,
      depthWrite: false
    });
    this._fsQuad = new FullScreenQuad(this.feedbackMaterial);
    this.prevRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.tmpRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this._needsClear = true;
    this._width = 1;
    this._height = 1;
  }

  resetHistory() {
    this._needsClear = true;
  }

  setSize(width, height) {
    width = Math.max(1, Math.floor(width));
    height = Math.max(1, Math.floor(height));
    if (width === this._width && height === this._height) return;
    this._width = width;
    this._height = height;
    this.prevRT.setSize(width, height);
    this.tmpRT.setSize(width, height);
    this._needsClear = true;
  }

  render(renderer, writeBuffer, readBuffer) {
    if (this._needsClear) {
      const oldColor = renderer.getClearColor(new THREE.Color());
      const oldAlpha = renderer.getClearAlpha();
      renderer.setRenderTarget(this.prevRT);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.setClearColor(oldColor, oldAlpha);
      this._needsClear = false;
    }

    this.uniforms.tCur.value = readBuffer.texture;
    this.uniforms.tPrev.value = this.prevRT.texture;

    // Resultado del feedback a un render target temporal.
    renderer.setRenderTarget(this.tmpRT);
    renderer.clear();
    this._fsQuad.material = this.feedbackMaterial;
    this._fsQuad.render(renderer);

    // Copiar el resultado al buffer de salida del pass.
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    renderer.clear();
    this.copyMaterial.uniforms.tDiffuse.value = this.tmpRT.texture;
    this._fsQuad.material = this.copyMaterial;
    this._fsQuad.render(renderer);

    // El resultado pasa a ser el historial del próximo cuadro.
    const tmp = this.prevRT;
    this.prevRT = this.tmpRT;
    this.tmpRT = tmp;
  }

  dispose() {
    this.feedbackMaterial.dispose();
    this.copyMaterial.dispose();
    this._fsQuad.dispose();
    this.prevRT.dispose();
    this.tmpRT.dispose();
  }
}

// Historial independiente del feedback artístico. Se aplica al resultado
// tonemapeado y limita el cambio por píxel incluso en un corte entre escenas.
export class LuminancePass extends FeedbackPass {
  constructor() {
    super();
    this.enabled=false;
    this.uniforms.fresh={value:true};
    this.feedbackMaterial.fragmentShader=/* glsl */`
      uniform sampler2D tCur,tPrev;
      uniform float uAmt;
      uniform bool fresh;
      varying vec2 vUv;
      void main(){
        vec3 c=clamp(texture2D(tCur,vUv).rgb,0.,1.);
        vec3 old=texture2D(tPrev,vUv).rgb;
        float delta=abs(dot(c-old,vec3(.2126,.7152,.0722)));
        float alpha=fresh?1.:min(1.,uAmt/max(delta,.00001));
        gl_FragColor=vec4(mix(old,c,alpha),1.);
      }`;
  }
  configure(limit,dt) {
    if(!this.enabled) this.resetHistory();
    this.enabled=limit>0;
    this.uniforms.uAmt.value=(.8+7.*(1.-limit))*Math.min(dt,.034);
  }
  render(renderer,writeBuffer,readBuffer) {
    this.uniforms.fresh.value=this._needsClear;
    super.render(renderer,writeBuffer,readBuffer);
  }
}

export const KaleidoShader = {
  uniforms: { tDiffuse: { value: null }, uAmt: { value: 0 }, uSeg: { value: 6 } },
  vertexShader: QUAD_VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmt, uSeg;
    varying vec2 vUv;

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      vec2 p = vUv - 0.5;
      float r = length(p);
      float a = atan(p.y, p.x);
      float seg = 6.2831853 / max(2.0, uSeg);
      a = mod(a, seg);
      a = abs(a - seg * 0.5);
      vec2 q = vec2(cos(a), sin(a)) * r + 0.5;
      vec3 kal = texture2D(tDiffuse, clamp(q, 0.001, 0.999)).rgb;
      gl_FragColor = vec4(mix(col, kal, uAmt), 1.0);
    }
  `
};

export const MirrorShader = {
  uniforms: { tDiffuse: { value: null }, uAmt: { value: 0 } },
  vertexShader: QUAD_VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmt;
    varying vec2 vUv;

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      vec2 q = vec2(1.0 - abs(vUv.x * 2.0 - 1.0), vUv.y);
      vec3 mir = texture2D(tDiffuse, q).rgb;
      gl_FragColor = vec4(mix(col, mir, uAmt), 1.0);
    }
  `
};

export const PixelateShader = {
  uniforms: { tDiffuse: { value: null }, uAmt: { value: 0 }, uRes: { value: new THREE.Vector2(1280, 720) } },
  vertexShader: QUAD_VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmt;
    uniform vec2 uRes;
    varying vec2 vUv;

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float block = 2.0 + uAmt * 46.0;
      vec2 cells = max(vec2(1.0), floor(uRes / block));
      vec2 q = (floor(vUv * cells) + 0.5) / cells;
      vec3 pix = texture2D(tDiffuse, q).rgb;
      gl_FragColor = vec4(mix(col, pix, smoothstep(0.0, 0.2, uAmt)), 1.0);
    }
  `
};

export const ZoomBlurShader = {
  uniforms: { tDiffuse: { value: null }, uAmt: { value: 0 } },
  vertexShader: QUAD_VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmt;
    varying vec2 vUv;

    void main() {
      vec2 dir = (vUv - 0.5) * uAmt * 0.16;
      vec3 sum = vec3(0.0);
      for (int i = 0; i < 8; i++) {
        float t = float(i) / 7.0;
        sum += texture2D(tDiffuse, vUv - dir * t).rgb;
      }
      gl_FragColor = vec4(sum / 8.0, 1.0);
    }
  `
};

export const StrobeShader = {
  uniforms: { tDiffuse: { value: null }, uAmt: { value: 0 }, uPulse: { value: 0 } },
  vertexShader: QUAD_VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmt, uPulse;
    varying vec2 vUv;

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float f = clamp(uAmt * uPulse, 0.0, 0.75);
      gl_FragColor = vec4(mix(col, vec3(1.0), f), 1.0);
    }
  `
};
