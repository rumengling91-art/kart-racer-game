// SALTFLAT SHOWDOWN track: a dusk desert circuit built from segments.
// Each segment carries curve, height, roadside props, item boxes and rivals.
'use strict';
const SEG_LEN = 200, RUMBLE = 3, ROAD_W = 2100, LANES = 3;
const CAM_H = 1050, CAM_DEPTH = 0.84, DRAW = 140, FOG = 5;
const MAX_SPEED = SEG_LEN * 60, CENTRIFUGAL = 0.17;
const KART_COLORS = ['#e63946','#2a9d8f','#4361ee','#f4a261','#9b5de5','#00b4d8','#ef476f','#ffd166'];
const RIVAL_NAMES = ['VEX','MIRA','OTTO','SABLE','JUNO','PIKE','RUE'];

function lastY(segs){ return segs.length ? segs[segs.length-1].p2.world.y : 0; }
function addSeg(segs, curve, y){
  const n = segs.length;
  segs.push({
    index:n, curve,
    p1:{world:{y:lastY(segs), z:n*SEG_LEN}, camera:{}, screen:{}},
    p2:{world:{y, z:(n+1)*SEG_LEN}, camera:{}, screen:{}},
    props:[], items:[], cars:[],
    color: Math.floor(n/RUMBLE)%2 ? 'dark' : 'light'
  });
}
function easeIn(a,b,t){ return a + (b-a)*t*t; }
function easeInOut(a,b,t){ return a + (b-a)*(-Math.cos(t*Math.PI)/2 + .5); }
function addRoad(segs, enter, hold, leave, curve, dy){
  const startY = lastY(segs), endY = startY + dy*SEG_LEN, total = enter+hold+leave;
  for(let n=0;n<enter;n++) addSeg(segs, easeIn(0,curve,n/enter), easeInOut(startY,endY,n/total));
  for(let n=0;n<hold;n++)  addSeg(segs, curve, easeInOut(startY,endY,(enter+n)/total));
  for(let n=0;n<leave;n++) addSeg(segs, easeInOut(curve,0,n/leave), easeInOut(startY,endY,(enter+hold+n)/total));
}
function addStraight(segs,n){ addRoad(segs,n,n,n,0,0); }
function addCurve(segs,n,curve,dy){ addRoad(segs,n,n,n,curve,dy||0); }
function addHill(segs,n,dy){ addRoad(segs,n,n,n,0,dy); }

function buildTrack(){
  const segs = [];
  addStraight(segs, 25);            // start / finish straight
  addCurve(segs, 30, 2, 10);        // sweeping right climb
  addHill(segs, 25, -14);           // drop to the salt pan
  addCurve(segs, 35, -4, 0);        // hard left around the mesas
  addStraight(segs, 20);
  addCurve(segs, 30, 5, 18);        // uphill esses entry
  addCurve(segs, 30, -5, -6);
  addHill(segs, 25, 12);
  addCurve(segs, 40, 3, -16);       // long downhill right
  addStraight(segs, 25);
  addCurve(segs, 30, -2, 0);
  addHill(segs, 20, -8);
  // close the loop back to start height
  const dy = -lastY(segs)/SEG_LEN;
  addRoad(segs, 25, 25, 25, 0, dy);

  const trackLen = segs.length * SEG_LEN;
  // deterministic roadside props (seeded, no Math.random in layout)
  let seed = 1234567;
  const rnd = () => (seed = (seed*1103515245 + 12345) % 2147483648) / 2147483648;
  for(let i=10;i<segs.length;i++){
    const s = segs[i];
    if(i % 6 === 0) s.props.push({type: rnd()<.55?'cactus':'rock', offset: -(2.2+rnd()*2.4), scale:.8+rnd()*.7});
    if(i % 6 === 3) s.props.push({type: rnd()<.5?'cactus':'sign', offset: 2.2+rnd()*2.4, scale:.8+rnd()*.7});
    if(i % 17 === 0) s.props.push({type:'mesa', offset: (rnd()<.5?-1:1)*(7+rnd()*5), scale:2.6+rnd()*2});
  }
  // item box rows: three across the road, clearly visible from behind
  for(const at of [60, 150, 240, 330, 420, 510]){
    const s = segs[at % segs.length];
    for(const off of [-0.55, 0, 0.55]) s.items.push({offset:off, taken:false, kind: at%2 ? 'pepper' : 'coolant'});
  }
  // start gantry + grid markings live on segment 2
  segs[2].gantry = true;
  return {segs, trackLen};
}
