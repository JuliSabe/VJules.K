import * as T from 'three';
import { shader,instanced } from './Library.js';
import { finishMaterial } from './FusionShader.js';

function arch() {
  const s=new T.Shape();
  s.moveTo(-.75,0);
  s.lineTo(-.75,2.35); s.lineTo(.75,2.35); s.lineTo(.75,0);
  s.lineTo(.55,0); s.lineTo(.55,1.42);
  s.absarc(0,1.42,.55,0,Math.PI,false);
  s.lineTo(-.55,0); s.closePath();
  return new T.ExtrudeGeometry(s,{depth:.62,curveSegments:10,bevelThickness:.02,
    bevelSize:.014,bevelSegments:1}).translate(0,0,-.31);
}

export function arcades({group,u}) {
  const stone=shader(u,/* glsl */`
    varying vec3 world,norm,local;
    varying float height;
    void main(){
      vec4 p=instanceMatrix*vec4(position,1.);
      height=position.y;
      local=position;
      p.xyz*=1.+.18*fxZoom;
      p.y+=3.9*.18*fxZoom;
      world=p.xyz;
      norm=normalize(mat3(instanceMatrix)*normal);
      if(p.y< -3.9) p.x+=sin(p.y*56.+clockTime*2.)*.15;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,finishMaterial+/* glsl */`
    varying vec3 world,norm,local;
    varying float height;
    void main(){
      vec3 n=normalize(norm);
      vec3 sun=normalize(vec3(.84+.12*sin(clockTime*.06),.31+.23*lightness,-.4+.18*drive));
      float key=max(dot(n,sun),0.);
      float bounce=max(dot(n,vec3(-.25,-.6,.5)),0.);
      vec2 face=vec2(world.x+.53*world.z,world.y);
      float limestone=grain(face*vec2(4.,36.));
      float occ=.65+.35*smoothstep(.0,.35,abs(height));
      if(detail>.35) {
        float fissure=face.y*3.8+.07*grain(face*4.);
        float width=max(.012,fwidth(fissure));
        float joint=1.-smoothstep(.015,.015+width,abs(fract(fissure)-.5));
        occ*=(.78+.25*grain(face*2.7))*(1.-.27*joint*(1.-smoothstep(.03,.25,width)));
      }
      vec3 col=mix(ink,body,.22+.36*bounce)+key*mix(fire,paper,.52)+paper*.065*bounce;
      col*=occ*(.85+.23*limestone);
      col+=fire*.28*pow(max(0.,dot(reflect(-sun,n),normalize(cameraPosition-world))),12.);
      // El acabado queda anclado a cada pieza, incluso en la copia sumergida.
      vec2 st=vec2(.5+.42*local.x+.18*local.z,.23+.305*local.y);
      col=coat(col,st,.34*height+.12*local.z,n,.76);
      float haze=smoothstep(15.,32.,length(cameraPosition-world));
      col=mix(col,fire*.48+paper*.21,.69*haze+.24*fxMist*(.25+.75*haze));
      if(world.y< -3.9) {
        float ripple=grain(vec2(world.x*2.,world.y*81.+clockTime));
        if(ripple<.22) discard;
        col=mix(col,body*.46,.42+ripple*.3);
      }
      gl_FragColor=vec4(col,1.);
    }`,{side:T.DoubleSide});
  const arches=instanced(group,arch(),260,stone);
  const blocks=instanced(group,new T.BoxGeometry(),460,stone);
  const plane=new T.Mesh(new T.PlaneGeometry(125,52),shader(u,`
    varying vec2 p;
    void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`
    varying vec2 p;
    void main(){
      vec2 ripple=p+1.8*currentAt(.5+.027*p);
      float r=grain(ripple*vec2(.84,36.)+clockTime*.42);
      vec3 c=mix(ink,fire*.58+paper*.18,smoothstep(-21.,18.,p.y)*(.7+.46*r));
      c+=paper*.52*smoothstep(.78,1.,r)*exp(-abs(p.x-4.)*.4);
      gl_FragColor=vec4(c,1.);
    }`,{depthWrite:false,side:T.DoubleSide}));
  plane.rotation.x=-Math.PI/2;
  plane.position.y=-3.9;
  // El agua se dibuja detrás de las copias sumergidas.
  plane.renderOrder=-80;
  group.add(plane);
  const obj=new T.Object3D();
  let reflections=true;
  function place(mesh,x,y,z,yaw,sx,sy,sz) {
    obj.rotation.y=yaw;
    obj.position.set(x,y,z);
    obj.scale.set(sx,sy,sz);
    obj.updateMatrix();
    mesh.setMatrixAt(mesh.count++,obj.matrix);
    if(reflections) {
      obj.position.y=-7.8-y;
      obj.scale.y=-sy;
      obj.updateMatrix();
      mesh.setMatrixAt(mesh.count++,obj.matrix);
    }
  }
  // Sustitución recursiva: cada vano sostiene dos vanos menores.
  function span(x,y,z,yaw,s,level,depth,v) {
    place(arches,x,y,z,yaw,s,s,s);
    place(blocks,x,y+2.37*s,z,yaw,1.54*s,.07*s,.8*s);
    if(level>=depth) return;
    const k=s*.375;
    for(let sign=-1;sign<=1;sign+=2)
      span(x+sign*k*Math.cos(yaw),y+s*(2.41+.14*v.mid),z-sign*k*Math.sin(yaw),
        yaw+sign*.28*v.tide,s*.5,level+1,depth,v);
  }
  return (v,detail)=>{
    arches.count=blocks.count=0;
    reflections=detail>.28;
    const depth=detail*v.complexity>.58?2:1;
    const angle=v.time*.046+(v.seed%104729)*.006;
    for(let i=0;i<15;i++) {
      const a=angle+i*2*Math.PI/15;
      const radius=5.5+1.3*Math.cos(3*a+v.form);
      const openness=Math.sin(v.form*1.2)*.5+.5;
      const x=Math.sin(a)*radius+(i-7)*.85*openness;
      const z=-Math.cos(a)*radius-2;
      const y=-3.71+(1+Math.cos(a*2+v.form))*(.6+v.form*.65)+.42*v.wave[i*2];
      const yaw=-a+openness*Math.sin(a+v.time*.11);
      const s=1.36+.45*Math.sin(a*3+v.time*.13)+v.bass*.5+.17*(1-Math.min(1,v.addition));
      span(x,y,z,yaw,s,0,depth,v);
      if(i%3===0) for(let j=0;j<19;j++) {
        const b=yaw+j*.115;
        place(blocks,x-Math.sin(b)*2.5,y+j*.154,z-Math.cos(b)*2.5,b,.38,.15,.94);
      }
    }
    arches.instanceMatrix.needsUpdate=blocks.instanceMatrix.needsUpdate=true;
  };
}
