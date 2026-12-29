/* Carta em Movimento. All layers keep the print coordinates of the original. */
(() => {
'use strict';
const stage = document.getElementById('postal-letter');
const direct = stage.tagName === 'MAIN';
const skip = stage.querySelector('.letter-skip');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = stage.querySelector('canvas');
const title = document.querySelector('#name a');
const ctx = canvas.getContext('2d');
let running = false, run = 0, frame, timer, backTo;
const source = '/assets/postal/';
const layers = ['frente','bolso','tintaAba','tintaBase','forro','folha'];
const art = {};

function offerReplay() {
  const label = document.querySelector('.hero-secondary .secondary span[data-pt]');
  if (!label) return;
  label.dataset.pt = 'Rever carta';
  label.dataset.en = 'Replay letter';
  label.textContent = document.documentElement.lang === 'en' ? label.dataset.en : label.dataset.pt;
}

function getLayer(name) {
  if (art[name]) return Promise.resolve();
  const image = new Image();
  image.fetchPriority = 'high';
  image.src = source + name + '.webp';
  return image.decode().then(() => { art[name] = image; });
}

function seal() {
  const layer = document.createElement('canvas');
  layer.width = 1536;
  layer.height = 1024;
  const g = layer.getContext('2d');
  g.drawImage(art.frente, 0, 0);
  g.drawImage(art.tintaAba, 0, 0);
  art.lacre = layer;
}

function imprimir(c,img,W,H,t,size,label,tempoEnvelope){
 const pi=Math.PI, px=size/1472, cx=W/2, cy=H/2;
 const mix=(a,b,r)=>a+(b-a)*r;
 const frac=(a,b,agora=t)=>Math.min(1,Math.max(0,(agora-a)/(b-a)));
 function ease(a,b){const x=frac(a,b);return x*x*(3-2*x)}
 function shade(x,y,b,col){c.shadowColor=col;c.shadowOffsetX=px*x;c.shadowOffsetY=px*y;c.shadowBlur=Math.max(.01,px*b)}
 const arrived=Math.pow(1-frac(0,307),3);
 const hit=Math.max(t-315,0)/47;
 const press=Math.exp(-hit*.91)*Math.sin(hit*1.85);
 const seal=frac(315,413);
 const angle=pi*.973*ease(708,1208);
 const swept=ease(660,1200);
 const s=Math.sin(angle),co=Math.cos(angle);
 const drop=frac(972,1810,tempoEnvelope);
 const leave=(cy/px+1140)*drop*drop*(1.52-.52*drop);
 const offset=175*ease(672,1210)+leave;
 const bookY=125*ease(650,1090)-180*ease(914,1500);
 const slip=frac(914,1515);
 const turn=(-.049-.036*arrived+.006*press)*(1-swept)+.016*drop*drop;
 const scale=1+arrived*.031-.026*press;
 const startX=-102*arrived+press*5, startY=104*arrived+press*8;
 const b=ease(1590,1865), fading=ease(2110,2225);
 c.save();
 c.clearRect(0,0,W,H);
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 // Ligeira pressão na área de contato antes de a tinta tocar as fibras.
 function mark(layer){
   if(seal<=0||!layer)return;
   if(seal>=1){c.drawImage(layer,0,0);return}
   c.save();
   c.globalAlpha=.11+.72*seal;
   c.drawImage(layer,-.8,1.4);c.globalAlpha=1;
   const edge=888+Math.pow(seal,.62)*712;
   c.beginPath();c.moveTo(824,235);
   for(let y=240;y<832;y+=9)c.lineTo(edge+(y-486)*.225+Math.sin(y*1.3)*8,y);
   c.lineTo(800,837);c.closePath();c.clip();c.drawImage(layer,0,0);
   c.restore();
 }
 function envelope(){
   c.translate(cx+(startX+56*drop*drop)*px,cy+(offset+startY)*px);
   c.rotate(turn);c.scale(px*scale,px*scale);c.translate(-766,-515);
 }
 function back(){
   c.save();
   shade(2,10+arrived*14,16+arrived*15,'rgba(22,3,4,.59)');
   c.fillStyle='#321620';c.fillRect(41,80,1450,875);c.restore();
   c.fillStyle='#e3bf91';c.fillRect(39,70,1450,804);
   c.fillStyle='#5b1926';c.fillRect(50,76,1431,785);
   c.drawImage(img.forro,0,0);
 }
 // A borda livre da aba cede com um pequeno atraso em relação à dobra.
 function fold(front){
   const fabric=front?img.frente:img.forro;
   if(t<=708){
     c.save();shade(0,1.6,4.2,'rgba(41,9,1,.45)');c.drawImage(fabric,0,0);
     c.shadowColor='transparent';mark(img.tintaAba);
     c.restore();return
   }
   c.save();c.translate(766,69);
   // Projeção em perspectiva com distância focal longa.
   const depth=4380;
   const projection=d=>{
     const local=angle-.074*s*(d/683);
     const height=d*Math.sin(local),q=depth/(depth-height);
     return [d*Math.cos(local)*q,q];
   };
   if(front){
     c.save();
     const sy=.65*s;
     c.translate(12*sy,15*sy);
     c.scale(1+.04*sy,Math.max(.01,co+.18*sy));
     c.globalAlpha=.37-.21*s;
     shade(0,14*sy,9+44*sy,'rgba(46,17,7,.72)');
     c.fillStyle='#472010';
     c.beginPath();c.moveTo(-724,1);c.lineTo(-192,406);c.lineTo(-192,675);c.lineTo(192,675);c.lineTo(192,406);c.lineTo(724,1);c.closePath();c.fill();c.restore();
   }
   const data=front?img.lacre:fabric;
   const count=t>=1208?1:Math.max(6,Math.round(36*Math.abs(co)));
   const low=-38,high=front?703:528;
   let p=projection(low);
   for(let k=0;k<count;k++){
     const y0=mix(low,high,k/count),y1=mix(low,high,(k+1)/count),n=projection(y1);
     const dh=n[0]-p[0],w=W0*(p[1]+n[1])*.5;
     if(Math.abs(dh)>.005){
       const gap=count>1?Math.min(1/px,.12*Math.abs(dh)):0;
       c.save();c.translate(0,p[0]);c.scale(1,Math.sign(dh));
       c.drawImage(data,0,69+y0,W0,y1-y0,-w/2,0,w,Math.abs(dh)+gap);c.restore();
     }
     p=n;
   }
   c.restore()
 }
 const W0=1536;
 if(tempoEnvelope<1810&&t>708){
   c.save();envelope();back();
   if(co<0)fold(false);
   c.restore()
 }
 // A folha sobe independentemente do envelope, sem recuar na saída.
 if(t>708&&b<1){
   c.save();
   c.translate(cx+px*(-7*Math.sin(slip*pi)),cy+px*bookY);
   c.rotate(-.049*(1-swept)+.014*Math.sin(pi*slip));
   c.scale(px,px);
   c.globalAlpha=1-b;
   shade(1,6+slip*7,11+slip*10,'rgba(39,8,4,'+(.43*(1-b))+')');
   if(t<1590){c.drawImage(img.folha,-700,-420)}
   else{
     // Separar a etiqueta da folha, mantendo as letras numa única posição.
     c.fillStyle='#f5e1c7';c.fillRect(-697,-417,1394,834);
     c.shadowColor='transparent';
     c.drawImage(img.folha,0,0,1400,119,-700,-420,1400,119);
     c.drawImage(img.folha,0,540,1400,300,-700,120,1400,300);
   }
   c.restore();
 }
 if(tempoEnvelope<1810){
   c.save();envelope();
   c.save();
   if(t>708)shade(0,-2.5,9,'rgba(49,17,7,.37)');
   c.drawImage(img.bolso,0,0);c.shadowColor='transparent';mark(img.tintaBase);
   c.restore();
   if(co>=0)fold(true);
   if(t>=218&&t<429){
     c.save();const amount= t<315?ease(218,315):1-ease(315,429);
     c.translate(1084+(1-amount)*97,536-(1-amount)*126);
     c.rotate(-.245);c.scale(1+.21*(1-amount),1+.21*(1-amount));
     const g=c.createRadialGradient(0,0,103,0,0,245);
     g.addColorStop(0,'rgba(62,19,3,'+.14*amount+')');
     g.addColorStop(.45,'rgba(57,20,4,'+.11*amount+')');g.addColorStop(1,'rgba(62,19,3,0)');
     c.fillStyle=g;c.fillRect(-247,-247,494,494);c.restore();
   }
   c.restore()
 }
 // O nome impresso encontra a mesma janela no cabeçalho.
 if(t>=1590&&fading<1){
   const k=ease(1630,2150),air=Math.sin(k*pi);
   const x=mix(cx,label.x+label.w/2,k);
   const y=mix(cy-145.5*px,label.y+label.h/2,k)-air*(H*.039);
   const w=mix(1374*px,label.w,k)*(1+.035*air), h=mix(421*px,label.h,k)*(1+.035*air);
   c.save();c.translate(x,y);c.rotate(-.038*air);
   c.globalAlpha=1-fading;
   shade(1,air*26+k*4,air*24+4,'rgba(45,11,3,'+(.52*Math.max(air,k,b))+')');
   c.drawImage(img.folha,13,119,1374,421,-w*.5,-h*.5,w,h);c.restore();
 }
 c.restore();
 return {curtain:1-ease(1600,2120), fading};
}

function finish(notify = true, failed = false) {
  if (!running) return;
  running = false;
  ++run;
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  if (!direct && stage.open) stage.close();
  canvas.width = canvas.height = 1;
  stage.classList.remove('printing', 'still');
  stage.style.removeProperty('--curtain');
  if (title) title.style.removeProperty('opacity');
  if (!failed) {
    try { sessionStorage.setItem('av-intro-seen','1'); } catch {}
    if (!direct) offerReplay();
  }
  if (backTo?.isConnected) backTo.focus({preventScroll:true});
  backTo = null;
  if (notify) {
    window.dispatchEvent(new Event('av:intro-finished'));
  }
}

function paint(t, envelope) {
  const w = stage.clientWidth, h = stage.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2, 2000 / Math.max(w,h));
  const W = Math.round(w*ratio), H = Math.round(h*ratio);
  if (!W || !H) return;
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const size = Math.min(W*.92, H*1.08, 865*ratio);
  const r = title?.getBoundingClientRect();
  const target = r ? {x:r.x*ratio,y:r.y*ratio,w:r.width*ratio,h:r.height*ratio}
                   : {x:W*.23,y:H*.09,w:W*.54,h:W*.16};
  const state = imprimir(ctx, art, W, H, t, size, target, envelope);
  if (!direct && t >= 1585) {
    stage.style.setProperty('--curtain',state.curtain);
    title.style.opacity = state.fading;
  }
}

function play(link) {
  if (running || !ctx) return;
  const id = ++run;
  backTo = link;
  running = true;
  if (!direct) {
    stage.showModal();
    window.scrollTo({top:0,behavior:'instant'});
    skip.querySelector('span').textContent = document.documentElement.lang === 'en'
      ? (motion.matches ? 'Close letter' : 'Skip intro')
      : (motion.matches ? 'Fechar carta' : 'Pular abertura');
  }
  const phase = direct ? new URLSearchParams(location.search).get('phase') : null;
  const still = motion.matches && phase === null;
  const leave = () => { if (id === run) finish(true, true); };
  // A broken or slow transfer must never strand the reader in the dialog.
  timer = setTimeout(leave, 6500);
  Promise.all((still ? ['folha'] : layers).map(getLayer)).then(() => {
    if (id !== run) return;
    clearTimeout(timer);
    if (!still && !art.lacre) seal();
    // The home becomes visible during the final fade, before the dialog closes.
    if (!direct) offerReplay();
    stage.classList.add('printing');
    if (still || phase !== null) {
      stage.classList.add('still');
      drawStill();
      return;
    }
    timer = setTimeout(leave, 5800);
    let start, previous;
    function tick(now) {
      if (id !== run) return;
      try {
        start ??= now;
        const elapsed = now - start;
        // The closed envelope rests for 800 ms. The sheet rests for another 700 ms.
        const envelope = Math.min(elapsed, Math.max(620, elapsed-800));
        const t = Math.min(envelope, Math.max(1567, envelope-700));
        if (t >= 2230) { finish(); return; }
        const key = [t, t < 972 ? 0 : Math.min(envelope,1810), stage.clientWidth, stage.clientHeight].join('/');
        if (key !== previous) paint(t,envelope);
        previous = key;
        frame = requestAnimationFrame(tick);
      } catch { leave(); }
    }
    frame = requestAnimationFrame(tick);
  }).catch(leave);
}
function drawStill() {
  if (!stage.classList.contains('still')) return;
  const phase = direct ? new URLSearchParams(location.search).get('phase') : null;
  if (phase === null) paint(1567,1810);
  else {
    const t = Math.max(0,Math.min(1,Number(phase)||0))*2225;
    paint(t,t);
  }
}

skip.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !running) return;
  event.preventDefault();
  finish();
});
canvas.addEventListener('click', () => finish());
window.addEventListener('resize', drawStill);
window.addEventListener('pagehide', () => finish(false));
motion.addEventListener('change', () => finish());
if (direct) {
  document.addEventListener('keydown', event => { if (event.key === 'Escape') finish(); });
  play(null);
} else {
  const entry = document.documentElement.dataset.letterEntry;
  delete document.documentElement.dataset.letterEntry;
  if (!ctx || typeof stage.showModal !== 'function') return;
  stage.addEventListener('cancel', event => {event.preventDefault(); finish();});
  window.addEventListener('hashchange', () => { if (location.hash) finish(); });
  document.querySelectorAll('a[href="/intro/"]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const index = link.closest('dialog');
      if (index) index.close();
      play(index ? document.querySelector('.index-toggle') : link);
    });
  });
  if (entry === 'seen') offerReplay();
  if (entry === 'auto' && !motion.matches && !location.hash &&
      document.activeElement === document.body && !window.scrollY) {
    play(null);
  }
}
})();
