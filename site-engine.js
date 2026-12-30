
// ===== 导航 =====
const burger=document.getElementById('burger'),links=document.getElementById('navLinks');
function setMenuOpen(open){
  burger.classList.toggle('open',open);links.classList.toggle('open',open);
  burger.setAttribute('aria-expanded',String(open));burger.setAttribute('aria-label',open?'关闭菜单':'打开菜单');
}
burger.addEventListener('click',()=>setMenuOpen(!links.classList.contains('open')));
links.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setMenuOpen(false)));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&links.classList.contains('open')){setMenuOpen(false);burger.focus()}});

// 固定快捷导航：显示当前浏览区域，方便随时切换例图、价格、联系方式与页面顶部
const quickJumpLinks=[...document.querySelectorAll('.quick-action[data-jump]')];
let quickNavLockUntil=0;
let quickNavUnlockTimer=0;
function setActiveQuickJump(id){
  quickJumpLinks.forEach(link=>{
    const active=link.dataset.jump===id;
    link.classList.toggle('is-active',active);
    if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
  });
}
quickJumpLinks.forEach(link=>link.addEventListener('click',()=>{
  quickNavLockUntil=Date.now()+1000;
  setActiveQuickJump(link.dataset.jump);
  clearTimeout(quickNavUnlockTimer);
  quickNavUnlockTimer=setTimeout(()=>window.dispatchEvent(new Event('scroll')),1010);
}));

// 左侧蕾姆在作品展示区域完全离开屏幕后才淡入；主页及作品区域内始终隐藏。
const worksSection=document.getElementById('works');
let worksCompanionFrame=0;
const syncWorksCompanion=()=>{
  cancelAnimationFrame(worksCompanionFrame);
  worksCompanionFrame=requestAnimationFrame(()=>{
    const navBottom=document.querySelector('.nav')?.getBoundingClientRect().bottom||0;
    const rect=worksSection.getBoundingClientRect();
    document.body.classList.toggle('works-passed',rect.bottom<=navBottom+8);
    const inWorks=rect.top<innerHeight-90&&rect.bottom>navBottom+8;
    document.body.classList.toggle('works-in-view',inWorks);
  });
};
addEventListener('scroll',syncWorksCompanion,{passive:true});
addEventListener('resize',syncWorksCompanion,{passive:true});
addEventListener('pageshow',syncWorksCompanion);
if('ResizeObserver' in window)new ResizeObserver(syncWorksCompanion).observe(worksSection);
syncWorksCompanion();

// ===== 联系方式复制与网页分享 =====
const PUBLIC_SITE_URL='https://muyancos.cn/';
const shareStatus=document.getElementById('shareStatus');
const contactSection=document.getElementById('contact');
let shareStatusTimer=0;
function alignContactSection(){
  if(location.hash!=='#contact')return;
  const behavior=window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
  contactSection.scrollIntoView({behavior,block:'start'});
  setTimeout(()=>{if(location.hash==='#contact')contactSection.scrollIntoView({behavior:'auto',block:'start'})},700);
}
document.querySelectorAll('a[href="#contact"]').forEach(link=>link.addEventListener('click',()=>setTimeout(alignContactSection,0)));
window.addEventListener('load',()=>{if(location.hash==='#contact')setTimeout(alignContactSection,0)},{once:true});
function showShareStatus(message){
  clearTimeout(shareStatusTimer);shareStatus.textContent=message;shareStatus.hidden=false;
  shareStatusTimer=setTimeout(()=>{shareStatus.hidden=true},2600);
}
function clearManualCopy(){document.querySelectorAll('.manual-copy').forEach(panel=>panel.remove())}
function offerManualCopy(text,origin){
  const modal=origin?.closest('[role="dialog"]');
  if(modal&&(modal.hidden||modal.getAttribute('aria-hidden')==='true'))return;
  const host=origin?.closest('.booking-panel,.contact-card,.contact-share-row')||contactSection;
  const panel=document.createElement('div'),label=document.createElement('label'),input=document.createElement('input'),close=document.createElement('button');
  panel.className='manual-copy';label.textContent='自动复制未成功，请长按或选中文字复制';
  input.value=text;input.readOnly=true;input.setAttribute('aria-label','手动复制账号或网址');
  close.type='button';close.textContent='收起';close.addEventListener('click',()=>{panel.remove();origin?.focus?.({preventScroll:true})});
  label.appendChild(input);panel.append(label,close);host.appendChild(panel);
  input.addEventListener('click',()=>input.select());input.focus({preventScroll:true});input.select();
}
async function copyPlainText(text,origin=document.activeElement,stillCurrent=()=>true){
  clearManualCopy();
  try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);return}}catch{}
  if(!stillCurrent())throw new Error('copy-cancelled');
  const active=document.activeElement,selection=window.getSelection(),ranges=[];
  if(selection)for(let i=0;i<selection.rangeCount;i++)ranges.push(selection.getRangeAt(i).cloneRange());
  const modal=origin?.closest('[role="dialog"]'),area=document.createElement('textarea');
  area.value=text;area.readOnly=true;area.setAttribute('aria-label','复制辅助');
  area.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px';
  (modal&&!modal.hidden?modal:document.body).appendChild(area);
  let copied=false;
  try{area.focus({preventScroll:true});area.select();area.setSelectionRange(0,text.length);copied=!!document.execCommand('copy')}
  catch{}finally{
    area.remove();active?.focus?.({preventScroll:true});
    if(selection){selection.removeAllRanges();ranges.forEach(range=>{try{selection.addRange(range)}catch{}})}
  }
  if(!copied){offerManualCopy(text,origin);throw new Error('copy-failed')}
}
async function shareWebsite(){
  try{
    if(navigator.share){
      await navigator.share({title:document.title,text:'慕言的 COS 摄影作品与约拍信息',url:PUBLIC_SITE_URL});
      showShareStatus('已返回网页');
    }else{
      await copyPlainText(PUBLIC_SITE_URL);showShareStatus('网址已复制，可以发给朋友了');
    }
  }catch(error){if(error.name!=='AbortError')showShareStatus('暂时无法分享，请稍后再试')}
}
document.getElementById('shareSiteFooter').addEventListener('click',shareWebsite);
document.querySelectorAll('.copy-contact').forEach(button=>button.addEventListener('click',async()=>{
  const value=button.dataset.copyValue,label=button.dataset.copyLabel;
  try{await copyPlainText(value,button);showShareStatus(`${label} ${value} 已复制`)}
  catch{showShareStatus(`复制失败，请手动复制${label}`)}
}));

