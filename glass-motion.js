/* Optional presentation only: content, navigation and image loading never wait for motion. */
(()=>{
  if(!Element.prototype.animate)return;
  const root=document.documentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const ease='cubic-bezier(.16,1,.3,1)';
  const active=new Map(),running=new Set(),timers=new Set(),transient=new Set();
  let pageAway=false;
  const enabled=()=>!reduced.matches&&!document.hidden&&!pageAway;
  const visible=el=>{
    const rect=el.getBoundingClientRect();
    return rect.width>0&&rect.height>0&&rect.right>0&&rect.left<innerWidth&&rect.bottom>0&&rect.top<innerHeight;
  };
  function play(el,frames,options={},channel='enter'){
    if(!el||!el.isConnected||!enabled())return null;
    let channels=active.get(el);if(!channels){channels=new Map();active.set(el,channels)}
    channels.get(channel)?.cancel();
    const animation=el.animate(frames,{duration:500,easing:ease,...options});
    animation.id='muyan-glass-'+channel;channels.set(channel,animation);running.add(animation);
    const release=()=>{
      running.delete(animation);
      if(channels.get(channel)===animation)channels.delete(channel);
      if(!channels.size&&active.get(el)===channels)active.delete(el);
    };
    animation.finished.then(release,release);return animation;
  }
  function later(fn,delay){
    const id=setTimeout(()=>{timers.delete(id);if(enabled())fn()},delay);timers.add(id);
  }
  function asVeilFades(callback){
    const boot=window.muyanEntryBoot;
    if(boot?.active)later(callback,Math.max(0,boot.startedAt+boot.duration-320-performance.now()));
    else callback();
  }
  function removeEffect(node){node.remove();transient.delete(node)}
  function finishEffect(animation,node){
    if(animation)animation.finished.then(()=>removeEffect(node),()=>removeEffect(node));else removeEffect(node);
  }
  function stop(){
    timers.forEach(clearTimeout);timers.clear();
    running.forEach(a=>a.cancel());running.clear();active.clear();
    transient.forEach(node=>node.remove());transient.clear();
  }
  function sync(){root.classList.toggle('glass-motion-paused',!enabled());if(!enabled())stop()}
  root.classList.add('glass-motion-ready');
  const ambient=document.createElement('div');ambient.className='glass-ambient';ambient.setAttribute('aria-hidden','true');
  ambient.innerHTML='<span class="ambient-blue"></span><span class="ambient-lilac"></span>';
  document.body.prepend(ambient);sync();
  document.addEventListener('visibilitychange',sync);
  addEventListener('pagehide',()=>{pageAway=true;sync()});
  addEventListener('pageshow',()=>{pageAway=false;sync()});
  reduced.addEventListener?.('change',sync);

  const surfaceSelector='.service-lead,main>section,.price-card,.portrait-terms,.extra-card,.fx-card,.contact-channel,.policy-notice,.backup-notice,.retouch-guide,.price-example,.quote';
  document.querySelectorAll(surfaceSelector).forEach(el=>el.classList.add('glass-surface'));
  function sheen(el,delay=0){
    if(!enabled()||!visible(el)||el.querySelector(':scope > .glass-sheen'))return;
    const frame=document.createElement('span'),beam=document.createElement('i');
    frame.className='glass-sheen';frame.setAttribute('aria-hidden','true');frame.appendChild(beam);
    el.appendChild(frame);transient.add(frame);
    finishEffect(play(beam,[
      {transform:'translateX(-85%)',opacity:0},
      {transform:'translateX(-18%)',opacity:.65,offset:.44},
      {transform:'translateX(85%)',opacity:0}
    ],{duration:920,delay,easing:'cubic-bezier(.34,.06,.28,1)',fill:'backwards'},'sheen'),frame);
  }
  function reveal(el,delay=0){
    if(!enabled()||!el.isConnected||!visible(el))return;
    play(el,[
      {opacity:.58,translate:'0 16px'},
      {opacity:1,translate:'0 0'}
    ],{duration:580,delay,fill:'backwards'});
    if(el.classList.contains('glass-surface'))sheen(el,delay+105);
  }
  const canObserve='IntersectionObserver' in window;
  const arrivals=canObserve?new IntersectionObserver(entries=>{
    let order=0;
    entries.forEach(({target,isIntersecting})=>{
      if(!isIntersecting)return;
      arrivals.unobserve(target);
      const delay=(order++%3)*54;
      asVeilFades(()=>reveal(target,delay));
    });
  },{threshold:.12}):null;
  if(arrivals){
    document.querySelectorAll('.sec-head,.service-lead,.price-card,.portrait-terms,.extra-card,.fx-card,.contact-channel,.policy-notice,.backup-notice,.retouch-guide,.price-example,.quote,.f-brand').forEach(el=>arrivals.observe(el));
    const atmosphere=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.classList.toggle('motion-visible',entry.isIntersecting)));
    document.querySelectorAll('.hero,.service-lead').forEach(el=>atmosphere.observe(el));
  }

  // Pointer-down gives instant touch feedback; keyboard activation uses the centre.
  const touchSelector='button:not(:disabled),summary,.quick-action,.snow-booking-cta,.booking-button';
  const ripples=new WeakMap();
  function touch(target,x,y){
    if(!enabled()||!target||target.getAttribute('aria-disabled')==='true')return;
    const old=ripples.get(target);if(old){old.animation?.cancel();removeEffect(old.frame)}
    const rect=target.getBoundingClientRect();if(!rect.width||!rect.height)return;
    if(getComputedStyle(target).position==='static')target.classList.add('has-glass-feedback');
    const frame=document.createElement('span'),light=document.createElement('i');
    const size=Math.min(360,Math.max(90,Math.hypot(rect.width,rect.height)*1.4));
    frame.className='glass-touch';frame.setAttribute('aria-hidden','true');
    light.style.cssText='width:'+size+'px;height:'+size+'px;left:'+(x-rect.left-size/2)+'px;top:'+(y-rect.top-size/2)+'px';
    frame.appendChild(light);target.appendChild(frame);transient.add(frame);
    const animation=play(light,[{opacity:.8,transform:'scale(.15)'},{opacity:0,transform:'scale(1.25)'}],{duration:620,easing:'cubic-bezier(.2,.65,.2,1)'},'touch');
    ripples.set(target,{frame,animation});finishEffect(animation,frame);
  }
  document.addEventListener('pointerdown',event=>{
    if(event.button!==0||event.isPrimary===false)return;
    const target=event.target instanceof Element?event.target.closest(touchSelector):null;
    if(target)touch(target,event.clientX,event.clientY);
  },{passive:true});
  document.addEventListener('click',event=>{
    if(event.detail!==0)return;
    const target=event.target instanceof Element?event.target.closest(touchSelector):null;
    if(target){const r=target.getBoundingClientRect();touch(target,r.left+r.width/2,r.top+r.height/2)}
  });

  document.querySelectorAll('.price-tabs,.note-tabs').forEach(group=>{
    let selected=group.querySelector('[aria-selected="true"]')?.getAttribute('aria-controls');
    let targets=[];
    group.addEventListener('click',event=>{
      const button=event.target.closest('.price-tab,.note-tab');
      const id=button?.getAttribute('aria-controls');
      if(!id||id===selected)return;
      selected=id;
      targets.forEach(el=>active.get(el)?.get('enter')?.cancel());
      targets=[];
      const panel=document.getElementById(id);
      if(!panel||!enabled())return;
      const children=[...panel.querySelectorAll(':scope > .price-grid > :is(.price-card,.portrait-terms),:scope > .price-wrap > .price-grid > .price-card,:scope > :is(.fx-card,.zp-head,.faq-group,.faq)')];
      targets=(children.length?children:[panel]).filter(visible).slice(0,6);
      targets.forEach((el,i)=>{
        arrivals?.unobserve(el);
        reveal(el,Math.min(i*66,198));
      });
    });
  });

  // Animate the frames placed by the gallery after they reach the viewport.
  function revealFrames(block){
    if(!enabled()||!block.isConnected||!visible(block))return;
    const cards=block.querySelectorAll('.card');
    cards.forEach((card,i)=>play(card,[
      {opacity:.32,translate:'0 18px',scale:.963},
      {opacity:1,translate:'0 0',scale:1}
    ],{duration:620,delay:Math.min(i*86,258),fill:'backwards'},'frame'));
    if(cards[0])sheen(cards[0],180);
  }
  const galleryArrival=canObserve?new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting})=>{
      if(!isIntersecting)return;
      galleryArrival.unobserve(target);
      asVeilFades(()=>revealFrames(target));
    });
  },{threshold:.08}):null;
  document.querySelectorAll('#works .grid').forEach(grid=>{
    let block=null;
    function watchBlock(){
      const next=grid.querySelector('.photo-block');
      if(next===block)return;
      if(block)galleryArrival?.unobserve(block);
      block=next;
      if(!next)return;
      if(galleryArrival)galleryArrival.observe(next);
      else asVeilFades(()=>revealFrames(next));
    }
    watchBlock();
    new MutationObserver(watchBlock).observe(grid,{childList:true});
  });

  const lightbox=document.getElementById('lb'),largeImage=document.getElementById('lbImg'),counter=document.getElementById('lbCount');
  let lastIndex=0;
  largeImage?.addEventListener('load',()=>{
    if(!lightbox?.classList.contains('show'))return;
    const [index,total]=counter.textContent.split('/').map(Number);
    if(index===lastIndex)return;
    const forward=index===lastIndex+1||(lastIndex===total&&index===1);
    const x=lastIndex?(forward?24:-24):0;
    lastIndex=index;
    play(largeImage,[
      {opacity:.48,translate:x+'px '+(x?0:12)+'px',scale:.974},
      {opacity:1,translate:'0 0',scale:1}
    ],{duration:440},'photo');
  });
  if(lightbox)new MutationObserver(()=>{
    if(lightbox.classList.contains('show'))return;
    lastIndex=0;
    active.get(largeImage)?.get('photo')?.cancel();
  }).observe(lightbox,{attributes:true,attributeFilter:['class']});
})();
