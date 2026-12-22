// SALTFLAT SHOWDOWN — draft rivals for speed, but every draft heats the
// engine: lift off to vent or cook it and spin. Pepper boosts (more heat),
// coolant dumps heat. 3 laps, 8 karts, first across the line wins.
'use strict';
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const W = cv.width, H = cv.height;
const {segs, trackLen} = buildTrack();
const PLAYER_Z = CAM_H * CAM_DEPTH;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const S = {
  position:0, playerX:0, speed:0, lap:1, heat:0, item:null, boostT:0,
  spinT:0, bumpT:0, draft:false, started:false, finished:false, msgT:0, skyShift:0,
  total:0, time:0, countdown: SHOT ? 0 : 3.2
};
const rivals = RIVAL_NAMES.map((name,i)=>({
  name, color:KART_COLORS[i+1], number:i+2,
  offset:[-.55,.55,-.3,.3,-.6,.6,0][i],
  dist: 900 + i*650,               // grid stagger ahead of the player
  pace: .86 + i*.018, wobble: i*1.7
}));
const keys = {};
let paused = false, heatWarned = false;
addEventListener('keydown',e=>{ keys[e.key.toLowerCase()]=true;
  Sound.unlock();
  if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase())) e.preventDefault();
  if(e.key===' ') useItem();
  if(e.key.toLowerCase()==='m') flash(Sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
  if(e.key.toLowerCase()==='p' && !SHOT){
    paused = !paused;
    Sound.pauseBlip(!paused);
    if(paused){ Sound.silence(); document.getElementById('msg').textContent='PAUSED — P TO RESUME'; }
    else document.getElementById('msg').textContent='';
  }
  if(e.key.toLowerCase()==='r' && !SHOT) restartRace();
});
// Full reset back to the grid: same rivals, fresh heat, new countdown.
function restartRace(){
  S.position=0; S.playerX=0; S.speed=0; S.lap=1; S.heat=0; S.item=null;
  S.boostT=0; S.spinT=0; S.bumpT=0; S.draft=false; S.started=false;
  S.finished=false; S.msgT=0; S.skyShift=0; S.total=0; S.time=0;
  S.countdown=3.2; paused=false; heatWarned=false;
  rivals.forEach((r,i)=>{
    r.offset=[-.55,.55,-.3,.3,-.6,.6,0][i];
    r.dist=900+i*650;
  });
  for(const s of segs) for(const it of s.items) it.taken=false;
  document.getElementById('msg').textContent='';
}
addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });

function segAt(z){ return segs[Math.floor(z/SEG_LEN)%segs.length]; }
function wrap(z){ return ((z % trackLen)+trackLen)%trackLen; }
function playerSeg(){ return segAt(S.position+PLAYER_Z); }
function racePos(){
  let p=1; for(const r of rivals) if(r.dist > S.total) p++;
  return p;
}
function useItem(){
  if(!S.item || S.finished) return;
  if(S.item==='pepper'){
    S.boostT=2.2; S.heat=Math.min(100,S.heat+26);
    flash('PEPPER BOOST!'); Sound.pepperBoost();
  } else {
    S.heat=Math.max(0,S.heat-55);
    flash('COOLANT — HEAT DUMPED'); Sound.coolantVent();
  }
  S.item=null;
}
function flash(t){ document.getElementById('msg').textContent=t; S.msgT=1.4; }