// ===== 图片画廊数据 =====
const GALLERIES = [{"key":"zhengpian","cats":["外景","棚子"],"fixed":{"外景":["images/works/hd-4094d4a07f86b459d87c496e.jpg","images/works/hd-d923e3ad9e110412abd4208a.jpg","images/works/hd-c1e6573cdfb8d7277ee5c81e.jpg"],"棚子":["images/works/hd-fde982fb64e12f61aa2e3201.jpg","images/works/hd-0da04ad7b0bde84c6b1939d6.jpg","images/works/hd-f385d5adf4cf531d699f9279.jpg"],"all":["images/works/hd-4094d4a07f86b459d87c496e.jpg","images/works/hd-d923e3ad9e110412abd4208a.jpg","images/works/hd-c1e6573cdfb8d7277ee5c81e.jpg","images/works/hd-fde982fb64e12f61aa2e3201.jpg","images/works/hd-0da04ad7b0bde84c6b1939d6.jpg","images/works/hd-f385d5adf4cf531d699f9279.jpg"]},"secondary":{"外景":["images/works/hd-107593637111d153e108f53f.jpg","images/works/hd-3882e283859e2c317b45ee9b.jpg","images/works/hd-f842d0a03d75d5d5f598875a.jpg"],"棚子":["images/works/hd-606ebfaccb2a6e267119e467.jpg","images/works/hd-bb6ecf5f640d298e96717fb8.jpg","images/works/hd-10de43154e2c30bd93cfb604.jpg"],"all":["images/works/hd-107593637111d153e108f53f.jpg","images/works/hd-3882e283859e2c317b45ee9b.jpg","images/works/hd-f842d0a03d75d5d5f598875a.jpg","images/works/hd-606ebfaccb2a6e267119e467.jpg","images/works/hd-bb6ecf5f640d298e96717fb8.jpg","images/works/hd-10de43154e2c30bd93cfb604.jpg"]},"tertiary":{"外景":["images/works/hd-9ee8245bf98e2651e0546619.jpg","images/works/hd-97b69dfaca22269d7abf42ef.jpg","images/works/hd-d173fe2a21c9c37988f0ab32.jpg"],"棚子":["images/works/hd-5ae429d27220a41f48e5e520.jpg","images/works/hd-94f34feae4cf62cd5720ca08.jpg","images/works/hd-2ece688315c52113f69a7023.jpg"],"all":["images/works/hd-9ee8245bf98e2651e0546619.jpg","images/works/hd-97b69dfaca22269d7abf42ef.jpg","images/works/hd-d173fe2a21c9c37988f0ab32.jpg","images/works/hd-5ae429d27220a41f48e5e520.jpg","images/works/hd-94f34feae4cf62cd5720ca08.jpg","images/works/hd-2ece688315c52113f69a7023.jpg"]},"images":[{"s":"images/works/hd-4094d4a07f86b459d87c496e.jpg","w":3840,"h":2559,"cats":["外景"],"c":"主图横屏01"},{"s":"images/works/hd-d923e3ad9e110412abd4208a.jpg","w":3414,"h":5120,"cats":["外景"],"c":"主图竖屏01"},{"s":"images/works/hd-c1e6573cdfb8d7277ee5c81e.jpg","w":3414,"h":5120,"cats":["外景"],"c":"主图竖屏02"},{"s":"images/works/hd-107593637111d153e108f53f.jpg","w":4403,"h":2477,"cats":["外景"],"c":"副图横屏01"},{"s":"images/works/hd-ddbc4775649558e9d1e3f7a8.jpg","w":4096,"h":2304,"cats":["外景"],"c":"普通作品001"},{"s":"images/works/hd-dae138206b51cb35f2641a1a.jpg","w":2881,"h":5120,"cats":["外景"],"c":"普通作品002"},{"s":"images/works/hd-aa3054fafed8eba6e5080872.jpg","w":4403,"h":2935,"cats":["外景"],"c":"普通作品003"},{"s":"images/works/hd-f2c8659f3e27f16a21ee6659.jpg","w":1079,"h":1620,"cats":["外景"],"c":"普通作品004"},{"s":"images/works/hd-7b830454ee483c13c6fd50c5.jpg","w":5120,"h":2879,"cats":["外景"],"c":"普通作品005"},{"s":"images/works/hd-87907e0adbf697211cc9528b.jpg","w":4403,"h":2486,"cats":["外景"],"c":"普通作品006"},{"s":"images/works/hd-60565e476e45a53ef63276c3.jpg","w":3840,"h":2610,"cats":["外景"],"c":"普通作品007"},{"s":"images/works/hd-2c6e03ae8eb0b454a33a321e.jpg","w":3784,"h":2378,"cats":["外景"],"c":"普通作品008"},{"s":"images/works/hd-3edeca3a3c6007c8d89de926.jpg","w":5120,"h":2880,"cats":["外景"],"c":"普通作品009"},{"s":"images/works/hd-0cd7561599409d4a4465254e.jpg","w":1600,"h":2400,"cats":["外景"],"c":"普通作品010"},{"s":"images/works/hd-7a7e9a49b4e088ff7aca29ca.jpg","w":3276,"h":5120,"cats":["外景"],"c":"普通作品011"},{"s":"images/works/hd-3b84a4b639daa7c6249985c5.jpg","w":4096,"h":2730,"cats":["外景"],"c":"普通作品012"},{"s":"images/works/hd-840b5de7cb0c83d6a6ea1fb1.jpg","w":4096,"h":2730,"cats":["外景"],"c":"普通作品013"},{"s":"images/works/hd-228ca14c3ec943564612f34b.jpg","w":5120,"h":2195,"cats":["外景"],"c":"普通作品015"},{"s":"images/works/hd-3552594ca0bce9d48ea8135f.jpg","w":2678,"h":1600,"cats":["外景"],"c":"普通作品017"},{"s":"images/works/hd-80db030056609260907df72a.jpg","w":4403,"h":2935,"cats":["外景"],"c":"普通作品018"},{"s":"images/works/hd-8fc7ebf492ca851f45c2de31.jpg","w":4403,"h":2477,"cats":["外景"],"c":"普通作品019"},{"s":"images/works/hd-dd9cfbe824fec071552482fc.jpg","w":5120,"h":2880,"cats":["外景"],"c":"普通作品020"},{"s":"images/works/hd-f82a8e6c3acfdf20fc0f78d8.jpg","w":5120,"h":2880,"cats":["外景"],"c":"普通作品021"},{"s":"images/works/hd-99d00c9e14988c666eee78a7.jpg","w":5120,"h":3413,"cats":["外景"],"c":"普通作品024"},{"s":"images/works/hd-02892bbb416cedf746d67399.jpg","w":5120,"h":2880,"cats":["外景"],"c":"普通作品025"},{"s":"images/works/hd-d61c3ab2493e69dcd82e7a38.jpg","w":4096,"h":2304,"cats":["外景"],"c":"普通作品026"},{"s":"images/works/hd-fde982fb64e12f61aa2e3201.jpg","w":5120,"h":2880,"cats":["棚子"],"c":"主图横屏01"},{"s":"images/works/hd-0da04ad7b0bde84c6b1939d6.jpg","w":3413,"h":5120,"cats":["棚子"],"c":"主图竖屏01"},{"s":"images/works/hd-f385d5adf4cf531d699f9279.jpg","w":3413,"h":5120,"cats":["棚子"],"c":"主图竖屏02"},{"s":"images/works/hd-606ebfaccb2a6e267119e467.jpg","w":5120,"h":2880,"cats":["棚子"],"c":"副图横屏01"},{"s":"images/works/hd-bb6ecf5f640d298e96717fb8.jpg","w":2524,"h":3786,"cats":["棚子"],"c":"副图竖屏01"},{"s":"images/works/hd-10de43154e2c30bd93cfb604.jpg","w":3413,"h":5120,"cats":["棚子"],"c":"副图竖屏02"},{"s":"images/works/hd-5ae429d27220a41f48e5e520.jpg","w":5120,"h":2880,"cats":["棚子"],"c":"副副图横屏01"},{"s":"images/works/hd-94f34feae4cf62cd5720ca08.jpg","w":5120,"h":2880,"cats":["棚子"],"c":"副副图横屏02"},{"s":"images/works/hd-f33373dd7570e76e657f9296.jpg","w":3413,"h":5120,"cats":["棚子"],"c":"普通作品002"},{"s":"images/works/hd-e6e9bfba99feb8454578c10b.jpg","w":2704,"h":1523,"cats":["棚子"],"c":"普通作品003"},{"s":"images/works/hd-806022848b99b0fbaaffc241.jpg","w":2865,"h":1612,"cats":["棚子"],"c":"普通作品004"},{"s":"images/works/hd-7362910dc0f550b660198c93.jpg","w":4403,"h":2935,"cats":["棚子"],"c":"普通作品005"},{"s":"images/works/hd-dc4de2fa3040eef61f88816e.jpg","w":2400,"h":1600,"cats":["棚子"],"c":"普通作品006"},{"s":"images/works/hd-4307a67c9d4b6e7c155a6024.jpg","w":2731,"h":4255,"cats":["棚子"],"c":"普通作品007"},{"s":"images/works/hd-18e3454229289544229f566c.jpg","w":5016,"h":3344,"cats":["棚子"],"c":"普通作品008"},{"s":"images/works/hd-910b0f2c3657dabce04a3426.jpg","w":5120,"h":3353,"cats":["棚子"],"c":"普通作品009"},{"s":"images/works/hd-2ad9f0b6e0e4c4be3d4bbf52.jpg","w":3413,"h":5120,"cats":["棚子"],"c":"普通作品010"},{"s":"images/works/hd-347f45039037ccdde8ce12c6.jpg","w":4403,"h":2935,"cats":["棚子"],"c":"普通作品011"},{"s":"images/works/hd-14809ec8bfa5bdc7a6c21e99.jpg","w":3414,"h":5120,"cats":["棚子"],"c":"普通作品012"},{"s":"images/works/hd-9ee8245bf98e2651e0546619.jpg","w":5120,"h":2881,"cats":["外景"],"c":"副副图横屏01"},{"s":"images/works/hd-97b69dfaca22269d7abf42ef.jpg","w":5120,"h":2880,"cats":["外景"],"c":"副副图横屏02"},{"s":"images/works/hd-d173fe2a21c9c37988f0ab32.jpg","w":4403,"h":2477,"cats":["外景"],"c":"副副图横屏03"},{"s":"images/works/hd-024032f94f6dc3d777b82829.jpg","w":5120,"h":3413,"cats":["外景"],"c":"DSC05376"},{"s":"images/works/hd-c657780b89e4991caa7683e1.jpg","w":5120,"h":2880,"cats":["外景"],"c":"DSC05380"},{"s":"images/works/hd-b862b4dcef08b8fe84b15cb1.jpg","w":3414,"h":5120,"cats":["外景"],"c":"DSC06945"},{"s":"images/works/hd-2ece688315c52113f69a7023.jpg","w":5120,"h":2880,"cats":["棚子"],"c":"副副图横屏03"},{"s":"images/works/hd-d3a92d673f8eb3014b91ea74.jpg","w":5120,"h":3413,"cats":["棚子"],"c":"DSC03643"},{"s":"images/works/hd-5180c19bd6540e26204799dd.jpg","w":3413,"h":5120,"cats":["棚子"],"c":"DSC03649"},{"s":"images/works/hd-1226a877f60a66b2c861d4c4.jpg","w":5120,"h":3413,"cats":["棚子"],"c":"DSC06219"},{"s":"images/works/hd-20c4fa28d9f40aafa309a3ee.jpg","w":5120,"h":2880,"cats":["棚子"],"c":"客单例图"},{"s":"images/works/hd-4dbc2a44696e1ca79501d92c.jpg","w":5120,"h":2880,"cats":["棚子"],"c":"客单例图"},{"s":"images/works/hd-d910105b4497c85f29ab6adc.jpg","w":3413,"h":5120,"cats":["棚子"],"c":"客单例图"},{"s":"images/works/hd-4780a4116324454790d017bd.jpg","w":5120,"h":3414,"cats":["棚子"],"c":"微信图片_20261116022959_30608_290"},{"s":"images/works/hd-e51eb1a887b3787cb15a4829.jpg","w":3407,"h":5120,"cats":["棚子"],"c":"微信图片_20261116231728_30853_290"},{"s":"images/works/hd-53e0a8dca70a8d609a92c227.jpg","w":2730,"h":4096,"cats":["棚子"],"c":"微信图片_20261116231728_30855_290"},{"s":"images/works/hd-3882e283859e2c317b45ee9b.jpg","w":5120,"h":2880,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-f842d0a03d75d5d5f598875a.jpg","w":5120,"h":2881,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-9a826b6923f85b258510314f.jpg","w":5120,"h":3413,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-58eb6a0e4c0b59c4c2dddc91.jpg","w":5120,"h":2880,"cats":["外景"],"c":"副图横屏02"},{"s":"images/works/hd-3461aa26ef980c2f41381bdf.jpg","w":5120,"h":2880,"cats":["外景"],"c":"副图横屏03"},{"s":"images/works/hd-24af83eae95f227a0ba6ca49.jpg","w":5120,"h":2880,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-a30691ea11ff3ac965e3a182.jpg","w":4403,"h":2935,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-f3a943ca8bc30a2d7f585df0.jpg","w":5120,"h":2880,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-3b4f87d1b6e6d1a4e9b2094c.jpg","w":5120,"h":2880,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-15e5bfcf8c43236b692cea49.jpg","w":5120,"h":2880,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-3be771cccb189b1aaa53f0e3.jpg","w":5120,"h":2881,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-47d2de754289017940e41506.jpg","w":5120,"h":2881,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-e9413235a21b114bf1b3b24c.jpg","w":5120,"h":2880,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-4b88aa2154cf1083b3bdda27.jpg","w":5120,"h":2880,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-e077307f4a073fbcf2ce1782.jpg","w":5120,"h":2881,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-9d903b33aa6600041cef9ff7.jpg","w":5120,"h":2880,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-eca616ac312f9eaef420125f.jpg","w":5120,"h":2881,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-05ab0957952b9598513e931e.jpg","w":5120,"h":2881,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-f2c4163183b8595beb01e1f6.jpg","w":5120,"h":3413,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-c7127f545d657f66e7fdede3.jpg","w":5120,"h":2881,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-e2af35744b7a4e95e93674d2.jpg","w":5120,"h":2880,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-4096ca1c4191ca70cd97dc50.jpg","w":5120,"h":2881,"cats":["外景"],"c":"客单例图"},{"s":"images/works/hd-115ca21cda5c2ebaa87eccb3.webp","w":4096,"h":2730,"cats":["棚子"],"c":"客单例图"},{"s":"images/works/hd-fa55737cd4503fc5ea2362c7.jpg","w":5120,"h":3413,"cats":["棚子"],"c":"客单例图"}]},{"key":"changzhao","cats":["亮灰","暗调"],"fixed":{"亮灰":["images/works/hd-e095036d672d75336ebaa4c3.jpg","images/works/hd-b707f2a7b8b791ab8f3633f6.jpg","images/works/hd-6360c8a4639e3a2f33a51db6.jpg"],"暗调":["images/works/hd-1577601221a8c8dff7f6655f.jpg","images/works/hd-14a14ca8f63a4d07d94e2ff4.jpg","images/works/hd-2af1a2f67996c4f1ab080e15.jpg"],"all":["images/works/hd-e095036d672d75336ebaa4c3.jpg","images/works/hd-b707f2a7b8b791ab8f3633f6.jpg","images/works/hd-6360c8a4639e3a2f33a51db6.jpg","images/works/hd-1577601221a8c8dff7f6655f.jpg","images/works/hd-14a14ca8f63a4d07d94e2ff4.jpg","images/works/hd-2af1a2f67996c4f1ab080e15.jpg"]},"secondary":{"亮灰":["images/works/hd-4795294ba1b576c7fc6a2737.jpg","images/works/hd-eae683080edb5be0752653fc.jpg","images/works/hd-f033e9ff66f5c5d281d3784c.jpg"],"暗调":["images/works/hd-7be6a88935086344aa69eeb9.jpg","images/works/hd-6699bfba5ba45bc60a186f84.jpg","images/works/hd-469c3fac6fc3888cd5c965d6.jpg"],"all":["images/works/hd-4795294ba1b576c7fc6a2737.jpg","images/works/hd-eae683080edb5be0752653fc.jpg","images/works/hd-f033e9ff66f5c5d281d3784c.jpg","images/works/hd-7be6a88935086344aa69eeb9.jpg","images/works/hd-6699bfba5ba45bc60a186f84.jpg","images/works/hd-469c3fac6fc3888cd5c965d6.jpg"]},"tertiary":{"亮灰":["images/works/hd-f69051748173a7dd4b38caa0.jpg"],"暗调":[],"all":["images/works/hd-f69051748173a7dd4b38caa0.jpg"]},"images":[{"s":"images/works/hd-e095036d672d75336ebaa4c3.jpg","w":5120,"h":2880,"cats":["亮灰"],"c":"主图横屏01"},{"s":"images/works/hd-b707f2a7b8b791ab8f3633f6.jpg","w":3414,"h":5120,"cats":["亮灰"],"c":"主图竖屏01"},{"s":"images/works/hd-6360c8a4639e3a2f33a51db6.jpg","w":3413,"h":5120,"cats":["亮灰"],"c":"主图竖屏02"},{"s":"images/works/hd-4795294ba1b576c7fc6a2737.jpg","w":5120,"h":3413,"cats":["亮灰"],"c":"副图横屏01"},{"s":"images/works/hd-eae683080edb5be0752653fc.jpg","w":3414,"h":5120,"cats":["亮灰"],"c":"副图竖屏02"},{"s":"images/works/hd-f033e9ff66f5c5d281d3784c.jpg","w":3413,"h":5120,"cats":["亮灰"],"c":"副图竖屏03"},{"s":"images/works/hd-18fe952eeb94b796615d8ded.jpg","w":3350,"h":5028,"cats":["亮灰"],"c":"普通作品001"},{"s":"images/works/hd-5a61c828a2429176924575c3.jpg","w":5120,"h":2880,"cats":["亮灰"],"c":"普通作品002"},{"s":"images/works/hd-ee277c5eed6af76b4c8ea3b3.jpg","w":3694,"h":4954,"cats":["亮灰"],"c":"普通作品02"},{"s":"images/works/hd-32e726535bdff5830539c25b.jpg","w":3440,"h":5120,"cats":["亮灰"],"c":"普通作品003"},{"s":"images/works/hd-4020150f032969a707035846.jpg","w":5120,"h":2880,"cats":["亮灰"],"c":"普通作品004"},{"s":"images/works/hd-89f39604e69065f0357d742e.jpg","w":3413,"h":5120,"cats":["亮灰"],"c":"普通作品005"},{"s":"images/works/hd-7bb36245576d3baaa13c5039.jpg","w":2935,"h":4403,"cats":["亮灰"],"c":"普通作品006"},{"s":"images/works/hd-326f330abc7ca02cf9068ec4.jpg","w":2935,"h":4403,"cats":["亮灰"],"c":"普通作品007"},{"s":"images/works/hd-284d4da5ade436ccfaeb0a0f.jpg","w":5059,"h":3372,"cats":["亮灰"],"c":"普通作品008"},{"s":"images/works/hd-86cb11ec804ae3490b333077.jpg","w":2932,"h":4397,"cats":["亮灰"],"c":"普通作品009"},{"s":"images/works/hd-2e3aefbc3d5faa5eb487b37f.jpg","w":2400,"h":1800,"cats":["亮灰"],"c":"普通作品010"},{"s":"images/works/hd-dd6bbc003529ddab260a77b0.jpg","w":3405,"h":5107,"cats":["亮灰"],"c":"普通作品011"},{"s":"images/works/hd-9c2597396c405ddc27901558.jpg","w":5120,"h":2699,"cats":["亮灰"],"c":"普通作品012"},{"s":"images/works/hd-bbf860f96cb74e6de7c6eca9.jpg","w":5120,"h":3413,"cats":["亮灰"],"c":"普通作品013"},{"s":"images/works/hd-42eedd978a7c9d4b6c89dc92.jpg","w":5120,"h":2880,"cats":["亮灰"],"c":"普通作品014"},{"s":"images/works/hd-3d06fd2fb1b561d47762b303.jpg","w":3413,"h":5120,"cats":["亮灰"],"c":"普通作品015"},{"s":"images/works/hd-1778c982831d0b2aa20d7e57.jpg","w":5120,"h":2880,"cats":["亮灰"],"c":"普通作品016"},{"s":"images/works/hd-73bb7bcc149dda62de21b0f9.jpg","w":3413,"h":5120,"cats":["亮灰"],"c":"普通作品017"},{"s":"images/works/hd-a4d6ddd452ebc7f6a53bfaa8.jpg","w":4856,"h":2732,"cats":["亮灰"],"c":"普通作品018"},{"s":"images/works/hd-62f40ad647308e6775f0d158.jpg","w":3318,"h":4978,"cats":["亮灰"],"c":"普通作品019"},{"s":"images/works/hd-bf04c50e9b63effb75667fa7.jpg","w":5120,"h":2880,"cats":["亮灰"],"c":"普通作品020"},{"s":"images/works/hd-4157300b2328b5fea3f3d1b3.jpg","w":3413,"h":5120,"cats":["亮灰"],"c":"普通作品022"},{"s":"images/works/hd-162fec00a72b2c917e7b3bb4.jpg","w":2935,"h":4403,"cats":["亮灰"],"c":"普通作品023"},{"s":"images/works/hd-1577601221a8c8dff7f6655f.jpg","w":5120,"h":2880,"cats":["暗调"],"c":"主图横屏01"},{"s":"images/works/hd-14a14ca8f63a4d07d94e2ff4.jpg","w":2730,"h":4096,"cats":["暗调"],"c":"主图竖屏01"},{"s":"images/works/hd-2af1a2f67996c4f1ab080e15.jpg","w":2906,"h":4359,"cats":["暗调"],"c":"主图竖屏03"},{"s":"images/works/hd-7be6a88935086344aa69eeb9.jpg","w":5120,"h":2880,"cats":["暗调"],"c":"副图横屏01"},{"s":"images/works/hd-6699bfba5ba45bc60a186f84.jpg","w":3416,"h":5120,"cats":["暗调"],"c":"副图竖屏01"},{"s":"images/works/hd-469c3fac6fc3888cd5c965d6.jpg","w":3413,"h":5120,"cats":["暗调"],"c":"副图竖屏02 "},{"s":"images/works/hd-fc040b7f5db6636978c39b14.jpg","w":5120,"h":3413,"cats":["暗调"],"c":"普通作品001"},{"s":"images/works/hd-2cdce8f5b6ad66e753be42fa.jpg","w":2458,"h":3682,"cats":["暗调"],"c":"普通作品02"},{"s":"images/works/hd-dfd51dda5ade0e9a02f066b6.jpg","w":5120,"h":2880,"cats":["暗调"],"c":"普通作品003"},{"s":"images/works/hd-68b133a1cd042374104cfe34.jpg","w":4096,"h":2304,"cats":["暗调"],"c":"普通作品004"},{"s":"images/works/hd-1c8c1f06854a2cfac5aac2d3.jpg","w":2730,"h":4096,"cats":["暗调"],"c":"普通作品005"},{"s":"images/works/hd-4a9dd97bab31e6b435270fc3.jpg","w":5120,"h":2880,"cats":["暗调"],"c":"普通作品006"},{"s":"images/works/hd-d0b039b0cb1ddd8cc27785e2.jpg","w":3840,"h":2159,"cats":["暗调"],"c":"普通作品007"},{"s":"images/works/hd-9ca46e3d621762687de7453e.jpg","w":5120,"h":2880,"cats":["暗调"],"c":"普通作品008"},{"s":"images/works/hd-bd8f3457e5d2e259c1dd2db8.jpg","w":5120,"h":2880,"cats":["暗调"],"c":"普通作品009"},{"s":"images/works/hd-e55cce767a5128e288edcecb.jpg","w":5120,"h":3413,"cats":["暗调"],"c":"普通作品010"},{"s":"images/works/hd-cec2822993cf455a3798d599.jpg","w":5120,"h":2880,"cats":["暗调"],"c":"普通作品011"},{"s":"images/works/hd-0d3d04824dd76e0be9996985.jpg","w":3413,"h":5120,"cats":["暗调"],"c":"普通作品012"},{"s":"images/works/hd-dde893dab8eca14c1c94b5ca.jpg","w":5120,"h":2194,"cats":["暗调"],"c":"普通作品013"},{"s":"images/works/hd-5c60bd3bf584be00ce72ebaf.jpg","w":5120,"h":2880,"cats":["暗调"],"c":"普通作品014"},{"s":"images/works/hd-00aa73910e4637cf188d3a99.jpg","w":4096,"h":2730,"cats":["暗调"],"c":"普通作品015"},{"s":"images/works/hd-f69051748173a7dd4b38caa0.jpg","w":5120,"h":2880,"cats":["亮灰"],"c":"DSC04551_(2)_(2)"},{"s":"images/works/hd-dbc83533e0c28fc235ef84d0.jpg","w":2935,"h":4403,"cats":["暗调"],"c":"_DSC1516_(2)"}]},{"key":"texiao","cats":[],"fixed":{"all":["images/works/hd-6603a5b4ac24537a8ef026f2.jpg","images/works/hd-18fe952eeb94b796615d8ded.jpg","images/works/hd-2cdce8f5b6ad66e753be42fa.jpg"]},"secondary":{"all":["images/works/hd-0f0f7d6a4a0070e54609242e.jpg","images/works/hd-86cb11ec804ae3490b333077.jpg","images/works/hd-facbf9ea60782e1a6e586ca2.jpg"]},"tertiary":{"all":["images/works/hd-24c954b1e10a03f188e30ce0.jpg","images/works/hd-3688a4f420f4d349794a0c26.jpg","images/works/hd-a2fec3520aba7c6688dd51bd.jpg"]},"images":[{"s":"images/works/hd-6603a5b4ac24537a8ef026f2.jpg","w":5120,"h":2880,"cats":[],"c":"主图横屏01"},{"s":"images/works/hd-18fe952eeb94b796615d8ded.jpg","w":3350,"h":5028,"cats":[],"c":"主图竖屏01"},{"s":"images/works/hd-2cdce8f5b6ad66e753be42fa.jpg","w":2458,"h":3682,"cats":[],"c":"主图竖屏02"},{"s":"images/works/hd-0f0f7d6a4a0070e54609242e.jpg","w":5120,"h":2880,"cats":[],"c":"副图横屏01"},{"s":"images/works/hd-86cb11ec804ae3490b333077.jpg","w":2932,"h":4397,"cats":[],"c":"副图竖屏01"},{"s":"images/works/hd-facbf9ea60782e1a6e586ca2.jpg","w":3414,"h":5120,"cats":[],"c":"副图竖屏02"},{"s":"images/works/hd-24c954b1e10a03f188e30ce0.jpg","w":5120,"h":2880,"cats":[],"c":"副副横屏01"},{"s":"images/works/hd-3688a4f420f4d349794a0c26.jpg","w":5120,"h":3413,"cats":[],"c":"副副横屏02"},{"s":"images/works/hd-162fec00a72b2c917e7b3bb4.jpg","w":2935,"h":4403,"cats":[],"c":"普通作品002"},{"s":"images/works/hd-edf04a66173ed88dfbd67d7a.jpg","w":5120,"h":2880,"cats":[],"c":"普通作品004"},{"s":"images/works/hd-0f3b918e7145b1b2ec86f6d9.jpg","w":5120,"h":2194,"cats":[],"c":"普通作品006"},{"s":"images/works/hd-49f7ecbc1d4e809d495373b1.jpg","w":5120,"h":2880,"cats":[],"c":"普通作品007"},{"s":"images/works/hd-c20cb03c33ee32a833d64832.jpg","w":5120,"h":2194,"cats":[],"c":"普通作品008"},{"s":"images/works/hd-f033e9ff66f5c5d281d3784c.jpg","w":3413,"h":5120,"cats":[],"c":"普通作品009"},{"s":"images/works/hd-0d973bedc9745fa43f1948e6.jpg","w":5120,"h":2880,"cats":[],"c":"普通作品010"},{"s":"images/works/hd-14a14ca8f63a4d07d94e2ff4.jpg","w":2730,"h":4096,"cats":[],"c":"普通作品011"},{"s":"images/works/hd-3e3742fd6bea074f6e39760d.jpg","w":5120,"h":2880,"cats":[],"c":"普通作品012"},{"s":"images/works/hd-f9cb705942ac661973c9c7d1.jpg","w":2880,"h":5120,"cats":[],"c":"普通作品013"},{"s":"images/works/hd-166509108fce5639307ab7d6.jpg","w":5120,"h":2880,"cats":[],"c":"普通作品014"},{"s":"images/works/hd-bc8ea40e63e21dbd7228eda8.jpg","w":5120,"h":2947,"cats":[],"c":"普通作品015"},{"s":"images/works/hd-dfd51dda5ade0e9a02f066b6.jpg","w":5120,"h":2880,"cats":[],"c":"普通作品016"},{"s":"images/works/hd-7c84cbb7f6def017a034bfb5.jpg","w":5120,"h":2880,"cats":[],"c":"普通作品017"},{"s":"images/works/hd-4020150f032969a707035846.jpg","w":5120,"h":2880,"cats":[],"c":"普通作品018"},{"s":"images/works/hd-d3cc63740fd6feceaca3aa42.jpg","w":2605,"h":3861,"cats":[],"c":"普通作品019"},{"s":"images/works/hd-916918c2f1a45fa728f51182.jpg","w":5120,"h":2880,"cats":[],"c":"普通作品020"},{"s":"images/works/hd-b31dbf37f6f1af3224817337.jpg","w":2880,"h":5120,"cats":[],"c":"普通作品21"},{"s":"images/works/hd-a2fec3520aba7c6688dd51bd.jpg","w":5120,"h":3413,"cats":[],"c":"副副横屏03"},{"s":"images/works/hd-89b664e88832ac67271d3acb.jpg","w":5120,"h":2880,"cats":[],"c":"DSC00426"},{"s":"images/works/hd-1d75917202382ce60e60c946.jpg","w":2936,"h":4403,"cats":[],"c":"DSC03179"},{"s":"images/works/hd-f69051748173a7dd4b38caa0.jpg","w":5120,"h":2880,"cats":[],"c":"DSC04551_(2)_(2)"},{"s":"images/works/hd-7860126b9ecfe53844f18181.jpg","w":5120,"h":2880,"cats":[],"c":"冬雪黑执事"},{"s":"images/works/hd-dbc83533e0c28fc235ef84d0.jpg","w":2935,"h":4403,"cats":[],"c":"客单例图"}]}];

// ===== 灯箱 =====
const QQ_UA=navigator.userAgent||'';
const QQ_LOW_MEMORY=/(?:M?QQBrowser|QQ\/|TBS\/|X5|V1_AND_SQ|TIM\/)/i.test(QQ_UA)||!!window.mqq||!!window.QQJSBridge;
const COARSE_POINTER=window.matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
const MOBILE_DEVICE=/(?:Android|iPhone|iPad|iPod|HarmonyOS|Mobile)/i.test(QQ_UA)||window.matchMedia('(max-width: 900px)').matches||(COARSE_POINTER&&window.matchMedia('(max-width: 1180px)').matches);
if(QQ_LOW_MEMORY)document.body.classList.add('qq-low-memory');
if(MOBILE_DEVICE)document.body.classList.add('mobile-device');
const lb=document.getElementById('lb'),lbImg=document.getElementById('lbImg'),lbStatus=document.getElementById('lbStatus'),lbCount=document.getElementById('lbCount'),lbCloseBtn=document.getElementById('lbClose'),lbRetry=document.getElementById('lbRetry');
let cur=[],curPreviewSources=[],idx=0,lbReleaseTimer=0,lbObjectUrl='',lbAbort=null,lbPendingImage=null,lbLoadToken=0,lightboxSuspended=false;
const lightboxDialog=createDialogController(lb,lbCloseBtn,closeLb);
function releaseLightboxImage(){
  if(lbAbort){lbAbort.abort();lbAbort=null}
  if(lbPendingImage){lbPendingImage.onload=null;lbPendingImage.onerror=null;lbPendingImage.removeAttribute('src');lbPendingImage=null}
  lbImg.onload=null;lbImg.onerror=null;
  lbImg.removeAttribute('src');
  if(lbObjectUrl){URL.revokeObjectURL(lbObjectUrl);lbObjectUrl=''}
  lb.classList.remove('is-loading','has-error');lbRetry.hidden=true;
}
function loadMobileLightboxImage(src,previewSrc){
  const token=++lbLoadToken;
  releaseLightboxImage();
  const current=cur[idx];
  if(current){lbImg.width=current.w;lbImg.height=current.h}
  const preview=previewSrc||thumbOf(src,true);
  const currentRequest=()=>token===lbLoadToken&&lb.classList.contains('show');
  const failed=()=>{
    if(!currentRequest())return;
    lbImg.onload=null;lbImg.onerror=null;lbImg.src=preview;
    lb.classList.remove('is-loading');lb.classList.add('has-error');
    lbStatus.textContent='当前显示预览图，高清图加载失败';lbRetry.hidden=false;
  };
  // Reuse the selected thumbnail immediately. Keep QQ/mobile off the Blob path.
  lbImg.src=preview;
  lbStatus.textContent='当前显示预览图，高清图加载中…';lb.classList.add('is-loading');
  const full=new Image();lbPendingImage=full;
  full.decoding='async';full.fetchPriority='high';
  full.onload=()=>{
    if(!currentRequest())return;
    full.onload=null;full.onerror=null;if(lbPendingImage===full)lbPendingImage=null;
    lbImg.onload=()=>{
      if(!currentRequest())return;
      lbImg.onload=null;lbImg.onerror=null;
      lb.classList.remove('is-loading','has-error');lbRetry.hidden=true;
    };
    lbImg.onerror=failed;lbImg.src=src;
  };
  full.onerror=()=>{
    full.onload=null;full.onerror=null;if(lbPendingImage===full)lbPendingImage=null;
    failed();
  };
  full.src=src;
}
async function loadDesktopLightboxImage(src,previewSrc){
  releaseLightboxImage();
  const token=++lbLoadToken;
  lbStatus.textContent='高清展示图加载中…';lb.classList.add('is-loading');
  const preview=previewSrc||thumbOf(src,false),current=cur[idx];
  if(current){lbImg.width=current.w;lbImg.height=current.h}
  lbImg.src=preview;
  // Show the thumbnail while the selected full image starts downloading immediately.
  const controller=new AbortController();lbAbort=controller;
  try{
    const response=await fetch(src,{cache:'force-cache',signal:controller.signal,priority:'high'});
    if(!response.ok)throw new Error('image');
    const blob=await response.blob();
    if(token!==lbLoadToken||!lb.classList.contains('show'))return;
    const objectUrl=URL.createObjectURL(blob);lbObjectUrl=objectUrl;
    await new Promise((resolve,reject)=>{
      const decoded=new Image();
      decoded.onload=resolve;decoded.onerror=()=>reject(new Error('image-decode'));
      decoded.src=objectUrl;
    });
    if(token!==lbLoadToken||!lb.classList.contains('show'))return;
    lbImg.src=objectUrl;
    lb.classList.remove('is-loading','has-error');lbRetry.hidden=true;
  }catch(error){
    if(error.name!=='AbortError'&&token===lbLoadToken&&lb.classList.contains('show')){
      lbImg.onload=null;lbImg.onerror=null;lbImg.src=preview;
      lb.classList.remove('is-loading');lb.classList.add('has-error');
      lbStatus.textContent='高清展示图加载失败，当前显示预览图';lbRetry.hidden=false;
    }
  }finally{
    if(lbAbort===controller)lbAbort=null;
  }
}
function loadLightboxImage(src,previewSrc){
  lightboxSuspended=false;
  releaseOriginalWarm();
  if(MOBILE_DEVICE||QQ_LOW_MEMORY)loadMobileLightboxImage(src,previewSrc);
  else loadDesktopLightboxImage(src,previewSrc);
}
function show(i){
  clearTimeout(lbReleaseTimer);
  const opening=!lb.classList.contains('show');
  const opener=document.activeElement;
  idx=(i+cur.length)%cur.length;
  lb.classList.add('show');lb.setAttribute('aria-hidden','false');
  lbImg.alt='慕言的 COS 摄影作品大图，第 '+(idx+1)+' 张';
  lbCount.textContent=(idx+1)+' / '+cur.length;loadLightboxImage(cur[idx].s,curPreviewSources[idx]);
  if(opening)lightboxDialog.open(opener);
}
function closeLb(){
  lightboxSuspended=false;
  lb.classList.remove('show');lb.setAttribute('aria-hidden','true');
  lightboxDialog.close({resume:false});
  clearTimeout(lbReleaseTimer);
  lbReleaseTimer=setTimeout(()=>{
    if(!lb.classList.contains('show')){lbLoadToken++;releaseLightboxImage();cur=[];curPreviewSources=[];resumeCurrentOriginalWarm()}
  },240);
}
lbCloseBtn.addEventListener('click',closeLb);
lbRetry.addEventListener('click',e=>{
  e.stopPropagation();
  if(!lb.classList.contains('show')||!cur[idx])return;
  lbCloseBtn.focus({preventScroll:true});
  loadLightboxImage(cur[idx].s,curPreviewSources[idx]);
});
document.getElementById('lbPrev').addEventListener('click',e=>{e.stopPropagation();show(idx-1)});
document.getElementById('lbNext').addEventListener('click',e=>{e.stopPropagation();show(idx+1)});
lb.addEventListener('click',e=>{if(e.target===lb)closeLb()});
document.addEventListener('keydown',e=>{
  if(!lb.classList.contains('show'))return;
  if(e.key==='ArrowLeft')show(idx-1);
  if(e.key==='ArrowRight')show(idx+1);
});

// ===== 画廊：首批主图、次批副图优先、第三批副副图加随机横屏，之后按原队列轮播 =====
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function poolOf(g){return g.cat==='all'?g.images:g.images.filter(x=>x.cats.includes(g.cat))}
function thumbOf(src,mobile=window.innerWidth<=900){
  return src.replace(/^images\//,mobile?'images/thumbs-mobile/':'images/thumbs/').replace(/\.[^.]+$/,'.webp')
}
function waitForImage(image,timeout=4000){
  return new Promise(resolve=>{
    if(image.complete){resolve();return}
    let settled=false,timer=0;
    const done=()=>{
      if(settled)return;settled=true;clearTimeout(timer);
      image.removeEventListener('load',done);image.removeEventListener('error',done);resolve();
    };
    if(timeout>0)timer=setTimeout(done,timeout);
    image.addEventListener('load',done,{once:true});image.addEventListener('error',done,{once:true});
  });
}
let qrAssetsPromise=null,originalWarmController=null,originalWarmTimer=0,originalWarmToken=0;
const warmedOriginals=new Set();
const ORIGINAL_WARM_LIMITS={images:2,batch:8*1024*1024,visit:12*1024*1024};
const originalWarmUsage={bytes:0,attempts:0},batchWarmUsage=new WeakMap();
function loadQrAssets(){
  if(qrAssetsPromise)return qrAssetsPromise;
  const images=[...document.querySelectorAll('.nav img,.hero img,img.qr,img.social-code-image')];
  const load=image=>{if(image.matches('img.qr,img.social-code-image'))image.fetchPriority='low';image.loading='eager';return waitForImage(image)};
  const started=QQ_LOW_MEMORY
    ?images.reduce((chain,image)=>chain.then(()=>load(image)),Promise.resolve())
    :Promise.all(images.map(load));
  // A timeout may start the next QR, but HD waits for all actual image requests to settle.
  qrAssetsPromise=started.then(()=>Promise.all(images.map(image=>waitForImage(image,0))));
  return qrAssetsPromise;
}
function releaseOriginalWarm(){
  originalWarmToken++;
  clearTimeout(originalWarmTimer);originalWarmTimer=0;
  if(originalWarmController){originalWarmController.abort();originalWarmController=null}
}
function canWarmOriginals(){
  if(!thumbnailWarmReady||thumbnailWarmRun||document.hidden||lb.classList.contains('show')||document.body.classList.contains('dialog-is-open')||!window.fetch||!window.AbortController)return false;
  return true;
}
function foregroundImagesReady(){
  const cards=[...document.querySelectorAll('.work-panel.active .card img')];
  const supporting=[...document.querySelectorAll('.nav img,.hero img,img.qr,img.social-code-image')];
  return cards.length>0&&cards.every(image=>image.complete&&image.naturalWidth>0)&&supporting.every(image=>image.complete&&image.naturalWidth>0);
}
function scheduleOriginalWarm(batch){
  releaseOriginalWarm();
  if(!canWarmOriginals()||!foregroundImagesReady())return;
  const token=originalWarmToken;
  let usage=batchWarmUsage.get(batch);
  if(!usage){usage={bytes:0,attempts:0};batchWarmUsage.set(batch,usage)}
  const run=async()=>{
    // Sequentially cache this displayed batch only, regardless of network type.
    // Do not construct Images, object URLs or pixel buffers for background HD.
    for(const image of batch){
      if(token!==originalWarmToken||!canWarmOriginals())break;
      if(usage.attempts>=ORIGINAL_WARM_LIMITS.images)break;
      if(warmedOriginals.has(image.s))continue;
      const bytes=typeof ORIGINAL_IMAGE_BYTES==='undefined'?0:ORIGINAL_IMAGE_BYTES[image.s];
      // Unknown/stale sizes are never guessed. Reserve the full payload before
      // dispatch; aborted attempts keep their reservation to bound repeated work.
      if(!Number.isSafeInteger(bytes)||bytes<=0||usage.bytes+bytes>ORIGINAL_WARM_LIMITS.batch||originalWarmUsage.bytes+bytes>ORIGINAL_WARM_LIMITS.visit)continue;
      usage.attempts++;usage.bytes+=bytes;originalWarmUsage.attempts++;originalWarmUsage.bytes+=bytes;
      const controller=new AbortController();originalWarmController=controller;
      try{
        const response=await fetch(image.s,{cache:'force-cache',signal:controller.signal,priority:'low'});
        if(!response.ok)throw new Error('preload-http');
        const declared=Number(response.headers.get('Content-Length'));
        if(declared>0&&declared!==bytes){controller.abort();throw new Error('preload-size-changed')}
        if(response.body&&response.body.getReader){
          const reader=response.body.getReader();
          let received=0;
          try{
            while(true){const part=await reader.read();if(part.done)break;received+=part.value.byteLength;if(received>bytes){controller.abort();throw new Error('preload-budget')}}
            if(received!==bytes)throw new Error('preload-size-changed');
          }
          finally{reader.releaseLock()}
        }else{controller.abort();throw new Error('preload-stream-unavailable')}
        if(token===originalWarmToken&&!controller.signal.aborted)warmedOriginals.add(image.s);
      }catch(error){
        controller.abort();
        // A slow/failed background download must never stop the page or retry in a loop.
        if(token!==originalWarmToken)break;
      }finally{
        if(originalWarmController===controller)originalWarmController=null;
      }
    }
  };
  originalWarmTimer=setTimeout(()=>{
    originalWarmTimer=0;
    if(token===originalWarmToken&&canWarmOriginals())run();
  },0);
}
function resumeCurrentOriginalWarm(){
  const g=GALLERIES.find(item=>item.key===activeWorks);
  if(g&&g.shown.length&&foregroundImagesReady())scheduleOriginalWarm(g.shown);
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)releaseAllImageMemory();else restoreVisibleImages();
});
window.addEventListener('pageshow',()=>setTimeout(restoreVisibleImages,0));
document.addEventListener('resume',restoreVisibleImages);
const warmConnection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
if(warmConnection&&warmConnection.addEventListener)warmConnection.addEventListener('change',()=>{
  releaseOriginalWarm();resumeCurrentOriginalWarm();
});
function makeQueue(pool,avoid){
  const blocked=new Set(avoid||[]);
  return shuffle(pool.filter(x=>!blocked.has(x.s))).concat(shuffle(pool.filter(x=>blocked.has(x.s))));
}
function galleryRows(batch){
  const landscapes=batch.filter(image=>image.w>=image.h),portraits=batch.filter(image=>image.w<image.h);
  if(batch.length===3&&landscapes.length===1&&portraits.length===2)return[[landscapes[0]],[portraits[0],portraits[1]]];
  if(batch.length<=3&&landscapes.length===batch.length)return landscapes.map(image=>[image]);
  if(batch.length===4&&portraits.length===4)return[portraits.slice(0,2),portraits.slice(2,4)];
  if(batch.length===6&&landscapes.length===2&&portraits.length===4)return[[landscapes[0]],[portraits[0],portraits[1]],[landscapes[1]],[portraits[2],portraits[3]]];
  if(batch.length===6&&landscapes.length===6)return[landscapes.slice(0,2),landscapes.slice(2,4),landscapes.slice(4,6)];
  const rows=[];
  for(let i=0;i<landscapes.length;i+=2)rows.push(landscapes.slice(i,i+2));
  for(let i=0;i<portraits.length;i+=2)rows.push(portraits.slice(i,i+2));
  return rows;
}
function arrangeBatch(batch){return galleryRows(batch).flat()}
const PORTRAIT_RATIO_TOLERANCE=.035;
const FOLDER_BATCH_SHAPES=[[1,2],[3,0]];
function structuredShape(pool,preferred,shapes=[...FOLDER_BATCH_SHAPES,[0,4]]){
  const available=[...new Map([...(preferred||[]),...pool].map(image=>[image.s,image])).values()];
  const landscapes=available.filter(image=>image.w>=image.h).length,portraits=available.length-landscapes;
  return shapes.find(([wide,tall])=>landscapes>=wide&&portraits>=tall)||null;
}
function pickStructured(queue,pool,preferred,previous,shape=structuredShape(queue,preferred)||structuredShape(pool,preferred)){
  const queueAfter=queue.slice(),chosen=[],used=new Set(),blocked=previous||new Set();
  if(!shape)return{batch:[],queueAfter,newlySeen:0};
  let newlySeen=0;
  const add=image=>{if(!image||used.has(image.s))return false;chosen.push(image);used.add(image.s);return true};
  const addPreferred=image=>{
    if(!add(image))return false;
    const queueIndex=queueAfter.findIndex(candidate=>candidate.s===image.s);
    if(queueIndex>=0){queueAfter.splice(queueIndex,1);newlySeen++}
    return true;
  };
  const takeSimilarPortraits=wanted=>{
    const preferredPaths=new Set((preferred||[]).map(image=>image.s));
    const uniquePortraits=allowPrevious=>[...new Map([...(preferred||[]),...queueAfter,...pool].map(image=>[image.s,image])).values()]
      .filter(image=>image.w<image.h&&!used.has(image.s)&&(allowPrevious||preferredPaths.has(image.s)||!blocked.has(image.s)));
    let candidates=uniquePortraits(false);
    if(candidates.length<wanted)candidates=uniquePortraits(true);
    const sorted=candidates.slice().sort((a,b)=>(a.w/a.h)-(b.w/b.h)),groups=[];
    const queuedPaths=new Set(queueAfter.map(image=>image.s));
    const anchor=(preferred||[]).find(image=>candidates.some(candidate=>candidate.s===image.s))||queueAfter.find(image=>candidates.some(candidate=>candidate.s===image.s));
    const addGroup=group=>{if(anchor&&!group.some(image=>image.s===anchor.s))return;const ratios=group.map(image=>image.w/image.h);groups.push({group,spread:Math.max(...ratios)-Math.min(...ratios),queued:group.filter(image=>queuedPaths.has(image.s)).length,preferred:group.filter(image=>preferredPaths.has(image.s)).length,tie:Math.random()})};
    if(wanted===2){for(let first=0;first<sorted.length;first++)for(let second=first+1;second<sorted.length;second++)addGroup([sorted[first],sorted[second]])}
    else for(let index=0;index+wanted<=sorted.length;index++)addGroup(sorted.slice(index,index+wanted));
    const ranked=groups;
    ranked.sort((a,b)=>b.preferred-a.preferred||b.queued-a.queued||Number(a.spread>PORTRAIT_RATIO_TOLERANCE)-Number(b.spread>PORTRAIT_RATIO_TOLERANCE)||a.spread-b.spread||a.tie-b.tie);
    const selected=ranked[0]?ranked[0].group:[];
    selected.forEach(image=>{
      const queueIndex=queueAfter.findIndex(candidate=>candidate.s===image.s);
      if(queueIndex>=0){queueAfter.splice(queueIndex,1);newlySeen++}
      add(image);
    });
    return selected.length;
  };
  const take=(portrait,wanted)=>{
    if(portrait&&wanted>1){takeSimilarPortraits(wanted);return}
    for(const image of preferred||[]){if(wanted<=0)break;if((image.w<image.h)===portrait&&addPreferred(image))wanted--}
    const fromQueue=avoidPrevious=>{
      while(wanted>0){
        const index=queueAfter.findIndex(image=>(image.w<image.h)===portrait&&!used.has(image.s)&&(!avoidPrevious||!blocked.has(image.s)));
        if(index<0)break;
        if(add(queueAfter.splice(index,1)[0])){wanted--;newlySeen++}
      }
    };
    fromQueue(true);fromQueue(false);
    while(wanted>0){
      const candidates=pool.filter(image=>(image.w<image.h)===portrait&&!used.has(image.s)&&!blocked.has(image.s));
      const fallback=candidates.length?candidates:pool.filter(image=>(image.w<image.h)===portrait&&!used.has(image.s));
      const image=shuffle(fallback)[0]||null;
      if(!add(image))break;
      wanted--;
    }
  };
  take(false,shape[0]);take(true,shape[1]);
  return{batch:arrangeBatch(chosen),queueAfter,newlySeen};
}
function fixedBatchSize(g){return g.cat==='all'&&g.cats.length?g.cats.length*3:3}
function fixedBatchOf(g){
  const paths=(g.fixed&&(g.fixed[g.cat]||g.fixed.all))||[],pool=poolOf(g);
  const allowed=new Set(pool.map(x=>x.s));
  const fixed=paths.map(path=>g.images.find(image=>image.s===path)).filter(image=>image&&allowed.has(image.s)).slice(0,fixedBatchSize(g));
  return arrangeBatch(fixed);
}
function folderBatchOf(g,state,phase){
  const tier=phase===2?'secondary':'tertiary',pool=poolOf(g);
  const pathsFor=batch=>g[batch]?.[g.cat]||g[batch]?.all||[];
  const preferred=pathsFor(tier).map(path=>pool.find(image=>image.s===path)).filter(Boolean);
  const configured=new Set(['fixed','secondary','tertiary'].flatMap(pathsFor));
  const random=pool.filter(image=>!configured.has(image.s));
  const reserved=new Set(phase===2?pathsFor('tertiary'):[]);
  const available=pool.filter(image=>!reserved.has(image.s));

  const wide=preferred.filter(image=>image.w>=image.h).length,tall=preferred.length-wide;
  const fit=([wideSlots,tallSlots])=>Math.min(wideSlots,wide)+Math.min(tallSlots,tall);
  const shapes=FOLDER_BATCH_SHAPES.slice().sort((a,b)=>fit(b)-fit(a));
  const previous=new Set(state.shown.map(image=>image.s));
  for(const candidates of [random,available,pool]){
    const shape=structuredShape(candidates,preferred,shapes);
    if(!shape)continue;
    const allowed=new Set(candidates.map(image=>image.s));
    const queue=state.queue.filter(image=>allowed.has(image.s));
    const unusedShape=structuredShape(queue,preferred,shapes);
    const chosenShape=unusedShape&&fit(unusedShape)===fit(shape)?unusedShape:shape;
    const picked=pickStructured(queue,candidates,preferred,previous,chosenShape);
    const selected=new Set(picked.batch.map(image=>image.s));
    return {...picked,queueAfter:state.queue.filter(image=>!selected.has(image.s)),crossed:false,phase};
  }
  return null;
}
function stateOf(g){
  if(!g.states[g.cat]){
    const pool=poolOf(g),fixed=fixedBatchOf(g);
    const fixedReady=fixed.length===fixedBatchSize(g);
    const shown=fixedReady?fixed:[],visited=new Set(shown.map(image=>image.s));
    const state={queue:makeQueue(pool.filter(image=>!visited.has(image.s))),shown,prepared:null,visited,seen:visited.size,phase:fixedReady?1:0};
    if(fixedReady)state.prepared=planBatch(g,state);
    g.states[g.cat]=state;
  }
  return g.states[g.cat];
}
function planBatch(g,state){
  if(state.phase===1||state.phase===2){
    return folderBatchOf(g,state,state.phase+1)||
      {batch:state.shown,queueAfter:state.queue,crossed:false,phase:state.phase};
  }
  const pool=poolOf(g),previous=new Set(state.shown.map(x=>x.s));
  let queue=state.queue.slice(),crossed=false;
  if(!queue.length){queue=makeQueue(pool,previous);crossed=true}
  return{...pickStructured(queue,pool,[],previous),crossed,phase:state.phase+1};
}
function commitPlan(state,plan){
  state.phase=plan.phase??state.phase+1;
  state.queue=plan.queueAfter;
  state.shown=plan.batch;
  if(plan.crossed)state.visited.clear();
  plan.batch.forEach(image=>state.visited.add(image.s));state.seen=state.visited.size;
}
// Warm current thumbnails first, then exactly one planned batch per filter.
// Planning never advances a queue: the refresh button consumes this same plan.
const thumbnailCache=new Map(),thumbnailJobs=[];
let thumbnailRequests=0,thumbnailWarmRun=null,thumbnailWarmRevision=0,thumbnailWarmReady=false;
function pumpThumbnailJobs(){
  if(document.hidden)return;
  while(thumbnailRequests<3&&thumbnailJobs.length){
    const job=thumbnailJobs.shift(),image=new Image();
    thumbnailRequests++;
    const finish=ok=>{
      image.onload=image.onerror=null;
      thumbnailRequests--;
      if(!ok)thumbnailCache.delete(job.src);
      job.resolve(ok);pumpThumbnailJobs();
    };
    image.decoding='async';image.fetchPriority='low';
    image.onload=()=>finish(true);image.onerror=()=>finish(false);
    image.src=job.src;
  }
}
function warmThumbnail(src){
  if(thumbnailCache.has(src))return thumbnailCache.get(src);
  const promise=new Promise(resolve=>thumbnailJobs.push({src,resolve}));
  thumbnailCache.set(src,promise);pumpThumbnailJobs();
  return promise;
}
function thumbnailStates(){
  return GALLERIES.flatMap(g=>{
    const filters=['all',...[...document.querySelectorAll('#tabs-'+g.key+' .cat-tab')].map(button=>button.dataset.cat).filter(cat=>cat!=='all')];
    return filters.map(cat=>{
      const view={...g,cat},state=stateOf(view);
      if(!state.shown.length){const plan=state.prepared||planBatch(view,state);state.prepared=null;commitPlan(state,plan)}
      return {view,state,batch:state.shown};
    });
  });
}
function queueThumbnailWarm(){
  thumbnailWarmRevision++;thumbnailWarmReady=false;releaseOriginalWarm();startThumbnailWarm();
}
function startThumbnailWarm(){
  if(thumbnailWarmRun||document.hidden)return;
  const revision=thumbnailWarmRevision,mobile=window.innerWidth<=900;
  const current=()=>revision===thumbnailWarmRevision&&!document.hidden;
  thumbnailWarmRun=Promise.resolve().then(async()=>{
    // Browser discovers the visible cards in DOM order before hidden filters.
    const visible=[...document.querySelectorAll('.work-panel.active .card img')];
    await Promise.all(visible.map(image=>waitForImage(image,0)));
    if(!current()||!visible.length||!visible.every(image=>image.complete&&image.naturalWidth>0))return false;
    await loadQrAssets();
    // Responsive hero sources can change after the initial QR promise settled.
    await Promise.all([...document.querySelectorAll('.nav img,.hero img,img.qr,img.social-code-image')].map(image=>waitForImage(image,0)));
    if(!current()||!foregroundImagesReady())return false;
    const records=thumbnailStates();
    const loaded=await Promise.all(records.flatMap(record=>record.batch.map(image=>warmThumbnail(thumbOf(image.s,mobile)))));
    if(!current()||!loaded.every(Boolean)||records.some(record=>record.state.shown!==record.batch))return false;
    // This is the only lookahead. A completed prefetch never plans another one.
    const next=records.flatMap(({view,state})=>{
      const plan=state.prepared||(state.prepared=planBatch(view,state));
      return plan.batch.map(image=>warmThumbnail(thumbOf(image.s,mobile)));
    });
    const ready=await Promise.all(next);
    return current()&&ready.every(Boolean);
  }).catch(()=>false).then(ready=>{
    thumbnailWarmRun=null;
    if(revision!==thumbnailWarmRevision)startThumbnailWarm();
    else if(ready){thumbnailWarmReady=true;resumeCurrentOriginalWarm()}
  });
}
const thumbnailViewport=window.matchMedia('(max-width: 900px)');
thumbnailViewport.addEventListener('change',queueThumbnailWarm);
function invalidateGalleryRender(g){g.renderToken++}
function sizeGalleryBlock(block){
  if(!block)return;
  block.querySelectorAll('.photo-row').forEach(row=>{
    const cards=[...row.querySelectorAll('.card')],style=getComputedStyle(row),gap=parseFloat(style.columnGap||style.gap)||0;
    if(!row.clientWidth)return;
    const rowWidth=Math.min(row.clientWidth,960);
    const cardWidth=Math.max(1,(rowWidth-gap*Math.max(0,cards.length-1))/Math.max(1,cards.length));
    cards.forEach(card=>{
      const ratio=parseFloat(card.dataset.ratio)||1;
      card.style.width=cardWidth+'px';card.style.height=Math.max(1,cardWidth/ratio)+'px';
    });
  });
}
function renderGallery(key,forceNew){
  releaseOriginalWarm();
  const g=GALLERIES.find(x=>x.key===key),state=stateOf(g);
  const grid=document.getElementById('grid-'+key);
  if(forceNew||!state.shown.length){
    const plan=state.prepared||planBatch(g,state);
    state.prepared=null;commitPlan(state,plan);
  }
  const next=state.shown;g.shown=next;
  if(!next.length)return;
  const rows=galleryRows(next);
  grid.innerHTML='<div class="photo-block">'+rows.map(row=>'<div class="photo-row">'+row.map(()=>'<figure class="card" role="button" tabindex="0"><img alt="" loading="eager" decoding="async"></figure>').join('')+'</div>').join('')+'</div>';
  const block=grid.querySelector('.photo-block'),cards=[...block.querySelectorAll('.card')];
  cards.forEach((card,i)=>{
    const openCard=()=>{
      cur=g.shown.slice();
      curPreviewSources=cards.map(item=>{const preview=item.querySelector('img');return preview?(preview.currentSrc||preview.src):''});
      show(i);
    };
    card.addEventListener('click',event=>{if(event.target.closest('.thumb-retry'))return;if(!card.classList.contains('thumb-error'))openCard()});
    card.addEventListener('keydown',event=>{if(event.target===card&&(event.key==='Enter'||event.key===' ')){event.preventDefault();openCard()}});
  });
  g.renderToken++;
  const thumbs=next.map(img=>thumbOf(img.s));
  function queueBatchWarm(){
    if(!block.isConnected||g.shown!==next||!cards.every(card=>{const image=card.querySelector('img');return image.complete&&image.naturalWidth>0}))return;
    queueThumbnailWarm();
  }
  grid.style.pointerEvents='none';
  cards.forEach((card,i)=>{
    const im=card.querySelector('img'),img=next[i];
    card.dataset.ratio=String(img.w/img.h);
    const typeLabel=key==='zhengpian'?'正片':key==='changzhao'?'场照':'特效';
    im.dataset.original=img.s;im.width=img.w;im.height=img.h;
    im.alt='慕言的 COS 摄影'+typeLabel+'作品，第 '+(i+1)+' 张';
    card.setAttribute('aria-label',im.alt+'，点击查看大图');
    const state=document.createElement('div'),message=document.createElement('span'),retry=document.createElement('button');
    state.className='thumb-state';state.hidden=true;message.setAttribute('role','status');
    retry.type='button';retry.className='thumb-retry';retry.textContent='重试缩略图';
    state.append(message,retry);card.appendChild(state);
    im.addEventListener('load',()=>{
      const restoreFocus=document.activeElement===retry;
      state.hidden=true;card.classList.remove('thumb-error','thumb-loading');
      card.setAttribute('role','button');card.tabIndex=0;card.setAttribute('aria-label',im.alt+'，点击查看大图');
      if(restoreFocus)card.focus({preventScroll:true});
      queueBatchWarm();
    });
    im.addEventListener('error',()=>{
      if(!card.isConnected)return;
      card.classList.add('thumb-error');card.classList.remove('thumb-loading');state.hidden=false;
      message.textContent='图片加载失败';retry.hidden=false;retry.disabled=false;
      card.setAttribute('role','group');card.tabIndex=-1;card.setAttribute('aria-label',im.alt+'，缩略图加载失败');
    });
    retry.addEventListener('click',event=>{
      event.stopPropagation();if(!card.isConnected||retry.disabled)return;
      card.classList.add('thumb-loading');message.textContent='缩略图加载中…';retry.disabled=true;
      im.src=thumbs[i]+'?retry='+Date.now();
    });
    im.fetchPriority=i===0?'high':'auto';im.src=thumbs[i];
  });
  requestAnimationFrame(()=>sizeGalleryBlock(block));
  grid.style.pointerEvents='';
  queueThumbnailWarm();
  const total=poolOf(g).length,hint=document.getElementById('hint-'+key);
  hint.textContent='共 '+total+'张 ·已展示 '+Math.min(state.seen,total)+'张';
}
const worksSideRefreshButton=document.getElementById('worksSideRefresh');
const galleryRefreshButtons=[...document.querySelectorAll('[data-gallery-refresh]')];
const reduceGalleryMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let galleryTransition=null;
function cancelGalleryTransition(){
  const task=galleryTransition;if(!task)return;
  galleryTransition=null;
  task.timers.forEach(clearTimeout);task.frames.forEach(cancelAnimationFrame);
  task.grid.classList.remove('gallery-switching','gallery-entering');
  task.grid.style.transition='';task.grid.style.minHeight='';delete task.grid.dataset.switching;
  task.triggers.forEach(button=>{button.disabled=false;button.removeAttribute('aria-busy')});
  document.documentElement.style.overflowAnchor=task.htmlAnchor;
  document.body.style.overflowAnchor=task.bodyAnchor;
}
window.refreshGallery=function(key){
  const grid=document.getElementById('grid-'+key);
  if(!grid||key!==activeWorks||galleryTransition?.key===key)return;
  cancelGalleryTransition();releaseOriginalWarm();
  const task={key,grid,triggers:[worksSideRefreshButton,...galleryRefreshButtons.filter(button=>button.dataset.galleryRefresh===key)],timers:[],frames:[],htmlAnchor:document.documentElement.style.overflowAnchor,bodyAnchor:document.body.style.overflowAnchor};
  galleryTransition=task;
  const later=(fn,ms)=>task.timers.push(setTimeout(()=>{if(galleryTransition===task)fn()},ms));
  const frame=fn=>task.frames.push(requestAnimationFrame(()=>{if(galleryTransition===task)fn()}));
  const oldHeight=Math.ceil(grid.getBoundingClientRect().height);
  document.documentElement.style.overflowAnchor='none';document.body.style.overflowAnchor='none';
  grid.dataset.switching='true';
  grid.style.minHeight=Math.max(1,oldHeight)+'px';
  grid.classList.add('gallery-switching');
  task.triggers.forEach(button=>{button.disabled=true;button.setAttribute('aria-busy','true')});
  later(()=>{
    try{
      renderGallery(key,true);
      grid.classList.remove('gallery-switching');grid.classList.add('gallery-entering');
      frame(()=>{
        const block=grid.querySelector('.photo-block');if(block)sizeGalleryBlock(block);
        const newHeight=Math.max(1,Math.ceil(block?block.getBoundingClientRect().height:grid.scrollHeight));
        grid.style.transition=reduceGalleryMotion?'none':'min-height .46s cubic-bezier(.2,.72,.25,1)';
        frame(()=>{grid.style.minHeight=newHeight+'px'});
      });
      window.dispatchEvent(new CustomEvent('gallerybatchchange',{detail:{key}}));
    }catch(error){cancelGalleryTransition();console.error('作品换批失败',error)}
  },reduceGalleryMotion?0:180);
  later(cancelGalleryTransition,reduceGalleryMotion?100:1700);
};
function playRefreshTap(button){
  button.classList.remove('refresh-tapped');
  void button.offsetWidth;
  button.classList.add('refresh-tapped');
  setTimeout(()=>button.classList.remove('refresh-tapped'),420);
}
worksSideRefreshButton.addEventListener('click',()=>{playRefreshTap(worksSideRefreshButton);window.refreshGallery(activeWorks)});
galleryRefreshButtons.forEach(button=>button.addEventListener('click',()=>{playRefreshTap(button);window.refreshGallery(button.dataset.galleryRefresh)}));
// 用户主动导航、滚动或打开大图时取消尚未完成的换批过渡，不自动改变浏览位置。
document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',cancelGalleryTransition));
document.addEventListener('wheel',cancelGalleryTransition,{passive:true});
document.addEventListener('touchmove',cancelGalleryTransition,{passive:true});
document.addEventListener('keydown',event=>{if(['PageDown','PageUp','Home','End','ArrowDown','ArrowUp','Escape'].includes(event.key))cancelGalleryTransition()});
window.addEventListener('pagehide',cancelGalleryTransition);
let galleryResizeFrame=0;
window.addEventListener('resize',()=>{
  cancelAnimationFrame(galleryResizeFrame);
  galleryResizeFrame=requestAnimationFrame(()=>document.querySelectorAll('.photo-block').forEach(sizeGalleryBlock));
});
// 选项卡与筛选器无障碍状态
const worksTablist=document.querySelector('.works-tabs');
worksTablist.setAttribute('role','tablist');worksTablist.setAttribute('aria-label','作品类型');
document.querySelectorAll('.work-tab').forEach(button=>{
  const key=button.dataset.w,panel=document.querySelector('.work-panel[data-w="'+key+'"]');
  button.id='work-tab-'+key;button.setAttribute('role','tab');button.setAttribute('aria-controls','work-panel-'+key);
  button.setAttribute('aria-selected',String(button.classList.contains('active')));
  panel.id='work-panel-'+key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);
});
const priceTablist=document.querySelector('.price-tabs');
priceTablist.setAttribute('role','tablist');priceTablist.setAttribute('aria-label','价格类型');
document.querySelectorAll('.price-tab').forEach(button=>{
  button.id='price-tab-'+button.dataset.p;button.setAttribute('role','tab');button.setAttribute('aria-controls','price-'+button.dataset.p);
  button.setAttribute('aria-selected',String(button.classList.contains('active')));
  const panel=document.getElementById('price-'+button.dataset.p);panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);
});
const noteTablist=document.querySelector('.note-tabs');
noteTablist.setAttribute('role','tablist');noteTablist.setAttribute('aria-label','拍摄须知类型');
document.querySelectorAll('.note-tab').forEach(button=>{
  button.id='note-tab-'+button.dataset.note;button.setAttribute('role','tab');button.setAttribute('aria-controls','note-'+button.dataset.note);
  button.setAttribute('aria-selected',String(button.classList.contains('active')));
  const panel=document.getElementById('note-'+button.dataset.note);panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);
});
function syncSelected(selector,activeKey,dataName){
  document.querySelectorAll(selector).forEach(button=>{
    const selected=button.dataset[dataName]===activeKey;
    button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
  });
}
[['.works-tabs','.work-tab','w'],['.price-tabs','.price-tab','p'],['.note-tabs','.note-tab','note']].forEach(([group,selector,dataName])=>{
  const active=document.querySelector(selector+'.active');
  syncSelected(selector,active.dataset[dataName],dataName);
  bindTabKeys(document.querySelector(group),selector);
});
// 选项卡绑定
GALLERIES.forEach(g=>{
  g.cat='all';g.shown=[];g.states={};g.renderToken=0;
  const tabs=document.getElementById('tabs-'+g.key);
  if(tabs){
    tabs.setAttribute('role','group');tabs.setAttribute('aria-label','作品分类筛选');
    tabs.querySelectorAll('.cat-tab').forEach(btn=>{
      btn.setAttribute('aria-pressed',String(btn.classList.contains('active')));
      btn.addEventListener('click',()=>{
        cancelGalleryTransition();
        tabs.querySelectorAll('.cat-tab').forEach(b=>{b.classList.remove('active');b.setAttribute('aria-pressed','false')});
        btn.classList.add('active');btn.setAttribute('aria-pressed','true');invalidateGalleryRender(g);
        g.cat=btn.dataset.cat;g.shown=[];renderGallery(g.key);
      });
    });
  }
  if(g.key==='zhengpian')renderGallery(g.key);
});
function releaseAllImageMemory(){
  lightboxSuspended=lb.classList.contains('show')&&!!cur[idx];
  GALLERIES.forEach(g=>invalidateGalleryRender(g));
  releaseOriginalWarm();
  lbLoadToken++;releaseLightboxImage();
}
function restoreVisibleImages(){
  if(document.hidden)return;
  pumpThumbnailJobs();queueThumbnailWarm();
  if(lightboxSuspended&&lb.classList.contains('show')){
    lightboxSuspended=false;
    if(cur[idx])loadLightboxImage(cur[idx].s,curPreviewSources[idx]);else closeLb();
  }else resumeCurrentOriginalWarm();
}
window.addEventListener('pagehide',releaseAllImageMemory);
document.addEventListener('freeze',releaseAllImageMemory);
// 正片/场照须知选项卡
document.querySelectorAll('.note-tab').forEach(btn=>{
  btn.addEventListener('click',function(){
    document.querySelectorAll('.note-tab').forEach(b=>b.classList.remove('active'));
    this.classList.add('active');
    document.querySelectorAll('.note-panel').forEach(p=>p.classList.remove('active'));
    document.getElementById('note-'+this.dataset.note).classList.add('active');
    syncSelected('.note-tab',this.dataset.note,'note');
  });
});
// 价格选项卡
document.querySelectorAll('.price-tab').forEach(btn=>{
  btn.addEventListener('click',function(){
    document.querySelectorAll('.price-tab').forEach(b=>b.classList.remove('active'));
    this.classList.add('active');
    document.querySelectorAll('.price-panel').forEach(p=>p.classList.remove('active'));
    document.getElementById('price-'+this.dataset.p).classList.add('active');
    syncSelected('.price-tab',this.dataset.p,'p');
  });
});
// 作品选项卡切换
let activeWorks='zhengpian';
const WORK_AUTHORSHIP={
  zhengpian:'正片分类：所有图片均由本人拍摄，特效／合成及后期均为本人制作，无他人后期参与！',
  changzhao:'场照分类：所有图片均由本人拍摄，特效／合成及后期均为本人制作，无他人后期参与！',
  texiao:'特效分类：大部分作品为本人拍摄并完成后期，小部分为他人拍摄、由本人完成后期。'
};
function switchWorks(w){
  cancelGalleryTransition();
  if(activeWorks!==w){
    const previous=GALLERIES.find(g=>g.key===activeWorks);
    if(previous)invalidateGalleryRender(previous);
    releaseOriginalWarm();
    activeWorks=w;
  }
  document.querySelectorAll('.work-tab').forEach(b=>b.classList.toggle('active',b.dataset.w===w));
  document.querySelectorAll('.work-panel').forEach(p=>p.classList.toggle('active',p.dataset.w===w));
  document.getElementById('worksAuthorship').textContent=WORK_AUTHORSHIP[w]||'';
  worksSideRefreshButton.setAttribute('aria-label','更换当前'+(w==='zhengpian'?'正片':w==='changzhao'?'场照':'特效')+'作品批次');
  syncSelected('.work-tab',w,'w');
  renderGallery(w);
}
document.querySelectorAll('.work-tab').forEach(b=>b.addEventListener('click',()=>switchWorks(b.dataset.w)));

// ===== 滚动淡入 =====
if('IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.1});
  document.querySelectorAll('.reveal').forEach(el=>io.observe(el));
}
document.documentElement.classList.add('interactive-ready');

// 静态角色陪伴；不创建持续绘制的装饰画布或粒子。
(()=>{
 const companion=document.createElement('div');companion.className='rem-side-companion';companion.setAttribute('aria-hidden','true');document.body.appendChild(companion);
})();
