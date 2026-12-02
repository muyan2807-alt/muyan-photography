// Finite, optional motion. Never gate content, images, focus or navigation.
(()=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const boot=window.muyanEntryBoot;
  const quiet=()=>reduced.matches;
  if(!Element.prototype.animate||quiet()){boot?.release(false);document.getElementById('entryWelcome')?.remove();return}
  const contentReady=callback=>{
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',callback,{once:true});else callback();
  };
  const ease='cubic-bezier(.2,.75,.25,1)';
  const running=new Set(),welcome=new Set();
  let veil=null,photoAccent=null;
  function animate(element,frames,options,isWelcome=false){
    if(!element||quiet()||document.hidden)return null;
    // Multi-stage scenes use actual timeline offsets, not a global ease that
    // would rush through the hold and reveal phases before their intended times.
    const motion=element.animate(frames,{easing:frames.length>2?'linear':ease,...options});
    motion.id=isWelcome?'muyan-welcome':'muyan-detail';
    running.add(motion);if(isWelcome)welcome.add(motion);
    if(isWelcome&&boot?.startedAt)motion.currentTime=Math.max(0,performance.now()-boot.startedAt);
    const release=()=>{running.delete(motion);welcome.delete(motion)};
    motion.finished.then(release,release);
    return motion;
  }
  function stopWelcome(){
    welcome.forEach(motion=>motion.cancel());welcome.clear();
    veil?.remove();veil=null;
    photoAccent?.remove();photoAccent=null;
    if(boot?.active)boot.release(false);
  }
  function stopAll(){stopWelcome();running.forEach(motion=>motion.cancel());running.clear()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll()});
  window.addEventListener('pagehide',stopAll);
  if(reduced.addEventListener)reduced.addEventListener('change',()=>{if(quiet())stopAll()});
  // Install before checking visibility: a hidden QQ safety-page document can
  // become visible later, or return from the browser's back/forward cache.
  if(boot)boot.onStart=startWelcome;
  if(boot?.active)startWelcome();
  function startWelcome(){
  const viewportWidth=document.documentElement.clientWidth||window.innerWidth;
  const viewportHeight=document.documentElement.clientHeight||window.innerHeight;
  if(!boot?.active||quiet()||document.hidden)return;
  if(!boot.startedAt)boot.startedAt=performance.now();
  boot.onStop=stopWelcome;
  // Broad blue-white light travels with the wind; it never collapses to a point.
  // Generated shapes only: no photographs, fonts or other network dependencies.
  veil=document.getElementById('entryWelcome');
  if(!veil){stopWelcome();return}
  animate(veil,[
    {opacity:1,offset:0},
    {opacity:1,offset:.43,easing:'cubic-bezier(.36,.06,.2,1)'},
    {opacity:0,offset:1}
  ],{duration:boot.duration},true);
  document.documentElement.classList.add('entry-playing');
  const flow=(x,y,rotation,scale)=>'translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+rotation+'deg) scale('+scale+')';
  const streams=[
    {selector:'.entry-mist-blue',x:-viewportWidth*.33,y:-viewportHeight*.22,rotation:-22},
    {selector:'.entry-mist-lilac',x:viewportWidth*.34,y:viewportHeight*.21,rotation:24},
    {selector:'.entry-mist-white',x:viewportWidth*.18,y:-viewportHeight*.1,rotation:0}
  ];
  streams.forEach(stream=>animate(veil.querySelector(stream.selector),[
    {opacity:.4,transform:flow(stream.x+viewportWidth*.16,stream.y+viewportHeight*.12,stream.rotation,1.08),offset:0},
    {opacity:.85,transform:flow(stream.x,stream.y,stream.rotation+4,1.16),offset:.42},
    {opacity:.6,transform:flow(stream.x-viewportWidth*.14,stream.y-viewportHeight*.1,stream.rotation+7,1.25),offset:.7},
    {opacity:0,transform:flow(stream.x-viewportWidth*.3,stream.y-viewportHeight*.22,stream.rotation+10,1.34),offset:1}
  ],{duration:1950},true));
  animate(veil.querySelector('.entry-aura'),[
    {opacity:0,transform:'translate(-43%,-43%) scale(.95)',offset:0},
    {opacity:.7,transform:'translate(-49%,-48%) scale(1.12)',offset:.4},
    {opacity:.55,transform:'translate(-56%,-53%) scale(1.3)',offset:.72},
    {opacity:0,transform:'translate(-62%,-58%) scale(1.45)',offset:1}
  ],{duration:2000},true);
  animate(veil.querySelector('.entry-lens'),[
    {opacity:0,transform:'translate(-50%,-50%) scale(1.17)',offset:0},
    {opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.37},
    {opacity:.8,transform:'translate(-50%,-50%) scale(1.015)',offset:.62},
    {opacity:0,transform:'translate(-50%,-50%) scale(1.12)',offset:1}
  ],{duration:1640,delay:70,fill:'both'},true);
  animate(veil.querySelector('.entry-identity'),[
    {opacity:0,transform:'translateY(12px) scale(.96)',offset:0,easing:ease},
    {opacity:1,transform:'translateY(0) scale(1)',offset:.31},
    {opacity:1,transform:'translateY(0) scale(1)',offset:.61},
    {opacity:0,transform:'translateY(-11px) scale(1.025)',offset:1}
  ],{delay:100,duration:1550,fill:'both'},true);
  veil.querySelectorAll('.entry-bow path').forEach((path,index)=>{
    const length=path.getTotalLength();path.style.strokeDasharray=String(length);
    animate(path,[{strokeDashoffset:length},{strokeDashoffset:0}],{delay:150+index*70,duration:800,fill:'both'},true);
  });
  // Precompute a brief wind flight: inertia, aerodynamic drag, gravity and
  // spatial gusts. Playback uses finite compositor animations, not a JS loop.
  const petalCount=64;
  const suspendedCount=Math.floor(petalCount*.72);
  const columns=Math.ceil(Math.sqrt(suspendedCount*viewportWidth/viewportHeight));
  const rows=Math.ceil(suspendedCount/columns);
  const variation=(index,salt)=>{
    const value=Math.sin((index+1)*127.1+salt*311.7)*43758.5453;
    return value-Math.floor(value);
  };
  for(let index=0;index<petalCount;index++){
    // Independent 2D positions, never x/y tied to one diagonal lane.
    const suspended=index<suspendedCount,rawDepth=variation(index,3);
    const depth=suspended?Math.pow(rawDepth,1.7):.45+rawDepth*.55;
    const size=Math.round(16+20*depth),opacity=.52+.38*depth;
    const speed=.22+depth*1.18;
    const delay=Math.round(suspended?variation(index,4)*110:60+variation(index,4)*280);
    const duration=Math.round(Math.min(1960-delay,1550+(1-depth)*360+variation(index,5)*80));
    const phase=index*2.399963,drag=7.5-size*.12;
    let x,y;
    if(suspended){
      x=viewportWidth*((index%columns)+.1+.8*variation(index,1))/columns;
      y=viewportHeight*(Math.floor(index/columns)+.1+.8*variation(index,2))/rows;
    }else if(index%2){
      x=viewportWidth*(1.02+variation(index,1)*.16);
      y=viewportHeight*(.06+variation(index,2)*.98);
    }else{
      x=viewportWidth*(.06+variation(index,1)*.98);
      y=viewportHeight*(1.02+variation(index,2)*.16);
    }
    const directionX=.68+variation(index,6)*.46,directionY=.67+variation(index,7)*.48;
    let vx=-viewportWidth*.5*speed*directionX,vy=-viewportHeight*.48*speed*directionY;
    let angle=(index*137.5)%360,spin=(index%2?1:-1)*(22+index%60);
    const petal=document.createElement('span');petal.className='entry-petal';petal.dataset.tone=['blue','lilac','white'][index%3];
    petal.style.width=size+'px';petal.style.height=Math.round(size*.46)+'px';
    veil.appendChild(petal);
    const seconds=duration/1000,steps=Math.ceil(seconds*28),dt=seconds/steps,frames=[];
    for(let step=0;step<=steps;step++){
      const time=step*dt,progress=step/steps;
      if(step){
        const gust=1+.18*Math.sin(time*3.7+.4)+.08*Math.sin(time*7.5+phase*.15);
        const eddy=Math.sin(x/viewportWidth*3+y/viewportHeight*2.2-time*4.4+phase*.25);
        const windX=viewportWidth*speed*(-.72*directionX*gust+.17*eddy);
        const windY=viewportHeight*speed*(-.74*directionY*gust-.12*eddy);
        vx+=(windX-vx)*drag*dt;
        vy+=((windY-vy)*drag+viewportHeight*.07)*dt;
        x+=vx*dt;y+=vy*dt;
        spin+=(35*eddy+18*Math.sin(time*5+phase)-spin*.7)*dt;
        angle+=spin*dt;
      }
      const flip=Math.sin(time*(5.4+index%5*.4)+phase)*82+time*(index%2?75:-65);
      const pitch=Math.sin(time*4.4+phase)*18;
      const envelope=Math.max(0,Math.min(1,progress/.13,(1-progress)/.17));
      frames.push({
        opacity:opacity*envelope*(.85+.15*Math.abs(Math.cos(flip*Math.PI/180))),
        transform:'translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) perspective(420px) rotateZ('+angle.toFixed(2)+'deg) rotateY('+flip.toFixed(2)+'deg) rotateX('+pitch.toFixed(2)+'deg)',
        offset:progress
      });
    }
    animate(petal,frames,{delay,duration,fill:'both',easing:'linear'},true);
  }
  contentReady(()=>{
  if(!boot.active||scrollY>32)return;
  const stage=document.querySelector('.hero-stage');
  if(stage){
    photoAccent=document.createElement('div');photoAccent.className='entry-photo-accent';photoAccent.setAttribute('aria-hidden','true');
    photoAccent.innerHTML='<span class="entry-photo-sheen"></span><span class="entry-photo-frame"></span>';
    stage.appendChild(photoAccent);
    animate(photoAccent.querySelector('.entry-photo-sheen'),[
      {transform:'translateX(-88%)',opacity:0,offset:0,easing:ease},
      {transform:'translateX(-25%)',opacity:.82,offset:.38},
      {transform:'translateX(88%)',opacity:0,offset:1}
    ],{delay:1020,duration:960,fill:'both'},true);
    animate(photoAccent.querySelector('.entry-photo-frame'),[
      {opacity:0,transform:'scale(.98)',offset:0},
      {opacity:.9,transform:'scale(1)',offset:.4},
      {opacity:0,transform:'scale(1)',offset:1}
    ],{delay:700,duration:1250,fill:'both'},true);
  }
  function enter(selector,delay,duration,x=0,y=0,scale=1){
    animate(document.querySelector(selector),[
      {opacity:.35,translate:x+'px '+y+'px',scale},
      {opacity:1,translate:'0 0',scale:1}
    ],{delay,duration,fill:'backwards'},true);
  }
  enter('.nav-inner',780,660,0,-5);
  enter('.hero-quality',860,800,0,-4);
  enter('.hero h1',920,800,-13,8);
  enter('.hero-price',980,820,13,8);
  enter('.hero-stage',840,1120,0,17,.978);
  enter('.hero-tail',1120,740,0,6);
  enter('.quick-actions',1130,810,0,12);
  });
  }
})();