function update(dt){
  if(paused) return;
  S.time += dt;
  if(S.msgT>0){ S.msgT-=dt; if(S.msgT<=0) document.getElementById('msg').textContent=''; }
  if(S.countdown>0){
    S.countdown-=dt;
    document.getElementById('msg').textContent =
      S.countdown>2.2?'3':S.countdown>1.2?'2':S.countdown>.2?'1':'GO!';
    Sound.countdownBeep(S.countdown);
    if(S.countdown<=0){ S.started=true; S.msgT=.8; Sound.go(); }
    return;
  }
  const seg = playerSeg();
  const speedPct = S.speed/MAX_SPEED;
  const dx = dt*2.2*speedPct;
  const startPos = S.position;
  const steer = (keys['arrowleft']||keys['a']?-1:0)+(keys['arrowright']||keys['d']?1:0);
  S.playerX += steer*dx;
  S.playerX -= dx*speedPct*seg.curve*CENTRIFUGAL;
  S.skyShift += seg.curve*speedPct*dt*60;

  // draft: a rival just ahead in the same lane pulls you faster — and hot
  S.draft=false;
  for(const r of rivals){
    const dz = r.dist - S.total;
    if(dz>500 && dz<2100 && Math.abs(r.offset-S.playerX)<.38 && S.speed>MAX_SPEED*.35) S.draft=true;
  }
  const topSpeed = MAX_SPEED*(S.boostT>0?1.28:S.draft?1.14:1);
  const gas = keys['arrowup']||keys['w'], brake = keys['arrowdown']||keys['s'];
  if(S.spinT>0){
    S.spinT-=dt; S.speed=Math.max(MAX_SPEED*.18,S.speed-MAX_SPEED*dt*.8);
  } else if(gas){
    S.speed += MAX_SPEED*dt*(S.draft?.34:.24);
  } else if(brake){
    S.speed -= MAX_SPEED*dt*.9;
  } else {
    S.speed -= MAX_SPEED*dt*.16;               // lifting off vents heat
  }
  if(S.boostT>0) S.boostT-=dt;
  if(S.bumpT>0) S.bumpT-=dt;
  // heat economy: draft + boost cook it, lifting/braking vents it
  if(S.draft && gas) S.heat += dt*17;
  if(S.boostT>0) S.heat += dt*11;
  if(!gas) S.heat -= dt*(brake?26:15);
  else if(!S.draft && S.boostT<=0) S.heat -= dt*4;
  S.heat = Math.max(0,Math.min(100,S.heat));
  if(S.heat>=82 && !heatWarned){ heatWarned=true; Sound.heatWarning(); }
  if(S.heat<64) heatWarned=false;
  if(S.heat>=100 && S.spinT<=0){
    S.spinT=1.6; S.heat=55; heatWarned=false;
    flash('OVERHEATED — SPIN!'); Sound.overheatSpin();
  }
  Sound.drive(S.speed/MAX_SPEED, S.heat, S.draft, S.boostT>0, S.spinT>0);

  // off-road drag
  if(Math.abs(S.playerX)>1 && S.speed>MAX_SPEED*.40)
    S.speed -= MAX_SPEED*dt*.75;
  S.playerX = Math.max(-2.4,Math.min(2.4,S.playerX));
  S.speed = Math.max(0,Math.min(topSpeed,S.speed));

  S.position = wrap(S.position + S.speed*dt);
  S.total += S.speed*dt;
  if(S.position < startPos && S.speed>0){       // crossed start/finish
    S.lap++;
    for(const s of segs) for(const it of s.items) it.taken=false;
    if(S.lap>3 && !S.finished){
      S.finished=true;
      flash(racePos()===1 ? 'YOU WIN!' : 'FINISH — P'+racePos());
      Sound.finishFanfare(racePos()===1);
    } else {
      flash(S.lap===3 ? 'FINAL LAP!' : 'LAP '+S.lap+'/3');
      Sound.lapBell(S.lap===3);
    }
  }
  // rivals: pace with rubber-banding so the pack stays fightable
  for(const r of rivals){
    const gap = r.dist - S.total;
    const band = gap>9000?.94:gap<-9000?1.05:1;
    r.dist += MAX_SPEED*r.pace*band*dt*(S.started?1:0);
    r.offset += Math.sin(S.time*.7+r.wobble)*dt*.22;
    r.offset = Math.max(-.75,Math.min(.75,r.offset));
    // bump: shove + speed loss
    const dz=r.dist-S.total;
    if(Math.abs(dz)<420 && Math.abs(r.offset-S.playerX)<.42 && S.speed>0 && S.bumpT<=0){
      S.bumpT=1.2; S.speed*=0.62; S.playerX += (S.playerX<r.offset?-1:1)*.45;
      S.heat=Math.min(100,S.heat+8); flash('BUMP!'); Sound.bump();
    }
  }
  // item pickup
  const ps = playerSeg();
  for(const it of ps.items){
    if(!it.taken && Math.abs(it.offset-S.playerX)<.45 && !S.item){
      it.taken=true; S.item=it.kind;
      flash(it.kind==='pepper'?'PEPPER! SPACE = BOOST':'COOLANT! SPACE = VENT');
      Sound.pickup(it.kind);
    }
  }
}

