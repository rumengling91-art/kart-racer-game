// SALTFLAT SHOWDOWN renderer: dusk sky, mesas, pseudo-3D road, vector karts.
'use strict';
function poly(ctx,x1,y1,x2,y2,x3,y3,x4,y4,color){
  ctx.fillStyle=color; ctx.beginPath();
  ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.lineTo(x3,y3); ctx.lineTo(x4,y4);
  ctx.closePath(); ctx.fill();
}
function project(p, camX, camY, camZ, W, H){
  p.camera.x = (p.world.x||0) - camX;
  p.camera.y = p.world.y - camY;
  p.camera.z = p.world.z - camZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W/2 + p.screen.scale * p.camera.x * W/2);
  p.screen.y = Math.round(H/2 - p.screen.scale * p.camera.y * H/2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W/2);
}
function drawSky(ctx,W,H,skyShift){
  const g = ctx.createLinearGradient(0,0,0,H*.62);
  g.addColorStop(0,'#2b1055'); g.addColorStop(.45,'#7597de');
  g.addColorStop(.75,'#ff9e6d'); g.addColorStop(1,'#ffd166');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  // low sun with heat bands
  const sx = W*.68 - skyShift*.4, sy = H*.40;
  ctx.fillStyle='#fff3b0'; ctx.beginPath(); ctx.arc(sx,sy,86,0,7); ctx.fill();
  ctx.fillStyle='rgba(255,158,109,.85)';
  for(let i=0;i<4;i++) ctx.fillRect(sx-90, sy+18+i*20, 180, 7);
  // mesa silhouettes, two parallax layers
  mesaLayer(ctx,W,H,.46, skyShift*.25, '#5b2a6e', 90);
  mesaLayer(ctx,W,H,.52, skyShift*.6, '#3d1d52', 130);
  // salt pan
  const g2 = ctx.createLinearGradient(0,H*.5,0,H);
  g2.addColorStop(0,'#e8c39e'); g2.addColorStop(1,'#c98a5e');
  ctx.fillStyle=g2; ctx.fillRect(0,H*.5,W,H*.5);
}
function mesaLayer(ctx,W,H,baseY,shift,color,h){
  ctx.fillStyle=color; ctx.beginPath(); ctx.moveTo(0,H*baseY);
  const off = ((shift % 640)+640)%640;
  for(let x=-640;x<W+640;x+=320){
    const px=x-off, v=Math.abs(Math.sin((x+shift)*.011)), peak=H*baseY - h*(0.45+0.65*v);
    const inset=50+70*v;
    ctx.lineTo(px+20,H*baseY); ctx.lineTo(px+inset,peak); ctx.lineTo(px+320-inset,peak); ctx.lineTo(px+300,H*baseY);
  }
  ctx.lineTo(W,H*baseY); ctx.closePath(); ctx.fill();
}
const ROAD_COLORS = {
  light:{road:'#4a4a52',salt:'#e6bd93',rumble:'#e63946',lane:'#f8f4ec'},
  dark:{road:'#43434b',salt:'#dcb184',rumble:'#f8f4ec',lane:null}
};
function drawSegment(ctx,W,x1,y1,w1,x2,y2,w2,color){
  const c = ROAD_COLORS[color];
  ctx.fillStyle=c.salt; ctx.fillRect(0,y2,W,y1-y2);
  const r1=w1/7, r2=w2/7, l1=w1/36, l2=w2/36;
  poly(ctx,x1-w1-r1,y1,x1-w1,y1,x2-w2,y2,x2-w2-r2,y2,c.rumble);
  poly(ctx,x1+w1+r1,y1,x1+w1,y1,x2+w2,y2,x2+w2+r2,y2,c.rumble);
  poly(ctx,x1-w1,y1,x1+w1,y1,x2+w2,y2,x2-w2,y2,c.road);
  if(c.lane){
    for(const f of [-1/3,1/3])
      poly(ctx,x1+w1*f-l1,y1,x1+w1*f+l1,y1,x2+w2*f+l2,y2,x2+w2*f-l2,y2,c.lane);
  }
}
function drawProp(ctx,type,x,y,scale){
  const s = scale;
  if(type==='cactus'){
    ctx.fillStyle='#1d7874';
    const w=26*s,h=150*s;
    ctx.fillRect(x-w/2,y-h,w,h);
    ctx.fillRect(x-w/2-34*s,y-h*.72,34*s,16*s); ctx.fillRect(x-w/2-34*s,y-h*.95,16*s,52*s);
    ctx.fillRect(x+w/2,y-h*.6,34*s,16*s); ctx.fillRect(x+w/2+18*s,y-h*.84,16*s,52*s);
    ctx.fillStyle='#ffd166'; ctx.beginPath(); ctx.arc(x,y-h-6*s,9*s,0,7); ctx.fill();
  } else if(type==='rock'){
    ctx.fillStyle='#8d6e63'; ctx.beginPath();
    ctx.moveTo(x-70*s,y); ctx.lineTo(x-34*s,y-64*s); ctx.lineTo(x+18*s,y-88*s);
    ctx.lineTo(x+72*s,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#a1887f'; ctx.beginPath();
    ctx.moveTo(x-34*s,y-64*s); ctx.lineTo(x+18*s,y-88*s); ctx.lineTo(x+30*s,y); ctx.lineTo(x-10*s,y);
    ctx.closePath(); ctx.fill();
  } else if(type==='sign'){
    ctx.fillStyle='#5d4037'; ctx.fillRect(x-5*s,y-110*s,10*s,110*s);
    ctx.fillStyle='#ffd166'; ctx.fillRect(x-62*s,y-168*s,124*s,62*s);
    ctx.strokeStyle='#3d1d52'; ctx.lineWidth=5*s; ctx.strokeRect(x-62*s,y-168*s,124*s,62*s);
    ctx.fillStyle='#3d1d52'; ctx.font=`900 ${30*s}px Verdana`; ctx.textAlign='center';
    ctx.fillText('GP',x,y-126*s);
  } else if(type==='mesa'){
    ctx.fillStyle='#7b3f61'; ctx.beginPath();
    ctx.moveTo(x-260*s,y); ctx.lineTo(x-150*s,y-190*s); ctx.lineTo(x+150*s,y-190*s);
    ctx.lineTo(x+260*s,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#93577a'; ctx.fillRect(x-150*s,y-190*s,300*s,26*s);
  }
}
function drawItemBox(ctx,x,y,scale,kind,t){
  const s=scale*(1+Math.sin(t*4+x)*0.05), w=92*s, h=92*s;
  ctx.save(); ctx.translate(x,y-h/2); ctx.rotate(Math.sin(t*2+x)*0.08);
  ctx.fillStyle= kind==='pepper' ? '#e63946' : '#00b4d8';
  ctx.strokeStyle='#fff'; ctx.lineWidth=7*s;
  ctx.beginPath(); ctx.roundRect(-w/2,-h/2,w,h,16*s); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#fff'; ctx.font=`900 ${58*s}px Verdana`; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(kind==='pepper'?'!':'~',0,4*s);
  ctx.restore();
}
// Rear-view kart: big body, fat wheels, helmet, spoiler, number plate.
function drawKart(ctx,x,y,scale,color,number,opts){
  opts=opts||{};
  const w=300*scale, h=190*scale;
  ctx.save(); ctx.translate(x,y);
  if(opts.lean) ctx.rotate(opts.lean);
  // shadow
  ctx.fillStyle='rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(0,6*scale,w*.56,26*scale,0,0,7); ctx.fill();
  // exhaust flames
  if(opts.boost){
    for(const fx of [-w*.22,w*.22]){
      const fl=(70+Math.sin(opts.t*40+fx)*26)*scale;
      const g=ctx.createLinearGradient(fx,0,fx,fl);
      g.addColorStop(0,'#fff3b0'); g.addColorStop(.5,'#ff7b33'); g.addColorStop(1,'rgba(230,57,70,0)');
      ctx.fillStyle=g; ctx.beginPath();
      ctx.moveTo(fx-20*scale,-14*scale); ctx.lineTo(fx+20*scale,-14*scale); ctx.lineTo(fx,fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // rear wheels
  ctx.fillStyle='#17171c';
  for(const wx of [-w*.5,w*.5]){
    ctx.beginPath(); ctx.roundRect(wx-42*scale,-96*scale,84*scale,96*scale,20*scale); ctx.fill();
    ctx.fillStyle='#3a3a44'; ctx.beginPath(); ctx.arc(wx,-48*scale,26*scale,0,7); ctx.fill();
    ctx.fillStyle='#17171c';
  }
  // body
  ctx.fillStyle=color;
  ctx.beginPath(); ctx.roundRect(-w*.42,-118*scale,w*.84,96*scale,34*scale); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.28)';
  ctx.beginPath(); ctx.roundRect(-w*.42,-118*scale,w*.84,30*scale,15*scale); ctx.fill();
  // seat + driver torso
  ctx.fillStyle='#22222b';
  ctx.beginPath(); ctx.roundRect(-52*scale,-168*scale,104*scale,72*scale,20*scale); ctx.fill();
  ctx.fillStyle=color;
  ctx.beginPath(); ctx.roundRect(-44*scale,-176*scale,88*scale,58*scale,24*scale); ctx.fill();
  // helmet
  ctx.fillStyle='#f8f4ec'; ctx.beginPath(); ctx.arc(0,-196*scale,44*scale,0,7); ctx.fill();
  ctx.fillStyle=color; ctx.beginPath(); ctx.arc(0,-196*scale,44*scale,Math.PI*1.05,Math.PI*1.95); ctx.fill();
  ctx.fillStyle='#17171c'; ctx.fillRect(-44*scale,-206*scale,88*scale,17*scale);
  // spoiler
  ctx.fillStyle='#17171c';
  ctx.fillRect(-w*.46,-158*scale,w*.92,20*scale);
  ctx.fillRect(-w*.30,-140*scale,16*scale,34*scale);
  ctx.fillRect(w*.30-16*scale,-140*scale,16*scale,34*scale);
  // number plate
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.roundRect(-40*scale,-104*scale,80*scale,62*scale,10*scale); ctx.fill();
  ctx.fillStyle='#17171c'; ctx.font=`900 ${46*scale}px Verdana`;
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(String(number),0,-72*scale);
  ctx.restore();
}
function drawGantry(ctx,x,y,w,scale,label){
  const top=y-330*scale;
  ctx.fillStyle='#22222b';
  ctx.fillRect(x-w-26*scale,top,34*scale,y-top);
  ctx.fillRect(x+w-8*scale,top,34*scale,y-top);
  // checker band
  const bw=(w*2+60*scale)/16, bh=44*scale;
  for(let i=0;i<16;i++) for(let j=0;j<2;j++){
    ctx.fillStyle=(i+j)%2?'#17171c':'#fff';
    ctx.fillRect(x-w-30*scale+i*bw, top+j*bh, bw+1, bh);
  }
  ctx.fillStyle='#e63946'; ctx.fillRect(x-w-30*scale,top+2*bh,w*2+60*scale,58*scale);
  ctx.fillStyle='#fff'; ctx.font=`900 ${40*scale}px Verdana`; ctx.textAlign='center';
  ctx.fillText(label,x,top+2*bh+42*scale);
}
