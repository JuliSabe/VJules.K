import * as THREE from 'three';

// El dibujo se actualiza únicamente al editar. Los pliegues se mueven sobre
// la misma malla que la inscripción, con el borde superior sujeto al tapial.
export class HouseFlag extends THREE.Group {
  constructor() {
    super();
    this.position.set(-6.05,1.48,.13);
    const canvas=document.createElement('canvas');
    canvas.width=1536;
    canvas.height=384;
    this.ctx=canvas.getContext('2d');
    this.texture=new THREE.CanvasTexture(canvas);
    this.texture.colorSpace=THREE.SRGBColorSpace;
    this.texture.anisotropy=4;
    const cloth=new THREE.MeshStandardMaterial({
      map:this.texture, emissiveMap:this.texture, emissive:0xffffff,
      emissiveIntensity:.36, roughness:1, side:THREE.DoubleSide
    });
    this.fabric=new THREE.Mesh(new THREE.PlaneGeometry(6.62,1.69,80,14),cloth);
    this.add(this.fabric);
    const pin=new THREE.MeshStandardMaterial({color:0xb6a078,metalness:.45});
    for(const x of [-3.24,0,3.24]){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.037,.011,6,16),pin);
      ring.position.set(x,.78,.013);
      this.add(ring);
      const peg=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.22,8),pin);
      peg.rotation.x=Math.PI/2;
      peg.position.set(x,.78,-.074);
      this.add(peg);
    }
  }

  paint({ text, color }) {
    const ctx=this.ctx;
    ctx.fillStyle=color;
    ctx.fillRect(0,0,1536,384);
    const tint=new THREE.Color(color);
    const light=tint.r*.213+tint.g*.715+tint.b*.072;
    ctx.fillStyle=light>.33 ? '#101327' : '#fff6de';
    for(const y of [19,350]) ctx.fillRect(0,y,1536,15);
    ctx.globalAlpha=.09;
    for(let x=0;x<1536;x+=4) ctx.fillRect(x,0,1,384);
    ctx.globalAlpha=1;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='900 212px Arial, sans-serif';
    const label=text.trim();
    let lines=[label];
    if(ctx.measureText(label).width>2320){
      const chars=Array.from(label);
      let split=Math.floor(chars.length/2);
      let best=Infinity;
      chars.forEach((ch,i)=>{
        const cost=Math.abs(i-chars.length/2);
        if(ch===' ' && cost<best && cost<chars.length*.28) {
          best=cost;
          split=i;
        }
      });
      lines=[chars.slice(0,split).join(''),chars.slice(split).join('').trim()];
      ctx.font='900 145px Arial, sans-serif';
    }
    lines.forEach((line,i)=>ctx.fillText(line,768,202+(i-(lines.length-1)/2)*144,1410));
    this.texture.needsUpdate=true;
  }

  update(flag,time,kick) {
    this.visible=flag.visible;
    if(!this.visible) return;
    if(this.text!==flag.text || this.color!==flag.color){
      this.paint(flag);
      this.text=flag.text;
      this.color=flag.color;
    }
    const geo=this.fabric.geometry;
    const {position,uv}=geo.attributes;
    for(let i=0;i<position.count;i++){
      const x=uv.getX(i), drop=1-uv.getY(i);
      const sag=Math.sin(2*Math.PI*x)**2;
      const wave=Math.sin(x*26-time*1.6+drop*2.6);
      position.setY(i,.845-drop*1.69-.084*sag+drop*.026*wave);
      position.setZ(i,.044*sag+drop*(.095+(.065+.026*kick)*wave+.035*Math.sin(x*61+time)));
    }
    position.needsUpdate=true;
    geo.computeVertexNormals();
  }
}