function render(){
  const base = segAt(S.position);
  const basePct = (S.position%SEG_LEN)/SEG_LEN;
  const playerSegment = playerSeg();
  const playerPct = ((S.position+PLAYER_Z)%SEG_LEN)/SEG_LEN;
  const playerY = playerSegment.p1.world.y +
    (playerSegment.p2.world.y-playerSegment.p1.world.y)*playerPct;
  drawSky(ctx,W,H,S.skyShift);
  let maxY=H, x=0, dx=-(base.curve*basePct);
  const drawn=[];
  for(let n=0;n<DRAW;n++){
    const seg = segs[(base.index+n)%segs.length];
    seg.looped = seg.index < base.index;
    seg.fog = Math.exp(-(n/DRAW)*(n/DRAW)*FOG);
    seg.clip = maxY;
    const camZ = S.position - (seg.looped?trackLen:0);
    project(seg.p1, S.playerX*ROAD_W - x, playerY+CAM_H, camZ, W,H);
    project(seg.p2, S.playerX*ROAD_W - x - dx, playerY+CAM_H, camZ, W,H);
    x+=dx; dx+=seg.curve;
    if(seg.p1.camera.z<=CAM_DEPTH || seg.p2.screen.y>=seg.p1.screen.y || seg.p2.screen.y>=maxY) continue;
    drawSegment(ctx,W,seg.p1.screen.x,seg.p1.screen.y,seg.p1.screen.w,
                      seg.p2.screen.x,seg.p2.screen.y,seg.p2.screen.w,seg.color);
    if(seg.gantry) drawn.push({seg,kind:'gantry'});
    for(const p of seg.props) drawn.push({seg,kind:'prop',p});
    for(const it of seg.items) if(!it.taken) drawn.push({seg,kind:'item',it});
    maxY = seg.p1.screen.y;
  }
  // rivals sorted far-to-near by their segment distance
  const rivalDraw = rivals.map(r=>{
    const rz = wrap(r.dist);
    const seg = segAt(rz);
    const rel = ((seg.index-base.index)+segs.length)%segs.length;
    return {r,seg,rel,pct:(rz%SEG_LEN)/SEG_LEN};
  }).filter(o=>o.rel>0 && o.rel<DRAW).sort((a,b)=>b.rel-a.rel);

  // paint far to near: props/items/gantry of far segments first
  drawn.sort((a,b)=>{
    const ra=((a.seg.index-base.index)+segs.length)%segs.length;
    const rb=((b.seg.index-base.index)+segs.length)%segs.length;
    return rb-ra;
  });
  let ri=0;
  const paintRival=o=>{
    const seg=o.seg, scale=seg.p1.screen.scale;
    const sx=seg.p1.screen.x + scale*rivalOffsetX(o)*W/2;
    const sy=seg.p1.screen.y;
    
    drawKart(ctx,sx,sy,scale*W/2*0.95,o.r.color,o.r.number,{t:S.time});
    if(scale*W>260){ // name tag when close enough to read
      ctx.fillStyle='rgba(0,0,0,.55)';
      const label=o.r.name; ctx.font=`900 ${Math.max(15,scale*W*.045)}px Verdana`;
      const tw=ctx.measureText(label).width;
      ctx.fillRect(sx-tw/2-8,sy-250*scale*W/2,tw+16,scale*W*.06);
      ctx.fillStyle='#fff'; ctx.textAlign='center';
      ctx.fillText(label,sx,sy-250*scale*W/2+scale*W*.047);
    }
  };
  function rivalOffsetX(o){ return o.r.offset*ROAD_W; }
  for(const d of drawn){
    const rel=((d.seg.index-base.index)+segs.length)%segs.length;
    while(ri<rivalDraw.length && rivalDraw[ri].rel>=rel){ paintRival(rivalDraw[ri++]); }
    const seg=d.seg, scale=seg.p1.screen.scale;
    if(d.kind==='prop'){
      const sx=seg.p1.screen.x + scale*d.p.offset*ROAD_W*W/2;
      drawProp(ctx,d.p.type,sx,seg.p1.screen.y,scale*W/2*d.p.scale*.9);
    } else if(d.kind==='item'){
      const sx=seg.p1.screen.x + scale*d.it.offset*ROAD_W*W/2;
      drawItemBox(ctx,sx,seg.p1.screen.y,scale*W/2*1.7,d.it.kind,S.time);
    } else if(d.kind==='gantry'){
      drawGantry(ctx,seg.p1.screen.x,seg.p1.screen.y,seg.p1.screen.w,scale*W/2,
        S.finished?'FINISH':'SALTFLAT GP');
    }
  }
  while(ri<rivalDraw.length) paintRival(rivalDraw[ri++]);

  // player kart, big in the foreground
  const bounce = Math.sin(S.time*22)* (S.speed/MAX_SPEED) * 4;
  const lean = ((keys['arrowleft']||keys['a'])?-.06:0)+((keys['arrowright']||keys['d'])? .06:0)
    + (S.spinT>0? Math.sin(S.time*14)*.5:0);
  drawKart(ctx,W/2,H-26+bounce,1.18,KART_COLORS[0],1,
    {boost:S.boostT>0||S.draft,t:S.time,lean});
  if(S.draft && S.spinT<=0){ // slipstream streaks
    ctx.strokeStyle='rgba(123,241,211,.55)'; ctx.lineWidth=5;
    for(let i=0;i<5;i++){
      const y=H*.58+i*58, len=70+((S.time*900+i*137)%90);
      ctx.beginPath(); ctx.moveTo(W*.20,y); ctx.lineTo(W*.20+len,y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W*.80-len,y); ctx.lineTo(W*.80,y); ctx.stroke();
    }
  }
  // HUD
  document.getElementById('lapv').textContent=Math.min(3,S.lap)+'/3';
  document.getElementById('posv').textContent=racePos()+'/8';
  document.getElementById('speedv').textContent=Math.round(S.speed/MAX_SPEED*168);
  document.getElementById('heatfill').style.width=S.heat+'%';
  document.getElementById('draft').textContent=
    S.spinT>0?'OVERHEATED!':S.draft?'DRAFTING +SPEED · HEAT UP':'';
  document.getElementById('draft').style.color=S.spinT>0?'#ff5964':'#7bf1d3';
  document.getElementById('item').textContent=
    S.item==='pepper'?'ITEM: PEPPER [SPACE]':S.item==='coolant'?'ITEM: COOLANT [SPACE]':'ITEM —';
}

