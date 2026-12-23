// Ink-outlined software 3D harbour. All scenery and cargo are world geometry.
import { ITEMS, WEATHERS } from './data.js';
import { clamp, wrap, isFlooded, cornerAt } from './track.js';

const INK = '#173b49';
const CREAM = '#f5e7bc';
const RED = '#df614c';
const TEAL = '#227f86';
function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${clamp((n >> 16) * factor, 0, 255) | 0},${clamp(((n >> 8) & 255) * factor, 0, 255) | 0},${clamp((n & 255) * factor, 0, 255) | 0})`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 1280;
    this.height = 800;
    this.faces = [];
    this.labels = [];
    this.camera = null;
    this.clock = 0;
  }
  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
  }
  cameraFor(state) {
    const player = state.player;
    const p = state.track.at(player.distance, player.lane);
    const ahead = state.track.at(player.distance + 18, player.lane * .65);
    let tx = ahead.x - p.x;
    let tz = ahead.z - p.z;
    const mag = Math.hypot(tx, tz);
    tx /= mag;
    tz /= mag;
    let back = 13.5, height = 6.1, pitch = .075;
    if (state.camera === 1) { back = 3; height = 3.4; pitch = .035; }
    if (state.camera === 2) { back = 32; height = 47; pitch = .70; }
    return { x: p.x - tx * back, y: p.y + height, z: p.z - tz * back,
      tx, tz, pitch, focal: player.boostTime > 0 ? 700 : 770, horizon: 315 };
  }
  cameraSpace(point) {
    const c = this.camera;
    const dx = point.x - c.x, dz = point.z - c.z, dy = (point.y || 0) - c.y;
    const forward = dx * c.tx + dz * c.tz;
    return { x: dx * c.tz - dz * c.tx,
      y: dy * Math.cos(c.pitch) + forward * Math.sin(c.pitch),
      z: forward * Math.cos(c.pitch) - dy * Math.sin(c.pitch) };
  }
  project(point) {
    const p = this.cameraSpace(point);
    if (p.z < 1) return null;
    const f = this.camera.focal / p.z;
    return { x: 640 + p.x * f, y: this.camera.horizon - p.y * f, z: p.z, scale: f };
  }
  polygon(points, fill, stroke = INK, line = 1.25) {
    const raw = points.map(p => this.cameraSpace(p));
    const clipped = [];
    for (let i = 0; i < raw.length; i++) {
      const a = raw[i], b = raw[(i + 1) % raw.length];
      if (a.z >= 1) clipped.push(a);
      if ((a.z >= 1) !== (b.z >= 1)) {
        const f = (1 - a.z) / (b.z - a.z);
        clipped.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: 1 });
      }
    }
    if (clipped.length < 3) return;
    const projected = clipped.map(p => ({ x: 640 + p.x * this.camera.focal / p.z,
      y: this.camera.horizon - p.y * this.camera.focal / p.z }));
    if (projected.every(p => p.x < -50) || projected.every(p => p.x > 1330) ||
      projected.every(p => p.y < -80) || projected.every(p => p.y > 850)) return;
    this.faces.push({ points: projected, depth: clipped.reduce((n, p) => n + p.z, 0) / clipped.length, fill, stroke, line });
  }
  box(center, width, height, depth, color, angle = 0, outline = INK) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const q = (x, y, z) => ({ x: center.x + x * c + z * s, y: center.y + y, z: center.z - x * s + z * c });
    const w = width / 2, d = depth / 2;
    const a = q(-w,0,-d), b = q(w,0,-d), cc = q(w,0,d), dd = q(-w,0,d);
    const e = q(-w,height,-d), f = q(w,height,-d), g = q(w,height,d), h = q(-w,height,d);
    this.polygon([a,b,f,e], shade(color,.64), outline);
    this.polygon([b,cc,g,f], shade(color,.78), outline);
    this.polygon([cc,dd,h,g], shade(color,.86), outline);
    this.polygon([dd,a,e,h], shade(color,.72), outline);
    this.polygon([e,f,g,h], shade(color,1.18), outline);
  }
  cylinder(center, radius, height, color, sides = 10) {
    const bottom = [], top = [];
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2;
      bottom.push({ x: center.x + Math.sin(a) * radius, y: center.y, z: center.z + Math.cos(a) * radius });
      top.push({ ...bottom[i], y: center.y + height });
    }
    for (let i = 0; i < sides; i++) this.polygon([bottom[i],bottom[(i+1)%sides],top[(i+1)%sides],top[i]], shade(color,.62 + i / sides * .32));
    this.polygon(top, shade(color,1.18));
  }
  beam(a, b, width, color) {
    const dx = b.x-a.x, dz = b.z-a.z, mag = Math.hypot(dx,dz) || 1;
    const nx = -dz/mag*width/2, nz = dx/mag*width/2;
    this.polygon([{x:a.x+nx,y:a.y,z:a.z+nz},{x:b.x+nx,y:b.y,z:b.z+nz},
      {x:b.x-nx,y:b.y,z:b.z-nz},{x:a.x-nx,y:a.y,z:a.z-nz}], color);
    this.polygon([{...a,y:a.y-width/2},{...b,y:b.y-width/2},{...b,y:b.y+width/2},{...a,y:a.y+width/2}], color);
  }
  flatDisc(point, rx, rz, fill, stroke = null) {
    const points = [];
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      points.push({ x: point.x+Math.cos(a)*rx, y: point.y, z: point.z+Math.sin(a)*rz });
    }
    this.polygon(points,fill,stroke);
  }
  label(point, text, options = {}) {
    const p = this.project(point);
    if (p && p.z < 550) this.labels.push({ ...p, text, ...options });
  }
  // Extrude an x/y silhouette. Cargo is not a box with a symbol painted on it.
  silhouette(q, outline, depth, color) {
    const front = outline.map(([x,y]) => q(x,y,-depth/2));
    const back = outline.map(([x,y]) => q(x,y,depth/2));
    this.polygon(back,shade(color,.80),INK,1.7);
    for (let i=0;i<front.length;i++) {
      const j=(i+1)%front.length;
      this.polygon([front[i],back[i],back[j],front[j]],shade(color,outline[j][1]>outline[i][1] ? .70 : 1.18),INK,1.5);
    }
    this.polygon(front,color,INK,2);
  }
  sky(state) {
    const ctx = this.ctx, weather = state.weather || WEATHERS[0];
    const horizon = this.camera.horizon - Math.tan(this.camera.pitch)*this.camera.focal;
    const gradient = ctx.createLinearGradient(0,0,0,horizon+50);
    gradient.addColorStop(0,weather.sky[0]); gradient.addColorStop(1,weather.sky[1]);
    ctx.fillStyle=gradient; ctx.fillRect(0,0,1280,800);
    ctx.fillStyle='#fae6ac'; ctx.beginPath(); ctx.arc(1050,Math.max(110,horizon-120),37,0,Math.PI*2); ctx.fill();
    for (let i=0;i<9;i++) {
      const x=(i*193+70)%1380, y=65+(i*47)%130;
      ctx.fillStyle='#f8edcf';
      ctx.beginPath();
      ctx.ellipse(x,y,52+i%3*12,12,0,0,Math.PI*2);
      ctx.ellipse(x+28,y-9,28,15,0,0,Math.PI*2);
      ctx.ellipse(x-17,y-5,30,15,0,0,Math.PI*2); ctx.fill();
    }
    for (let layer=0;layer<3;layer++) {
      ctx.beginPath(); ctx.moveTo(0,horizon+20);
      for (let x=0;x<=1280;x+=32) ctx.lineTo(x,horizon-28+layer*12+Math.sin(x*.009+layer)*19+Math.sin(x*.023)*8);
      ctx.lineTo(1280,horizon+55); ctx.lineTo(0,horizon+55);
      ctx.fillStyle=['#85aaa3','#68978e','#4e837e'][layer]; ctx.fill();
    }
    const sea=ctx.createLinearGradient(0,horizon,0,800);
    sea.addColorStop(0,weather.sea); sea.addColorStop(1,'#145665');
    ctx.fillStyle=sea; ctx.fillRect(0,horizon+15,1280,800);
    ctx.strokeStyle='#8bc2b1'; ctx.lineWidth=1;
    for (let i=0;i<145;i++) {
      const y=horizon+20+(i*37)%(800-horizon), x=(i*173+Math.sin(this.clock*.5+i)*12)%1280;
      ctx.beginPath(); ctx.moveTo(x,y);ctx.lineTo(x+6+i%5*11,y);ctx.stroke();
    }
    ctx.strokeStyle=INK; ctx.lineWidth=1.7;
    for (let i=0;i<10;i++) {
      const x=90+i*119,y=horizon-58+Math.sin(i*2)*32;
      ctx.beginPath();ctx.moveTo(x-7,y+2);ctx.quadraticCurveTo(x-3,y-4,x,y+1);ctx.quadraticCurveTo(x+3,y-4,x+7,y+2);ctx.stroke();
    }
  }
  road(state) {
    const track=state.track, start=Math.floor(state.player.distance/8)*8-48;
    for (let distance=start;distance<start+620;distance+=8) {
      const a=track.at(distance),b=track.at(distance+8),half=track.width/2;
      const edge=(p,lane,y=0)=>({x:p.x+p.nx*lane,y:p.y+y,z:p.z+p.nz*lane});
      const wet=isFlooded(track,distance,state.player.lap,state.tide);
      const alternate=Math.floor(distance/8)%2===0;
      this.polygon([edge(a,-half-10,-.35),edge(a,half+10,-.35),edge(b,half+10,-.35),edge(b,-half-10,-.35)],alternate?'#bdaf86':'#b6a782',null);
      const color=wet?(alternate?'#40828f':'#478b95'):(alternate?track.surface.color:shade(track.surface.color,.97));
      this.polygon([edge(a,-half),edge(a,half),edge(b,half),edge(b,-half)],color,null);
      for (const side of [-1,1]) {
        this.polygon([edge(a,side*half,.05),edge(a,side*(half+1.3),.05),edge(b,side*(half+1.3),.05),edge(b,side*half,.05)],alternate?RED:CREAM,INK,.6);
        this.polygon([edge(a,side*(half-.5),.07),edge(a,side*(half-.3),.07),edge(b,side*(half-.3),.07),edge(b,side*(half-.5),.07)],CREAM,null);
        this.polygon([edge(a,side*(half+9.5),-.3),edge(b,side*(half+9.5),-.3),edge(b,side*(half+9.5),-4),edge(a,side*(half+9.5),-4)],'#718b80');
      }
      if (Math.floor(distance/8)%3===0) this.polygon([edge(a,-.13,.06),edge(a,.13,.06),edge(b,.13,.06),edge(b,-.13,.06)],'#dacfae',null);
      for (const lane of [-9,-5,3,8]) {
        const p=track.at(distance+2,lane),q=track.at(distance+5.5,lane+.12);
        this.beam({...p,y:p.y+.08},{...q,y:q.y+.08},wet?.12:.035,wet?'#91c9c7':shade(track.surface.color,1.08));
      }
      if (track.circuit.surface>=4) this.beam(edge(a,-half,.07),edge(a,half,.07),.10,'#40545a');
      if (Math.floor(distance/8)%3===0) for (const side of [-1,1]) {
        const p=edge(a,side*(half+6)),next=track.at(distance+24,side*(half+6));
        this.cylinder(p,.4,1.7,'#244f59',6);
        this.cylinder({...p,y:p.y+1.7},.5,.3,'#e6bb5c',6);
        this.beam({...p,y:p.y+1.1},{...next,y:next.y+1.1},.11,'#ead7a3');
      }
    }
    for (let i=0;i<state.karts.length;i++) {
      const d=-Math.floor(i/2)*8-10,lane=i%2?4:-4,p=track.at(d,lane),q=track.at(d+5,lane);
      const point=(o,offset)=>({x:o.x+o.nx*offset,y:o.y+.10,z:o.z+o.nz*offset});
      this.beam(point(p,-2),point(q,-2),.13,CREAM); this.beam(point(p,2),point(q,2),.13,CREAM);this.beam(point(q,-2),point(q,2),.13,CREAM);
    }
    const nearestStart=Math.round(state.player.distance/track.length)*track.length;
    if (Math.abs(nearestStart-state.player.distance)<420) this.gantry(state,nearestStart);
  }
  gantry(state,distance) {
    const track=state.track,p=track.at(distance),angle=Math.atan2(p.tx,p.tz);
    this.box(track.at(distance,-track.width/2-2),1.3,13,1.8,'#c09a54',angle);
    this.box(track.at(distance,track.width/2+2),1.3,13,1.8,'#c09a54',angle);
    this.box({...p,y:p.y+10.5},track.width+5,3.2,1,'#234c56',angle);
    for (let i=0;i<14;i++) for (let j=0;j<2;j++) {
      const tile=track.at(distance-.6,-track.width/2+i*track.width/14+.8);
      this.box({...tile,y:p.y+10.7+j*1.2},track.width/14,1.2,.2,(i+j)%2?INK:CREAM,angle,null);
    }
    this.label({...p,y:p.y+15},'BALLAST / GRAND PRIX',{color:CREAM,bg:INK,size:22});
    for (let lane=-12;lane<12;lane+=2) for (let d=0;d<4;d+=2) {
      const a=track.at(distance+d,lane),b=track.at(distance+d+2,lane);
      this.polygon([{x:a.x,y:a.y+.12,z:a.z},{x:a.x+a.nx*2,y:a.y+.12,z:a.z+a.nz*2},
        {x:b.x+b.nx*2,y:b.y+.12,z:b.z+b.nz*2},{x:b.x,y:b.y+.12,z:b.z}],(lane/2+d/2)%2?CREAM:INK,null);
    }
  }
  lighthouse(p,scale=1) {
    const q=y=>({...p,y:p.y+y*scale});
    this.cylinder(p,7*scale,3*scale,'#bbac83');
    this.cylinder(q(3),4.3*scale,25*scale,CREAM);
    for (const y of [8,17]) this.cylinder(q(y),4.4*scale,3.4*scale,RED);
    this.cylinder(q(27),5*scale,1.2*scale,INK);
    this.cylinder(q(28),3.6*scale,5*scale,'#f3ca66');
    for (let i=0;i<6;i++) {
      const a=i/6*Math.PI*2;
      this.beam({x:p.x+Math.sin(a)*3.7*scale,y:p.y+28*scale,z:p.z+Math.cos(a)*3.7*scale},
        {x:p.x+Math.sin(a)*3.7*scale,y:p.y+33*scale,z:p.z+Math.cos(a)*3.7*scale},.2*scale,INK);
    }
    this.cylinder(q(33),5*scale,1.2*scale,RED);
    for(let i=0;i<8;i++) {
      const a=i/8*Math.PI*2,b=(i+1)/8*Math.PI*2;
      this.polygon([{x:p.x+Math.sin(a)*5*scale,y:p.y+34*scale,z:p.z+Math.cos(a)*5*scale},
        {x:p.x+Math.sin(b)*5*scale,y:p.y+34*scale,z:p.z+Math.cos(b)*5*scale},q(39)],i%2?RED:'#b75442');
    }
  }
  crane(p,angle) {
    const q=(x,y,z=0)=>({x:p.x+Math.cos(angle)*x+Math.sin(angle)*z,y:p.y+y,z:p.z-Math.sin(angle)*x+Math.cos(angle)*z});
    this.box(p,8,3,8,'#b99758',angle);
    this.beam(q(-3,2),q(-1.5,36),1.6,'#d4a84d');this.beam(q(3,2),q(1.5,36),1.6,'#d4a84d');
    for(let i=3;i<32;i+=5) {this.beam(q(-2.5,i),q(2.5,i+5),.4,'#9f7539');this.beam(q(2.5,i),q(-2.5,i+5),.4,'#9f7539');}
    this.beam(q(-13,33),q(27,36),1.6,'#e2b75b');this.beam(q(-13,36),q(27,39),1.1,'#e2b75b');
    for(let i=-12;i<25;i+=5) this.beam(q(i,33.5),q(i+5,38),.4,'#8b6e3b');
    this.box(q(-9,30),7,5,5,'#485b5b',angle);this.box(q(1,27),7,5,5,'#e5c16c',angle);
    this.beam(q(24,36),q(24,12),.14,INK);this.box(q(24,8),5,4,4,'#bd7850',angle);
    this.beam(q(21.5,8),q(26.5,12),.16,CREAM);this.beam(q(26.5,8),q(21.5,12),.16,CREAM);
  }
  warehouse(p,angle,index) {
    const width=17+index%3*4,depth=15,height=10+index%4*2,color=['#c7b780','#d6bd87','#b78a68','#a3b4a1'][index%4];
    const c=Math.cos(angle),s=Math.sin(angle),q=(x,y,z)=>({x:p.x+x*c+z*s,y:p.y+y,z:p.z-x*s+z*c});
    this.box(p,width,height,depth,color,angle);
    for (const side of [-1,1]) {
      this.polygon([q(-width/2,height,side*depth/2),q(0,height+5,side*depth/2),q(width/2,height,side*depth/2)],'#ac7054');
      this.polygon([q(side*width/2,height,-depth/2),q(0,height+5,-depth/2),q(0,height+5,depth/2),q(side*width/2,height,depth/2)],side<0?'#586368':'#71817e');
      for(let j=-1;j<=1;j++) {
        this.box(q(j*width/3.5,5,side*(depth/2+.1)),2.4,3.4,.2,'#f0cb79',angle);
        this.beam(q(j*width/3.5,5,side*(depth/2+.23)),q(j*width/3.5,8.4,side*(depth/2+.23)),.12,INK);
      }
    }
    this.box(q(0,0,-depth/2-.2),4,4,.3,'#345660',angle);
    if(index%3===0) this.label(q(0,height+1,-depth/2-.2),['SALT & SONS','CUSTOMS','OLD QUAY'][Math.floor(index/3)%3],{size:12,color:CREAM,bg:INK});
  }
  boat(p,angle,index) {
    const c=Math.cos(angle),s=Math.sin(angle),q=(x,y,z)=>({x:p.x+x*c+z*s,y:p.y+y,z:p.z-x*s+z*c});
    const top=[q(-4,1,-9),q(4,1,-9),q(4,1,5),q(0,1,12),q(-4,1,5)],bottom=q(0,-3,0);
    for(let i=0;i<top.length;i++) this.polygon([top[i],top[(i+1)%top.length],bottom],i%2?'#973f37':'#315766');
    this.polygon(top,'#cbb98c');this.box(q(0,1,-3),5,4,5,CREAM,angle);this.box(q(0,5,-3),5.6,.7,5.6,'#304f56',angle);
    this.beam(q(0,2,3),q(0,23,3),.4,INK);this.beam(q(-7,18,3),q(7,18,3),.25,INK);
    this.polygon([q(.2,21,3),q(.2,6,3),q(8,6,3)],CREAM);
    this.polygon([q(-.2,19,3),q(-.2,7,3),q(-6,7,3)],index%2?RED:'#d7c89e');
    this.beam(q(-4,1,-9),q(0,22,3),.1,'#dccba3');
    this.label(q(0,1,-10),['LARK','MAE','BRINE'][index%3],{size:10,color:CREAM});
  }
  grandstand(p,angle,index) {
    const c=Math.cos(angle),s=Math.sin(angle),q=(x,y,z)=>({x:p.x+x*c+z*s,y:p.y+y,z:p.z-x*s+z*c});
    for(let row=0;row<3;row++) {
      this.box(q(0,row*1.8,row*2),24,1.7,2.4,'#b28e60',angle);
      for(let j=0;j<15;j++) {
        const person=q(-11+j*1.55,2+row*1.8,row*2);
        this.box(person,.65,.9,.65,[RED,TEAL,'#d5ad50','#dce0ba'][wrap(j+row+index,4)],angle);
        this.billboardParticle({...person,y:person.y+1.2},.34,'#e8bd85');
      }
    }
    for(const x of [-12,12]) this.box(q(x,0,2),.35,10,.35,INK,angle);
    this.box(q(0,9,2),26,.6,9,RED,angle);
    for(let j=0;j<12;j++) this.polygon([q(-12+j*2,8.5,-2.6),q(-10+j*2,8.5,-2.6),q(-11+j*2,6.8,-2.6)],j%2?CREAM:TEAL);
  }
  scenery(state) {
    const track=state.track,base=Math.floor(state.player.distance/24)*24;
    for(let i=-2;i<24;i++) {
      const d=base+i*24,index=wrap(Math.floor(d/24),100);
      const center=track.at(d),angle=Math.atan2(center.tx,center.tz);
      // Both banks are populated, not one randomly selected object every 32m.
      for(const side of [-1,1]) {
        const p=track.at(d,side*(track.width/2+29));
        if((index+(side>0?1:0))%4!==2) this.warehouse(p,angle,index+(side>0?3:0));
        else if(side<0) this.grandstand(track.at(d,side*(track.width/2+18)),angle,index);
        else this.boat({...track.at(d,side*47),y:-3},angle+.15,index);
        const flag=track.at(d+8,side*(track.width/2+4));
        this.beam(flag,{...flag,y:flag.y+6.5},.12,INK);
        const q=(x,y,z)=>({x:flag.x+center.nx*x+center.tx*z,y:flag.y+y,z:flag.z+center.nz*x+center.tz*z});
        this.polygon([q(0,6.5,0),q(0,4.6,0),q(side*2.7,5.1,Math.sin(this.clock*3+i)*.6)],index%2?RED:'#e7bd55');
        if(index%3===0) {
          const crate=track.at(d+9,side*(track.width/2+13));
          this.box(crate,2.7,2.6,2.7,'#b68e52',angle);
          this.box({...crate,y:crate.y+2.6},2.3,2.1,2.3,'#c7a365',angle);
          this.cylinder(track.at(d+13,side*(track.width/2+14)),1.1,2.5,'#ab734a');
        }
      }
      if(index%5===0) this.crane(track.at(d+8,52),angle);
      if(index%9===2) this.lighthouse(track.at(d,-65),.85);
      if(index%4===1) this.boat({...track.at(d+8,-55),y:-3},angle,index);
    }
    const landmarkD=track.length*.38;
    this.lighthouse(track.at(landmarkD+120,-62),1.3);
    this.crane(track.at(landmarkD+105,52),Math.atan2(track.at(landmarkD).tx,track.at(landmarkD).tz));
    const corner=cornerAt(track,state.player.distance+70),sign=track.at(state.player.distance+75,-track.width/2-7);
    this.box(sign,.4,6,.4,'#254d56');
    this.label({...sign,y:sign.y+7},`T${corner.number} / ${corner.name.toUpperCase()}`,{size:18,bg:'#f0deb0',color:INK});
  }
  cargo(p,item,angle,scale=1) {
    const c=Math.cos(angle),s=Math.sin(angle);
    const q=(x,y,z=0)=>({x:p.x+(x*c+z*s)*scale,y:p.y+y*scale,z:p.z+(-x*s+z*c)*scale});
    const ring=(cx,cy,r,thickness,z=0)=>{
      for(let i=0;i<12;i++) {
        const a=i/12*Math.PI*2,b=(i+1)/12*Math.PI*2;
        this.polygon([q(cx+Math.cos(a)*r,cy+Math.sin(a)*r,z),q(cx+Math.cos(b)*r,cy+Math.sin(b)*r,z),
          q(cx+Math.cos(b)*(r-thickness),cy+Math.sin(b)*(r-thickness),z-.06),q(cx+Math.cos(a)*(r-thickness),cy+Math.sin(a)*(r-thickness),z-.06)],'#b5c7c4',INK,1.1);
      }
    };
    switch(item.id) {
      case 'anchor':
        // Broad upward-pointing flukes, crown, stock, shank and open eye.
        this.silhouette(q,[[-.22,3.9],[.22,3.9],[.22,2.9],[1.25,2.9],[1.25,2.5],[.22,2.5],[.22,.55],
          [1.15,1.04],[1.55,1.65],[1.05,1.55],[1.8,2.25],[2.03,1.22],[1.7,1.44],[1.45,.58],[0,-.15],
          [-1.45,.58],[-1.7,1.44],[-2.03,1.22],[-1.8,2.25],[-1.05,1.55],[-1.55,1.65],[-1.15,1.04],[-.22,.55],[-.22,2.5],[-1.25,2.5],[-1.25,2.9],[-.22,2.9]],.38,'#9baeb0');
        ring(0,4.12,.46,.17,-.03);
        this.beam(q(-.08,.6,-.22),q(-.08,3.65,-.22),.07*scale,'#e3d195');
        break;
      case 'ball': {
        // Latitude rings build a round iron cannonball instead of a cylinder.
        const radius=1.5,rings=[];
        for(let j=0;j<=8;j++) {
          const a=j/8*Math.PI;
          const row=[];
          for(let i=0;i<12;i++) {const b=i/12*Math.PI*2;row.push(q(Math.sin(a)*Math.cos(b)*radius,1.5+Math.cos(a)*radius,Math.sin(a)*Math.sin(b)*radius));}
          rings.push(row);
        }
        for(let j=0;j<8;j++) for(let i=0;i<12;i++) this.polygon([rings[j][i],rings[j][(i+1)%12],rings[j+1][(i+1)%12],rings[j+1][i]],shade('#536b73',1.15-j*.075),INK,.6);
        break;
      }
      case 'chain':
        for(let i=0;i<7;i++) ring(Math.sin(i*2.1)*.8,.55+i*.26,.78,.25,-.15-Math.cos(i*2.1)*.35);
        break;
      case 'oil':
      case 'keg':
        this.cylinder(p,1.2*scale,2.9*scale,item.id==='oil'?'#bc724b':'#a97b43');
        for(const h of [.25,2.35]) this.cylinder(q(0,h),1.24*scale,.24*scale,'#3c5861');
        this.cylinder(q(0,2.9),.30*scale,.16*scale,'#d6ba6d');
        if(item.id==='keg') {this.beam(q(0,3.05),q(.65,3.65),.17*scale,'#d9b763');this.billboardParticle(q(.65,3.65),.14,'#fbd16c');}
        else this.silhouette((x,y,z)=>q(x,y,z-1.2),[[-.45,1.1],[0,2],[.45,1.1],[0,.7]],.05,'#f2dfb2');
        break;
      case 'shot':
        this.silhouette(q,[[-.6,2.7],[.6,2.7],[.4,2.2],[1.2,1.25],[1.3,.4],[.9,0],[-.9,0],[-1.3,.4],[-1.2,1.25],[-.4,2.2]],1.4,'#c8b57d');
        this.beam(q(-.6,2.3,-.8),q(.6,2.3,-.8),.17*scale,'#775f3c');
        break;
      case 'buoy':
        this.cylinder(p,1.5*scale,.4*scale,'#d5b66c');
        this.silhouette(q,[[-1.3,.4],[1.3,.4],[.35,2.7],[-.35,2.7]],.9,'#e36a43');
        this.beam(q(-.85,1.15,-.5),q(.85,1.15,-.5),.25*scale,CREAM);
        this.beam(q(0,2.7),q(0,3.6),.12*scale,INK);
        this.polygon([q(0,3.6),q(0,3),q(1,3.4)],RED);
        break;
      case 'anvil':
        this.silhouette(q,[[-1.5,0],[1.5,0],[.75,.6],[.6,1.4],[1.5,1.7],[2.1,2.4],[-2,2.4],[-1.6,1.7],[-.6,1.4],[-.75,.6]],1.5,'#79959c');
        break;
    }
  }
  wheel(q,x,z,radius,steer,spin) {
    const c=Math.cos(steer),s=Math.sin(steer),w=.49;
    const t=(ax,y,dz)=>q(x+ax*c+dz*s,radius+y,z-ax*s+dz*c);
    const rings=[[],[]];
    for(let j=0;j<2;j++) for(let i=0;i<12;i++) {
      const a=i/12*Math.PI*2;
      rings[j].push(t(j?w:-w,Math.sin(a)*radius,Math.cos(a)*radius));
    }
    for(let i=0;i<12;i++) this.polygon([rings[0][i],rings[1][i],rings[1][(i+1)%12],rings[0][(i+1)%12]],i<6?'#31434a':'#1b2d35',INK,1.6);
    for(let j=0;j<2;j++) {
      this.polygon(rings[j],'#263943',INK,1.7);
      const hub=[];
      for(let i=0;i<10;i++) {const a=i/10*Math.PI*2;hub.push(t((j?w:-w)*1.03,Math.sin(a)*radius*.51,Math.cos(a)*radius*.51));}
      this.polygon(hub,'#c5c8b4',INK,1.2);
      this.beam(t((j?w:-w)*1.05,Math.sin(spin)*radius*.4,Math.cos(spin)*radius*.4),t((j?w:-w)*1.05,-Math.sin(spin)*radius*.4,-Math.cos(spin)*radius*.4),.1,'#637a7c');
    }
  }
  kart(state,kart) {
    const p=state.track.at(kart.distance,kart.lane);
    const angle=Math.atan2(p.tx,p.tz)+(kart.drifting?kart.laneVelocity*.035:kart.laneVelocity*.012)+(kart.spin>0?kart.spin*5:0);
    const c=Math.cos(angle),s=Math.sin(angle),bounce=Math.sin(kart.bounce*Math.PI/.85)*2;
    const q=(x,y,z)=>({x:p.x+x*c+z*s,y:p.y+y+bounce,z:p.z-x*s+z*c});
    this.flatDisc({...p,y:p.y+.12},2.8,3.6,'#243f43');
    this.flatDisc({...p,y:p.y+.13},2.25,2.8,'#1c333b');
    for(const z of [-1.95,1.8]) this.beam(q(-2.2,.8,z),q(2.2,.8,z),.3,'#879b96');
    for(const x of [-2,2]) for(const z of [-1.95,1.8]) this.wheel(q,x,z,z<0?.99:.73,z>0?clamp(kart.laneVelocity*.04,-.4,.4):0,kart.wheel);
    this.box(q(0,.65,-.1),3.3,.5,4.9,kart.spec.color,angle);
    // Tapered nose: wide at cockpit, narrow and low at the front bumper.
    const a=q(-1.1,1.45,.5),b=q(1.1,1.45,.5),cc=q(.62,.85,2.8),d=q(-.62,.85,2.8);
    this.polygon([a,b,cc,d],shade(kart.spec.color,1.2),INK,1.8);
    this.polygon([a,d,q(-.62,.6,2.8),q(-1.1,.65,.5)],shade(kart.spec.color,.7),INK,1.8);
    this.polygon([b,cc,q(.62,.6,2.8),q(1.1,.65,.5)],shade(kart.spec.color,.82),INK,1.8);
    this.polygon([d,cc,q(.62,.6,2.8),q(-.62,.6,2.8)],shade(kart.spec.color,.65),INK,1.8);
    for(const side of [-1,1]) {
      this.box(q(side*1.43,.9,-.15),.75,.65,2.6,kart.spec.color,angle);
      for(let j=0;j<3;j++) this.box(q(side*1.44,1.56,-.8+j*.36),.55,.04,.12,INK,angle);
      this.box(q(side*1.25,1.1,-2.15),.18,.8,.2,'#738d91',angle);
    }
    this.box(q(0,1.85,-2.35),3.9,.22,.9,kart.spec.color,angle);
    for(const side of [-1,1]) this.box(q(side*1.9,1.85,-2.35),.15,.6,1.1,kart.spec.color,angle);
    this.box(q(0,1.1,-.75),1.55,1.55,.55,'#233c45',angle);
    this.box(q(0,1.5,-.13),1.25,1.13,1,'#467b86',angle);
    this.cylinder(q(0,2.6,-.13),.83,1.12,kart.spec.color,12);
    this.cylinder(q(0,2.97,-.13),.85,.32,'#223b48',12);
    this.box(q(0,3.05,.64),1.2,.19,.18,'#a2dbd1',angle);
    this.box(q(0,3.72,-.13),.25,.06,1.25,CREAM,angle);
    for(const side of [-1,1]) this.beam(q(side*.55,2.4,.25),q(side*.65,1.95,1),.26,'#e7ca93');
    this.beam(q(-.7,2.05,1),q(.7,2.05,1),.18,INK);
    const flutter=Math.sin(this.clock*8+kart.id)*.45;
    this.polygon([q(-.3,2.5,-.6),q(.3,2.5,-.6),q(1+flutter,2.6,-3.2),q(.3+flutter,2.2,-3.9),q(-.1,2.2,-2)],kart.spec.scarf,INK,1.7);
    this.box(q(0,.85,2.85),3.4,.25,.4,'#bdc9ba',angle);
    this.box(q(0,.85,-2.9),3.8,.25,.4,'#bdc9ba',angle);
    if(kart.item) {
      this.box(q(0,1.35,-2),2.9,.22,1.3,'#856f47',angle);
      this.cargo(q(0,1.85,-2.15),kart.item,angle,1.02);
      // Lash the base, not the silhouette: the eye and flukes remain open.
      for(const side of [-1,1]) this.beam(q(side*1.5,1.5,-2.8),q(-side*.75,2.55,-2.6),.12,'#e8ca86');
    }
    this.box(q(1.1,1.05,-2.9),.45,.45,.8,'#738d91',angle);
    if(kart.boostTime>0) {
      this.polygon([q(-.65,1,-3),q(.65,1,-3),q(0,.8,-7-Math.sin(this.clock*30))],'#f5b449',RED);
      this.polygon([q(-.3,1.05,-3),q(.3,1.05,-3),q(0,1,-5)],'#fff1b9',null);
    }
    const wet=isFlooded(state.track,kart.distance,kart.lap,state.tide);
    if((wet||kart.drifting||kart.boostTime>0)&&kart.speed>1) for(let j=0;j<10;j++) {
      const age=(j*.13+this.clock*.9)%1,side=j%2?-1:1;
      this.billboardParticle(q(side*(2+age*.65),.25+age*.8,-2.8-age*5),wet?.045+age*.055:.07+age*.10,wet?'#b8e4df':'#d8cda8');
    }
    if(kart.id!==0) this.label(q(0,kart.item?6.8:4.8,0),`${kart.position.toString().padStart(2,'0')} ${kart.spec.name.split(' ')[0].toUpperCase()} · ${kart.item?`${kart.item.name.toUpperCase()} ${kart.item.kg}KG`:'LIGHT'}`,{size:13,bg:INK,color:CREAM});
  }
  billboardParticle(point,radius,fill) {
    const p=this.project(point);
    if(p) this.faces.push({depth:p.z,circle:{x:p.x,y:p.y,radius:Math.min(9,p.scale*radius)},fill});
  }
  boxes(state) {
    const length=state.track.length;
    for(const row of state.rows) {
      let distance=Math.floor(state.player.distance/length)*length+row.distance;
      if(distance<state.player.distance-25) distance+=length;
      if(distance-state.player.distance>500) continue;
      for(let i=0;i<row.lanes.length;i++) {
        const p=state.track.at(distance,row.lanes[i]),y=p.y+2.6+Math.sin(this.clock*2+i)*.45,angle=this.clock*.65+i*.3;
        this.flatDisc({...p,y:p.y+.2},2.3,2.3,'#c7af60');
        this.box({...p,y:y-.13},3.65,3.65,3.65,'#fff0a1',angle,'#f8db79');
        this.box({...p,y},3.3,3.3,3.3,'#dfae4b',angle);
        const c=Math.cos(angle),s=Math.sin(angle),q=(x,dy,z)=>({x:p.x+x*c+z*s,y:y+dy,z:p.z-x*s+z*c});
        for(const side of [-1,1]) {
          this.beam(q(-1.5,.15,side*1.68),q(1.5,.15,side*1.68),.13,CREAM);
          this.beam(q(-1.5,3.1,side*1.68),q(1.5,3.1,side*1.68),.13,CREAM);
          this.beam(q(-1.5,.15,side*1.68),q(-1.5,3.1,side*1.68),.13,CREAM);
          this.beam(q(1.5,.15,side*1.68),q(1.5,3.1,side*1.68),.13,CREAM);
        }
        this.label({...p,y:y+2.2},'⚓',{size:25,color:INK,raw:true});
      }
      const mid=state.track.at(distance);
      this.label({...mid,y:mid.y+8.6},'BALLAST / CARRY → BANK → DROP',{size:15,bg:'#e8bd5d',color:INK});
    }
    for(const obstacle of state.obstacles) {
      const p=state.track.at(obstacle.distance,obstacle.lane);
      if(obstacle.type==='oil') this.flatDisc({...p,y:p.y+.15},4,5,'#243d4c','#9a7994');
      else if(obstacle.type==='shot') this.flatDisc({...p,y:p.y+.15},4,5,'#e2d2a1');
      else if(obstacle.type==='keg') this.billboardParticle({...p,y:p.y+2},4*obstacle.life,'#efaf51');
      else this.cargo({...p,y:p.y+.2},obstacle.item,0);
      if(obstacle.type==='chain') {const behind=state.track.at(obstacle.distance-12,obstacle.lane);this.beam({...p,y:p.y+.2},{...behind,y:behind.y+.2},.25,'#b8c2b2');}
    }
  }
  flush() {
    const ctx=this.ctx;
    this.faces.sort((a,b)=>b.depth-a.depth);
    for(const face of this.faces) {
      ctx.beginPath();
      if(face.circle) {
        const c=face.circle;ctx.arc(c.x,c.y,Math.max(.1,c.radius),0,Math.PI*2);ctx.fillStyle=face.fill;ctx.fill();continue;
      }
      face.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=face.fill;ctx.fill();
      if(face.stroke) {ctx.strokeStyle=face.stroke;ctx.lineWidth=face.line||1;ctx.stroke();}
    }
    this.labels.sort((a,b)=>b.z-a.z);
    for(const label of this.labels) {
      const size=label.raw?clamp(label.scale*1.8,8,35):clamp(label.size*65/label.z,9,label.size);
      ctx.font=`800 ${size}px 'Trebuchet MS', sans-serif`;ctx.textAlign='center';
      const width=ctx.measureText(label.text).width+14;
      if(label.bg) {
        ctx.fillStyle=label.bg;ctx.fillRect(label.x-width/2,label.y-size,width,size+9);
        ctx.strokeStyle=INK;ctx.lineWidth=1;ctx.strokeRect(label.x-width/2,label.y-size,width,size+9);
      }
      ctx.fillStyle=label.color||CREAM;ctx.fillText(label.text,label.x,label.y);
    }
    ctx.textAlign='left';
  }
  draw(state,clock=0) {
    this.clock=clock;this.faces.length=0;this.labels.length=0;
    this.ctx.save();this.ctx.scale(this.canvas.width/1280,this.canvas.height/800);
    this.camera=this.cameraFor(state);this.sky(state);this.road(state);this.scenery(state);this.boxes(state);
    for(const kart of state.karts) this.kart(state,kart);
    this.flush();
    if(state.weatherIndex===2) {
      this.ctx.strokeStyle='#c2dddd88';
      for(let i=0;i<80;i++) {
        const x=(i*131+clock*130)%1280,y=(i*71+clock*380)%800;
        this.ctx.beginPath();this.ctx.moveTo(x,y);this.ctx.lineTo(x-5,y+16);this.ctx.stroke();
      }
    }
    this.ctx.restore();
  }
}

// Shared hand-drawn item pictograms for menus and inventory panels.
export function drawItemIcon(ctx,item,x,y,size=40) {
  ctx.save();ctx.translate(x,y);ctx.scale(size/40,size/40);
  ctx.strokeStyle=INK;ctx.fillStyle=item.color;ctx.lineWidth=3;ctx.lineJoin='round';
  const path=points=>{ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();};
  switch(item.id) {
    case 'anchor':
      ctx.beginPath();ctx.arc(0,-14,5,0,Math.PI*2);ctx.stroke();
      path([[0,-9],[0,17],[-14,7],[-14,0]]);path([[0,17],[14,7],[14,0]]);path([[-10,-5],[10,-5]]);break;
    case 'ball':
      ctx.beginPath();ctx.arc(0,1,15,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#a9c1bc';ctx.beginPath();ctx.arc(-5,-5,4,0,Math.PI*2);ctx.fill();break;
    case 'chain':
      for(let i=0;i<4;i++){ctx.beginPath();ctx.ellipse(-10+i*7,5-i*3,8,5,-.6,0,Math.PI*2);ctx.stroke();}break;
    case 'oil':
    case 'keg':
      ctx.fillRect(-13,-16,26,32);ctx.strokeRect(-13,-16,26,32);path([[-14,-8],[14,-8]]);path([[-14,9],[14,9]]);
      if(item.id==='keg')path([[1,-16],[4,-22],[8,-20]]);
      else{ctx.fillStyle=CREAM;ctx.font='bold 18px sans-serif';ctx.textAlign='center';ctx.fillText('O',0,6);}break;
    case 'shot':
      ctx.beginPath();ctx.moveTo(-8,-16);ctx.lineTo(8,-16);ctx.bezierCurveTo(4,-3,21,8,12,16);ctx.lineTo(-12,16);ctx.bezierCurveTo(-21,8,-4,-3,-8,-16);ctx.fill();ctx.stroke();path([[-8,-10],[8,-10]]);break;
    case 'buoy':
      ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(14,12);ctx.lineTo(-14,12);ctx.closePath();ctx.fill();ctx.stroke();path([[-17,15],[17,15]]);path([[-9,2],[9,2]]);break;
    case 'anvil':
      ctx.beginPath();ctx.moveTo(-18,-12);ctx.lineTo(18,-12);ctx.lineTo(13,-3);ctx.lineTo(5,0);ctx.lineTo(5,10);ctx.lineTo(13,14);ctx.lineTo(-12,14);ctx.lineTo(-5,9);ctx.lineTo(-5,0);ctx.lineTo(-15,-4);ctx.closePath();ctx.fill();ctx.stroke();break;
  }
  ctx.restore();
}