// deterministic screenshot states: mid-race cover, grid, item boost, finish
function applyShot(name){
  S.started=true; S.countdown=0; S.time=7.3;
  if(name==='cover'){
    S.position=SEG_LEN*143; S.total=trackLen+SEG_LEN*143; S.lap=2;
    S.speed=MAX_SPEED*.92; S.heat=72; S.draft=true; S.item='coolant'; S.playerX=-.12;
    // two rivals ahead in the draft, five behind: position reads P3/8
    const ahead=[[.22,1950],[-.5,2900],[.55,-2400],[-.25,-4600],[.3,-7200],[-.6,-9800],[.62,-13000]];
    rivals.forEach((r,i)=>{ r.offset=ahead[i][0]; r.dist=S.total+ahead[i][1]; });
    flash(''); document.getElementById('msg').textContent='';
  } else if(name==='grid'){
    S.position=SEG_LEN*1; S.total=0; S.lap=1; S.speed=0; S.heat=0; S.playerX=0;
    rivals.forEach((r,i)=>{ r.dist=900+i*650; });
    document.getElementById('msg').textContent='GO!';
  } else if(name==='item'){
    S.position=SEG_LEN*146; S.total=SEG_LEN*146; S.lap=1;
    S.speed=MAX_SPEED*1.12; S.heat=58; S.boostT=2; S.item=null; S.playerX=-.2;
    rivals.forEach((r,i)=>{ r.offset=[.4,-.55,.15,-.3,.6,-.62,0][i];
      r.dist=S.total+[1800,3600,6000,9000,-3000,-6500,14000][i]; });
    document.getElementById('msg').textContent='PEPPER BOOST!';
  } else if(name==='finish'){
    S.position=trackLen-SEG_LEN*9; S.total=trackLen*3-400; S.lap=3; S.finished=true;
    S.speed=MAX_SPEED*.95; S.heat=84; S.playerX=0; S.item=null;
    rivals.forEach((r,i)=>{ r.offset=[-.55,.55,-.3,.3,-.62,.62,0][i];
      r.dist=S.total-(1800+i*2400); });
    document.getElementById('msg').textContent='YOU WIN!';
  }
}
if(SHOT){ document.getElementById('hint').style.display='none'; applyShot(SHOT); render(); }
else{
  let last=performance.now();
  const frame=now=>{
    const dt=Math.min(.05,(now-last)/1000); last=now;
    update(dt); render(); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
