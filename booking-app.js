(() => {
  'use strict';
  const $=id=>document.getElementById(id), partyLabels={single:'单人',double:'双人',multiple:'多人'};
  const plainClick=event=>!event.defaultPrevented&&event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey;
  let savedNavigationUntil=0;
  const titles={portrait:'正片拍摄',snow:'雪景',effects:'后期',event:'场照拍摄'};
  const serviceButtons={portrait:$('choosePortrait'),event:$('chooseEvent'),snow:$('chooseSnow'),effects:$('chooseEffects')};
  const registrationButtons={new:$('registrationNew'),friend:$('registrationFriend')};
  const registrationFlows={portrait:'new',event:'new',snow:'new',effects:'new'};
  const contactAccounts={qq:'',wechat:''};
  let activeContactType='qq';
  const parties={portrait:'single',snow:'single',event:'single'},drafts={portrait:'',snow:'',event:'',effects:''};
  let mode='portrait',catalog=null,schedule=null,selectedSlot=null,tableLoading=false,tableGeneration=0;
  let ready=false,sending=false,completed=false,receipt=null,channel='qq',qqAccount='main',signature='',requestId='',initializing=false,pickupApiSupported=true;
  const apiBase=String(window.MUYAN_BOOKING?.apiBase||'').replace(/\/+$/,'');
  const freeNgrok=/\.ngrok-free\.(dev|app)$/.test(new URL(apiBase||location.href).hostname);
  const params=new URLSearchParams(location.search);
  const detailUI=window.MuyanBookingDetails,slotAvailability=window.MuyanSlotAvailability;
  let submissionHold=false;
  const detailChanged=()=>{edited();updateSummary();step(1);};
  const timeEditor=detailUI.timeRange($('portraitTimeRange'),{idPrefix:'portraitRange',onChange:value=>{$('portraitTime').value=value;detailChanged();}});
  const peopleEditors=Object.fromEntries(['portrait','snow'].map(kind=>[kind,detailUI.participants($(kind+'Participants'),{idPrefix:kind+'Person',onChange:detailChanged,...(kind==='portrait'?{showPrimary:false,compact:true}:{})})]));
  const locationEditor=detailUI.locations($('portraitLocationPlan'),{idPrefix:'portraitLocation',onChange:detailChanged});

  let eventOptions=[],selectedOption=null,templateDay=0;
  let celebrationTimer=0, contactReceipt=null;
  const MAX_SUBMIT_RETRIES=3;
  let booted=false,restoringDraft=false,draftDirty=false,pendingSubmission=false,retryCount=0,draftSaveTimer=0,savedExpiryTimer=0,pendingAddonIds=null,pendingEventRestore=null,requestedScheduleId='';
  let savedToastTimer=0,savedWelcomeChecked=false,savedToastPointer=false,savedStorageWarningShown=false;
  // Only a display template. No synthetic IDs can be submitted to the live API.
  const eventTemplateTimes=Array.from({length:22},(_,i)=>{const minutes=570+i*20;return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');});
  const eventTemplates=[
    {id:'chongqing-meng22',title:'重庆梦二十二动漫展（2.13-2.14）',days:[{session:'D1',date:'2027-02-13'},{session:'D2',date:'2027-02-14'}]},
    {id:'shijiexian-202701',title:'世界线（1.23—25）',days:[{session:'D1',date:'2027-01-23'},{session:'D2',date:'2027-01-24'},{session:'D3',date:'2027-01-25'}]}
  ];
  const selectedTemplate=()=>eventTemplates.find(item=>item.id===selectedOption?.id);
  const visits=new Map(),visitKey=(optionId,date)=>(optionId||'')+'|'+date;let customerFeatures={};
  const serviceDays={portrait:new Map(),snow:new Map()},activeServiceDay={portrait:'',snow:''},validatedEventDays=new Set();let serviceDaySequence=0,loadingServiceDay=false;
  const service=()=>mode==='event'?'event':$('subCategory').value||'portrait';
  const say=(message,error=false)=>{$('formMessage').textContent=message;$('formMessage').classList.toggle('error',error);};
  const multiLocation=()=>Boolean($('portraitAddons').querySelector('input[value="multi_location_role"]:checked'));
  const versionAtLeast=(value,minimum)=>{const found=String(value||'').match(/^(\d+)\.(\d+)\.(\d+)/),need=String(minimum).split('.').map(Number);return Boolean(found)&&(Number(found[1])>need[0]||Number(found[1])===need[0]&&(Number(found[2])>need[1]||Number(found[2])===need[1]&&Number(found[3])>=need[2]));};
  const pickupAddonSelected=ids=>Array.isArray(ids)&&ids.some(id=>(catalog?.portrait_addons||[]).some(item=>item.id===id&&item.requires_pickup));
  const pickupRequested=()=>service()==='portrait'&&pickupAddonSelected(Array.from($('portraitAddons').querySelectorAll('input:checked'),input=>input.value));
  const peopleCount=kind=>parties[kind]==='double'?2:parties[kind]==='multiple'?Math.max(3,Math.min(20,Number($('portraitPeople').value)||3)):1;
  const dayList=kind=>Array.from(serviceDays[kind]?.values()||[]);
  const dayKey=()=> 'shoot-day-'+(++serviceDaySequence);
  function emptyServiceDay(kind){return {key:dayKey(),preferred_date:'',preferred_time:'',time_start:'',time_end:'',character:'',party_type:'single',people:1,venue_type:'outdoor',location:'',addons:[],participants:[],location_plan:[],pickup_location:'',dropoff_location:'',dropoff_same:false,notes:''};}
  function stashServiceDay(){
    const kind=service();if(loadingServiceDay||!serviceDays[kind])return;
    syncDetails();const key=activeServiceDay[kind]||dayKey();activeServiceDay[kind]=key;
    const previous=serviceDays[kind].get(key),start=kind==='portrait'?$('portraitRange-start').value:'',end=kind==='portrait'?$('portraitRange-end').value:'',legacy=kind==='portrait'&&!start&&!end&&previous?.preferred_time&&!previous.preferred_time.includes('–')?previous.preferred_time:'';
    const pickupReady=kind==='portrait'&&Boolean(catalog),pickupActive=pickupReady&&pickupRequested();
    serviceDays[kind].set(key,{key,preferred_date:$(kind==='snow'?'snowDate':'portraitDate').value,preferred_time:kind==='portrait'?timeEditor.value()||legacy:'',time_start:start,time_end:end,character:$('character').value.trim(),party_type:parties[kind],people:peopleCount(kind),venue_type:kind==='portrait'?$('venueType').value:'',location:kind==='portrait'?$('location').value.trim():'',addons:kind==='portrait'?Array.from($('portraitAddons').querySelectorAll('input:checked'),input=>input.value):[],participants:peopleEditors[kind].value(),location_plan:kind==='portrait'?locationEditor.value():[],pickup_location:pickupReady?(pickupActive?$('pickupLocation').value.trim():''):(previous?.pickup_location||''),dropoff_location:pickupReady?(pickupActive?$('dropoffLocation').value.trim():''):(previous?.dropoff_location||''),dropoff_same:pickupReady?(pickupActive&&$('dropoffSameAsPickup').checked):Boolean(previous?.dropoff_same),notes:$('notes').value.trim()});
  }
  function activateServiceDay(kind,key){
    let value=serviceDays[kind].get(key);
    if(!value){value=emptyServiceDay(kind);serviceDays[kind].set(value.key,value);key=value.key;}
    loadingServiceDay=true;activeServiceDay[kind]=key;
    parties[kind]=['single','double','multiple'].includes(value.party_type)&&!(kind==='snow'&&value.party_type==='multiple')?value.party_type:'single';
    $(kind==='snow'?'snowDate':'portraitDate').value=value.preferred_date||'';$('character').value=value.character||'';$('notes').value=value.notes||'';drafts[kind]=$('notes').value;
    peopleEditors[kind].setCount(value.people||1);peopleEditors[kind].setValue(value.participants||[]);
    if(kind==='portrait'){
      $('portraitPeople').value=String(value.party_type==='multiple'?Math.max(3,value.people||3):3);$('venueType').value=typeof value.venue_type==='string'?value.venue_type:'outdoor';$('location').value=value.location||'';
      timeEditor.setValue(value.preferred_time||'',{start:value.time_start,end:value.time_end});$('portraitTime').value=timeEditor.value();
      locationEditor.setValue(value.location_plan||[]);$('pickupLocation').value=value.pickup_location||'';$('dropoffLocation').value=value.dropoff_location||'';$('dropoffSameAsPickup').checked=Boolean(value.dropoff_same);$('dropoffLocation').readOnly=Boolean(value.dropoff_same);pendingAddonIds=Array.isArray(value.addons)?value.addons.slice():[];applySavedAddons();
    }
    loadingServiceDay=false;clearValidation();renderForm();
  }
  function serviceDayError(value,kind){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value.preferred_date||'')||value.preferred_date<$(kind==='snow'?'snowDate':'portraitDate').min)return {id:kind==='snow'?'snowDate':'portraitDate',message:'请选择本日有效的期望日期。'};
    if(kind==='portrait'&&(!/^([01]\d|2[0-3]):[0-5]\d–([01]\d|2[0-3]):[0-5]\d$/.test(value.preferred_time||'')||value.preferred_time.slice(6)<=value.preferred_time.slice(0,5)))return {id:!value.time_start?'portraitRange-start':'portraitRange-end',message:'请选择本日有效的开始与结束时间。'};
    if(!value.character)return {id:'character',message:'请填写本日角色。'};
    if(kind==='portrait'&&!['outdoor','studio'].includes(value.venue_type))return {id:'venueType',message:'请选择本日外景或棚拍。'};
    if(!Array.isArray(value.participants)||value.participants.length!==value.people)return {id:kind+'Person-1-cn',message:'请补全本日每位出镜者的信息。'};
    for(let index=1;index<value.people;index++)for(const key of ['cn','character'])if(!value.participants[index]?.[key]?.trim())return {id:kind+'Person-'+index+'-'+key,message:'请填写本日第 '+(index+1)+' 位出镜者的 '+(key==='cn'?'CN':'角色')+'。'};
    if(kind==='portrait'&&value.addons.includes('multi_location_role')&&(!value.location_plan.length||value.location_plan.some(location=>!String(location).trim())))return {id:'portraitLocation-'+Math.max(0,value.location_plan.findIndex(location=>!String(location).trim())),message:'请补全本日地点 / 场景顺序。'};
    if(kind==='portrait'&&pickupApiSupported&&pickupAddonSelected(value.addons)){
      if(!value.pickup_location)return {id:'pickupLocation',message:'请填写接地点。'};
      if(value.pickup_location.length>150)return {id:'pickupLocation',message:'接地点请控制在 150 字以内。'};
      if(!value.dropoff_location)return {id:'dropoffLocation',message:'请填写送地点。'};
      if(value.dropoff_location.length>150)return {id:'dropoffLocation',message:'送地点请控制在 150 字以内。'};
    }
    return null;
  }
  function eventCopyState(){
    const source=schedule&&visitList().filter(value=>value.date<schedule.date).at(-1),selected=service()==='event'&&Boolean(schedule&&selectedSlot);
    const dirty=Boolean($('character').value.trim()||$('package').value||$('eventStyle').value||$('partnerNickname').value.trim()||$('partnerCharacter').value.trim()||$('notes').value.trim()||parties.event!=='single');
    const copied=Boolean(source&&selected&&!$('character').value.trim()&&!$('package').value&&!$('eventStyle').value&&!$('notes').value.trim()&&parties.event===(source.party_type==='double'?'double':'single')&&$('partnerNickname').value.trim()===(source.partner_nickname||'').trim()&&$('partnerCharacter').value.trim()===(source.partner_character||'').trim());
    return {source,enabled:selected&&Boolean(source)&&!dirty&&!sending&&!tableLoading,dirty,selected,copied};
  }
  function renderEventCopy(){
    const {source,enabled,dirty,selected,copied}=eventCopyState();
    const visible=selected&&Boolean(source);
    $('copyEventBasics').hidden=!visible;
    $('copyEventBasics').disabled=!enabled;
    $('copyEventBasicsHint').hidden=!visible;
    $('copyEventBasicsHint').textContent=!visible?'':dirty?(copied?'已沿用 '+source.session+' 的人数与同行；请继续填写本日的角色、套餐和风格。':'本日已有填写内容，请手动调整。'):'可沿用 '+source.session+' 的人数与同行（CN／角色）；其余资料按本日填写。';
  }
  $('copyEventBasics').addEventListener('click',()=>{
    const state=eventCopyState();if(!state.enabled)return;parties.event=state.source.party_type==='double'?'double':'single';$('partnerNickname').value=parties.event==='double'?state.source.partner_nickname||'':'';$('partnerCharacter').value=parties.event==='double'?state.source.partner_character||'':'';renderPackages(false);edited();renderForm();say('已沿用 '+state.source.session+' 的人数和同行（CN／角色）；请填写本日的角色、风格和套餐。');
  });
  function syncDetails(){
    const kind=service(),primary={cn:$('nickname').value.trim(),character:$('character').value.trim()};
    timeEditor.setDisabled(kind!=='portrait');
    for(const name of ['portrait','snow']){
      const count=peopleCount(name),visible=kind===name&&count>1;
      peopleEditors[name].setCount(count);peopleEditors[name].setPrimary(primary);peopleEditors[name].setDisabled(!visible);$(name+'Participants').hidden=!visible;
    }
    const planned=kind==='portrait'&&multiLocation();$('portraitLocationPlan').hidden=!planned;locationEditor.setDisabled(!planned);
    $('locationField').hidden=planned;$('location').disabled=kind!=='portrait'||planned;
    const pickup=kind==='portrait'&&pickupRequested(),pickupEditable=pickup&&pickupApiSupported;
    $('pickupAddressPanel').hidden=!pickupEditable;$('pickupUnavailableNote').hidden=!(pickup&&!pickupApiSupported);
    for(const id of ['pickupLocation','dropoffLocation']){const control=$(id);control.disabled=!pickupEditable;control.required=pickupEditable;}
    $('dropoffSameAsPickup').disabled=!pickupEditable;
    $('dropoffLocation').readOnly=pickupEditable&&$('dropoffSameAsPickup').checked;
    $('pickupSameHint').hidden=!pickupEditable||!$('dropoffSameAsPickup').checked;
  }
  function step(index){document.querySelectorAll('.steps li').forEach((item,i)=>{const active=i===index;item.classList.toggle('current',active);if(active)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');});}
  async function api(path,options={},timeout=5000){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeout);
    try{
      const response=await fetch(apiBase+path,{...options,cache:'no-store',credentials:'omit',signal:controller.signal,headers:{...(freeNgrok?{'ngrok-skip-browser-warning':'1'}:{}),...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});
      const value=await response.json().catch(()=>null);
      if(!response.ok||value?.ok!==true){
        const error=Error(typeof value?.error==='string'&&value.error.trim()?value.error:'暂时未收到预约服务的有效响应。');
        error.rejected=response.status>=400&&response.status<500&&value?.ok===false;
        Object.assign(error,{status:response.status,code:value?.code,event_id:value?.event_id,event_slot_id:value?.event_slot_id,slot_status:value?.slot_status});
        throw error;
      }
      return value;
    }catch(error){
      if(error.name==='AbortError'||error instanceof TypeError)throw Error('预约服务连接暂时中断。');
      throw error;
    }finally{clearTimeout(timer);}
  }
  function bookingAcknowledged(result){
    return result.status==='intent_received'&&typeof result.id==='string'&&Boolean(result.id.trim());
  }
  function errorCopy(error,submitted,body){
    const message=error?.message||'提交失败，请稍后重试。';
    if(error?.status===400&&submitted==='portrait'&&(body?.pickup_location||body?.dropoff_location)&&/不适用于当前服务/.test(message))return '当前预约服务暂未支持接送地址登记，请先复制已填的接送地址并联系慕言确认，或稍后重试。';
    return message;
  }
  function submitState(){$('submit').disabled=sending;$('submitText').textContent=completed?'意向已收到 · 查看联系方式':service()==='event'&&registrationFlows.event==='friend'?'提交场照排单':'提交'+titles[service()]+'意向';renderEventCopy();renderEventNextDays();queueReadiness();}
  function edited(){savedNavigationUntil=0;stashVisit();stashServiceDay();renderVisitCards();renderEventCopy();queueReadiness();if(selectedSlot?.can_book)clearTimeError();if(completed){completed=false;say('');}submitState();queueDraftSave();}
  function panel(id,visible){$(id).hidden=!visible;$(id).querySelectorAll('input,select,textarea,button').forEach(control=>control.disabled=!visible);}
  function renderParty(kind){$(kind+'Party').querySelectorAll('[data-party]').forEach(button=>{const active=button.dataset.party===parties[kind];button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});}
  function updateNotesLink(kind){
    const note=kind==='snow'?'snow':kind==='event'?'cz':kind==='portrait'&&parties.portrait==='multiple'?'group':kind==='effects'?'general':'zp';
    const url=new URL('./',location.href);
    url.searchParams.set('service',kind);
    url.searchParams.set('notes',note);
    url.hash=kind==='snow'?'snow-fees':'notes';
    document.querySelector('.notes-link').href=url.pathname+url.search+url.hash;
  }
  function positionServiceIdentity(kind){
    const target=$(kind==='portrait'?'portraitIdentityRow':kind==='snow'?'snowIdentityRow':kind==='event'?'eventIdentityRow':'roleFieldParking');
    const field=$('commonCharacterField');if(field.parentElement!==target)target.prepend(field);
  }
  function renderForm(){
    const kind=service(),effects=kind==='effects';positionServiceIdentity(kind);
    ['portrait','snow','effects'].forEach(name=>panel(name+'Details',kind===name));panel('eventRegistration',kind==='event');
    $('eventDetails').hidden=kind!=='event';$('commonCharacterField').hidden=effects;$('character').disabled=effects;
    $('notesField').hidden=false;$('notes').disabled=false;
    $('portraitPeopleField').hidden=!(kind==='portrait'&&parties.portrait==='multiple');$('portraitPeople').disabled=$('portraitPeopleField').hidden;$('portraitPeopleRow').hidden=$('portraitPeopleField').hidden;
    panel('eventPartner',kind==='event'&&parties.event==='double');$('portraitPartyHelp').hidden=!(kind==='portrait'&&parties.portrait==='multiple');
    Object.entries(serviceButtons).forEach(([name,button])=>{const active=name===kind;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));});
    $('detailHeading').textContent={portrait:'正片拍摄资料',snow:'雪景资料',effects:'后期需求',event:'场照拍摄资料'}[kind];
    const showEventDay=kind==='event'&&Boolean(schedule&&selectedSlot);
    $('detailIntro').hidden=!showEventDay;
    $('detailIntro').textContent=showEventDay?'正在填写 '+schedule.session+' · '+schedule.date:'';
    $('notesLabel').textContent=kind==='effects'?'补充备注（可选）':kind==='event'?'其他拍摄需求':'拍摄想法 / 想补充的事';$('notes').maxLength=kind==='event'?700:1000;$('notes').placeholder=kind==='effects'?'想补充的制作细节、交付要求，或其他希望提前沟通的事…':'想拍的氛围、动作参考、时间限制，或想提前沟通的小细节…';
    if(kind==='event'&&visitList().length&&!selectedSlot){['character','package','eventStyle','partnerNickname','partnerCharacter','notes'].forEach(id=>$(id).disabled=true);}
    $('currentCharacterLabel').textContent=kind==='event'&&schedule?'角色 · '+schedule.session:'角色';
    $('character').placeholder=kind==='event'&&schedule?schedule.session+' 想拍的角色':'这次想拍的角色';
    ['portrait','snow','event'].forEach(renderParty);syncDetails();renderRegistrationFlow();updateSummary();submitState();updateNotesLink(kind);window.MuyanPickers?.refresh();
  }
  function selectService(next){
    if(sending)return;stashVisit();stashServiceDay();clearValidation();const previous=service();drafts[previous]=$('notes').value;
    mode=next==='event'?'event':'portrait';$('subCategory').value=['snow','effects'].includes(next)?next:'';
    $('notes').value=drafts[next]||'';
    if(serviceDays[next])activateServiceDay(next,activeServiceDay[next]||dayList(next)[0]?.key);
    if(next==='event'){if(schedule)activateVisit();else if(previous!==next)$('character').value='';}
    edited();renderForm();step(0);
  }
  Object.entries(serviceButtons).forEach(([kind,button])=>button.addEventListener('click',()=>selectService(kind)));
  ['portrait','snow','event'].forEach(kind=>$(kind+'Party').querySelectorAll('[data-party]').forEach(button=>button.addEventListener('click',()=>{if(sending||parties[kind]===button.dataset.party)return;parties[kind]=button.dataset.party;if(kind==='event')renderPackages(false);edited();renderForm();step(1);})));
  function contactType(){const qq=$('contactType').value==='qq';$('contactLabel').textContent=qq?'QQ 号码':'微信号';$('contact').inputMode=qq?'numeric':'text';$('contact').placeholder=qq?'方便与你联系的 QQ 号':'方便与你联系的微信号';if(qq){$('contact').pattern='[1-9][0-9]{4,14}';$('contact').title='请填写 5 至 15 位有效 QQ 号码';}else{$('contact').removeAttribute('pattern');$('contact').removeAttribute('title');}}
  function switchContactType(){
    const next=$('contactType').value;
    if(next!==activeContactType){
      contactAccounts[activeContactType]=$('contact').value;
      activeContactType=next;
      $('contact').value=contactAccounts[next]||'';
      clearFieldError($('contact'));
    }
    contactType();
  }
  $('contactType').addEventListener('input',switchContactType);
  $('contactType').addEventListener('change',switchContactType);
  function clearPickupAddresses(){
    ['pickupLocation','dropoffLocation'].forEach(id=>{const control=$(id);if(!control)return;control.value='';clearFieldError(control);});
    $('dropoffSameAsPickup').checked=false;$('dropoffLocation').readOnly=false;$('pickupSameHint').hidden=true;
  }
  function mirrorDropoff(source){
    if(!$('dropoffSameAsPickup').checked)return;
    $('dropoffLocation').value=String(source??$('pickupLocation').value).slice(0,150);
    if($('dropoffLocation').value.trim())clearFieldError($('dropoffLocation'));
  }
  $('pickupLocation').addEventListener('input',()=>mirrorDropoff());
  $('dropoffSameAsPickup').addEventListener('change',()=>{
    if($('dropoffSameAsPickup').checked)mirrorDropoff();
    $('dropoffLocation').readOnly=Boolean($('dropoffSameAsPickup').checked);
    $('pickupSameHint').hidden=!$('dropoffSameAsPickup').checked||$('pickupAddressPanel').hidden;
    edited();updateSummary();step(1);
  });
  document.querySelectorAll('#bookingForm input,#bookingForm select,#bookingForm textarea').forEach(input=>input.addEventListener('input',()=>{edited();updateSummary();step(1);}));
  function renderAddons(){
    const checked=new Set(Array.from($('portraitAddons').querySelectorAll('input:checked'),input=>input.value));$('portraitAddons').replaceChildren();
    const items=catalog.portrait_addons.filter(item=>item.id!=='travel'),priority=items.find(item=>item.id==='portrait_retouch_9');
    const last=items.find(item=>item.id==='district_pickup');
    const ordered=[...(priority?[priority]:[]),...items.filter(item=>item!==priority&&item!==last),...(last?[last]:[])];
    ordered.forEach(item=>{const label=document.createElement('label');label.className='addon-choice'+(item.id==='portrait_retouch_9'?' addon-retouch':'');const input=document.createElement('input');input.type='checkbox';input.value=item.id;input.checked=checked.has(item.id);const text=document.createElement('span');text.textContent=item.label;label.append(input,text);input.addEventListener('change',()=>{if(!pickupAddonSelected(Array.from($('portraitAddons').querySelectorAll('input:checked'),input=>input.value)))clearPickupAddresses();edited();updateSummary();});$('portraitAddons').append(label);});applySavedAddons();
  }
  function balanceSummary(list){const items=Array.from(list.children).filter(item=>!item.hidden);Array.from(list.children).forEach(item=>item.classList.remove('summary-wide'));if(items.length%2)items[items.length-1]?.classList.add('summary-wide');}
  function updateSummary(){
    syncDetails();
    stashVisit();stashServiceDay();
    const kind=service(),effects=kind==='effects';$('summaryPriceRow').hidden=!['portrait','snow'].includes(kind);$('summaryPrice').textContent=referencePrice();$('summaryTypeLabel').textContent=effects?'服务类型':'拍摄类型';$('summaryType').textContent=effects?'后期':(kind==='snow'?'雪景':kind==='event'?'场照':'正片')+' · '+partyLabels[parties[kind]];
    $('summaryNickname').textContent=$('nickname').value.trim()||'等待填写 CN';
    $('summaryRole').textContent=(effects?$('effectsCharacter'):$('character')).value.trim()||'等待填写角色';
    $('summaryWorkRow').hidden=!effects;$('summaryWork').textContent=$('effectsIP').value.trim()||'等待填写作品';$('summaryTimeRow').hidden=effects;$('summaryLocationRow').hidden=effects;
    $('summaryEffectRow').hidden=!effects;$('summaryEffect').textContent=$('effectsBrief').value.trim()||'等待填写后期效果';$('summaryNotesRow').hidden=!$('notes').value.trim();$('summaryNotes').textContent=$('notes').value.trim();$('summaryVenueRow').hidden=kind!=='portrait';$('summaryVenue').textContent=$('venueType').value==='studio'?'棚拍':'外景';
    $('summaryTimeLabel').textContent=kind==='snow'?'期望日期':'期望时间';
    $('summaryTime').textContent=kind==='event'?(schedule&&selectedSlot?schedule.session+' · '+schedule.date+' '+selectedSlot.start.slice(11,16)+'–'+selectedSlot.end.slice(11,16):'先选一个漫展时段'):kind==='snow'?($('snowDate').value||'选择一个期望日期'):($('portraitDate').value?$('portraitDate').value+' · '+$('portraitTime').value:'还可以慢慢安排');
    $('summaryLocation').textContent=kind==='portrait'&&multiLocation()?'按下方地点顺序安排':window.MuyanPlanImage.locationCopy(kind==='portrait'?$('location').value:'',kind);
    $('summaryParticipantsRow').hidden=!['portrait','snow'].includes(kind)||peopleCount(kind)<2;
    $('summaryParticipants').textContent=['portrait','snow'].includes(kind)?peopleEditors[kind].value().map((person,index)=>(index+1)+'. '+(person.cn||'CN 待填写')+' / '+(person.character||'角色待填写')).join('\n'):'';
    $('summaryLocationsRow').hidden=kind!=='portrait'||!multiLocation();$('summaryLocations').textContent=locationEditor.value().map((value,index)=>(index+1)+'. '+(value||'地点 / 场景待填写')).join('\n');
    $('summaryFoot').textContent=effects?'想法先收好，制作细节一起确认。':kind==='event'?'确认预约后由慕言拉群，具体安排以群聊通知为准。':kind==='snow'?(parties.snow==='double'?'双人拼单总价按两人计算，档期沟通后再确认。':'单人费用按一人展示，档期沟通后再确认。'):parties.portrait==='multiple'?'按人数与需求报价，具体费用沟通后确认。':'参考总价不含拍摄所需杂费，未定费用另行沟通确认。';
    const event=kind==='event';$('summaryEventRow').hidden=!event;$('summaryEvent').textContent=selectedOption?.title||schedule?.title||'等待选择漫展';$('summaryPartnerRow').hidden=!event||parties.event!=='double';$('summaryPackageRow').hidden=!event;$('summaryStyleRow').hidden=!event;
    $('summaryPartner').textContent=[$('partnerNickname').value.trim(),$('partnerCharacter').value.trim()].filter(Boolean).join(' / ')||'等待填写同行信息';
    $('summaryPackage').textContent=$('package').value?$('package').selectedOptions[0].textContent:'等待选择套餐';
    const style=$('eventStyle').value;
    $('summaryStyle').textContent={bright:'亮灰',dark:'暗调'}[style]||'等待选择风格';
    if(event)$('eventStyleExamples').href='./?service=event'+(['bright','dark'].includes(style)?'&style='+style:'')+'#works';
    const selectedAddons=Array.from($('portraitAddons').querySelectorAll('input:checked')).map(input=>catalog?.portrait_addons.find(item=>item.id===input.value)).filter(Boolean);$('summaryAddonsRow').hidden=kind!=='portrait'||!selectedAddons.length;$('summaryAddons').textContent=selectedAddons.map(item=>item.label).join('；');
    const pickupSummary=kind==='portrait'&&pickupApiSupported&&selectedAddons.some(item=>item.requires_pickup);$('summaryPickupRow').hidden=!pickupSummary;$('summaryDropoffRow').hidden=!pickupSummary;$('summaryPickup').textContent=pickupSummary?($('pickupLocation').value.trim()||'待填写接地点'):'';$('summaryDropoff').textContent=pickupSummary?($('dropoffLocation').value.trim()||'待填写送地点'):'';
    if(event&&!schedule&&selectedTemplate()){const days=selectedTemplate().days,day=days[templateDay]||days[0];$('summaryTime').textContent=day.session+' · '+day.date+' · 时段待开放';}
    if(event&&visitList().length){
      const items=visitList(),format=value=>value.session+' · '+value.date;
      $('summaryType').textContent='场照 · 共 '+items.length+' 天';$('summaryEvent').textContent=[...new Set(items.map(value=>value.title))].join('；');
      $('summaryTime').textContent=items.map(value=>format(value)+' '+(value.event_slot_id?value.start.slice(11,16)+'–'+value.end.slice(11,16):'时段待重选')).join('\n');
      $('summaryRole').textContent=items.map(value=>value.session+'：'+(value.character||'待填写')).join('\n');
      $('summaryPackage').textContent=items.map(value=>value.session+'：'+(value.package_label||'待选择')).join('\n');
      $('summaryStyle').textContent=items.map(value=>value.session+'：'+({bright:'亮灰',dark:'暗调'}[value.shoot_style]||'待选择')).join('\n');
      $('summaryPartnerRow').hidden=!items.some(value=>value.party_type==='double');$('summaryPartner').textContent=items.filter(value=>value.party_type==='double').map(value=>value.session+'：'+value.partner_nickname+' / '+value.partner_character).join('\n');
      const notes=items.filter(value=>value.notes.trim());$('summaryNotesRow').hidden=!notes.length;$('summaryNotes').textContent=notes.map(value=>value.session+'：'+value.notes).join('\n');
    }
    renderVisitCards();renderEventCopy();queueReadiness();window.MuyanPickers?.refresh();balanceSummary(document.querySelector('.submission .summary-card dl'));

  }
  function renderRegistrationFlow(){
    const value=registrationFlows[service()];
    Object.entries(registrationButtons).forEach(([kind,button])=>{
      const active=kind===value;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
    });
    $('registrationHint').textContent=value==='friend'?'提交后截图保存小计划，私发给慕言确认。':'提交后截图保存小计划，添加慕言好友后私发确认。';
  }
  function selectRegistrationFlow(value){
    if(sending||registrationFlows[service()]===value)return;
    registrationFlows[service()]=value;renderRegistrationFlow();edited();
    if(service()==='event'&&value==='friend'){
      $('exhibitionContent').hidden=false;$('openExhibition').setAttribute('aria-expanded','true');
      $('openExhibition').querySelector('.expand-icon').textContent='−';
    }
  }
  Object.entries(registrationButtons).forEach(([kind,button])=>button.addEventListener('click',()=>selectRegistrationFlow(kind)));
  function renderTemplate(){
    const template=selectedTemplate();if(!template)return;const day=template.days[templateDay]||template.days[0];$('tableTitle').textContent=day.session+' · '+day.date;
    const root=$('timeTable'),table=document.createElement('table');table.setAttribute('aria-label',day.session+' 场照时间表，时段待开放');
    const head=document.createElement('thead'),heading=document.createElement('tr');['拍摄时段','状态','选择'].forEach(text=>{const th=document.createElement('th');th.scope='col';th.textContent=text;heading.append(th);});head.append(heading);table.append(head);
    const body=document.createElement('tbody');eventTemplateTimes.forEach(time=>{const row=document.createElement('tr'),label=document.createElement('td'),state=document.createElement('td'),action=document.createElement('td'),button=document.createElement('button');label.className='time';label.textContent=time;state.className='slot-status unavailable';state.textContent='待开放';button.type='button';button.disabled=true;button.textContent='暂未开放';action.append(button);row.append(label,state,action);body.append(row);});table.append(body);root.replaceChildren(table);
    $('sessionChoices').querySelectorAll('button').forEach((button,i)=>{button.classList.toggle('active',i===templateDay);button.setAttribute('aria-pressed',String(i===templateDay));});
    $('selectedTimeHint').textContent='本场时间表待开放，请稍后再来选择时段。';updateSummary();
  }
  $('openExhibition').addEventListener('click',()=>{if(sending)return;const open=$('exhibitionContent').hidden;$('exhibitionContent').hidden=!open;$('openExhibition').setAttribute('aria-expanded',String(open));$('openExhibition').querySelector('.expand-icon').textContent=open?'−':'＋';});
  function renderTable(){
    const root=$('timeTable');root.replaceChildren();if(!schedule)return;
    $('tableTitle').textContent=schedule.session+' · '+schedule.date;const table=document.createElement('table');table.setAttribute('aria-label',schedule.session+' 场照时段占用情况');
    const head=document.createElement('thead'),tr=document.createElement('tr');['拍摄时段','状态','选择'].forEach(label=>{const th=document.createElement('th');th.textContent=label;th.scope='col';tr.append(th);});head.append(tr);table.append(head);const body=document.createElement('tbody');
    schedule.slots.forEach(slot=>{const row=document.createElement('tr'),selected=selectedSlot?.id===slot.id,held=selected&&completed&&receipt?.slotHeld,status=held?'occupied':slot.status;if(selected)row.className='selected';const time=document.createElement('td');time.className='time';time.textContent=slot.start.slice(11,16)+' — '+slot.end.slice(11,16);const state=document.createElement('td'),tag=document.createElement('span');tag.className='slot-status '+status;tag.textContent={available:'可提交意向',occupied:'已占用',unavailable:'暂不开放'}[status];state.append(tag);const action=document.createElement('td'),button=document.createElement('button');button.type='button';button.disabled=!slot.can_book||sending||Boolean(held);button.textContent=held?'已为你保留':selected?'已选择 ✓':slot.can_book?'选这个时段':'不可选';button.setAttribute('aria-label',(held?'已为你保留 ':selected?'已选择 ':'选择 ')+time.textContent);button.setAttribute('aria-pressed',String(selected));button.addEventListener('click',()=>{if(sending||tableLoading||held)return;if(!customerFeatures.event_batch_v1&&visits.size&&!visits.has(schedule.date)){say('当前每次可登记一个拍摄日。如需更换日期，请先移除已选日期；多天安排请联系慕言。',true);return;}stashVisit();selectedSlot=slot;edited();renderForm();renderTable();updateSummary();say('同一天重新选择会替换原时段，其他日期保持不变。');});action.append(button);row.append(time,state,action);body.append(row);});table.append(body);root.append(table);
    $('selectedTimeHint').textContent=selectedSlot?schedule.session+' · '+schedule.date+' '+selectedSlot.start.slice(11,16)+'–'+selectedSlot.end.slice(11,16)+'，已选中此时段。':'请在上方时间表选择一个可提交意向的时段。';
  }
  function renderPackages(keep=false){
    const previous=keep?$('package').value:'';const items=(schedule?.packages||catalog?.event_packages||[]).filter(item=>!item.party_type||item.party_type===parties.event);$('package').replaceChildren();
    if(!items.length){$('package').append(new Option('具体套餐提交后沟通',''));}
    else{const placeholder=new Option('请选择'+partyLabels[parties.event]+'场照套餐','');placeholder.disabled=true;placeholder.selected=true;$('package').append(placeholder);['basic','retouch',''].forEach(processing=>{const group=document.createElement('optgroup');group.label=processing==='basic'?'普修套餐':processing==='retouch'?'精修套餐':'其他套餐';items.filter(item=>(item.processing||'')===processing).forEach(item=>group.append(new Option(item.label,item.id)));if(group.children.length)$('package').append(group);});if(items.some(item=>item.id===previous))$('package').value=previous;}
    $('package').required=items.length>0;$('packageRequired').hidden=!items.length;
    $('packageHint').textContent='选择'+partyLabels[parties.event]+'套餐，查看张数和费用。';renderPackagePrice();
  }
  function renderPackagePrice(){const item=(schedule?.packages||catalog?.event_packages||[]).find(p=>p.id===$('package').value),root=$('packagePricing');root.replaceChildren();root.hidden=!item;if(!item)return;const title=document.createElement('strong'),copy=document.createElement('p');title.textContent=item.label;copy.textContent=item.description;root.append(title,copy);if(item.pricing?.kind==='base_plus_retouch'){const note=document.createElement('p');note.className='variable-price-note';note.textContent='这里显示的是基础费用，不是最终总价。精修张数及最终尾款以沟通确认为准；仅套餐内全部照片均精修时，享受套餐优惠，部分精修不享受套餐减免。';root.append(note);}}
  $('package').addEventListener('change',()=>{renderPackagePrice();updateSummary();});
  async function loadSchedule(id,keep=false){
    stashVisit();requestedScheduleId=id;
    const generation=++tableGeneration,old=keep?selectedSlot?.id:null;tableLoading=true;$('refreshTable').disabled=true;if(!keep){selectedSlot=null;schedule=null;$('timeTable').textContent='正在加载这个场次的时间表…';renderPackages(false);updateSummary();}submitState();
    try{const response=await api('/api/public/event-schedules/'+encodeURIComponent(id));if(generation!==tableGeneration)return;schedule=response.schedule;selectedSlot=schedule.slots.find(slot=>slot.id===old&&slot.can_book)||null;$('sessionChoices').querySelectorAll('button').forEach(button=>{const active=button.dataset.id===id;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});renderPackages(keep);activateVisit();renderTable();updateSummary();}
    catch(error){if(generation===tableGeneration){schedule=null;selectedSlot=null;$('timeTable').textContent='时间表暂时无法加载，请重新选择场次。';renderPackages(false);updateSummary();say(error.message,true);}}
    finally{if(generation===tableGeneration){tableLoading=false;$('refreshTable').disabled=false;submitState();}}
  }
  $('refreshTable').addEventListener('click',()=>{if(!sending)start();});
  async function chooseEventOption(option,keep=false){
    stashVisit();const previous=keep?schedule?.id:null,previousSlot=keep?selectedSlot?.id:null,previousPackage=keep?$('package').value:'';
    if(selectedOption?.id!==option?.id)templateDay=0;
    selectedOption=option;requestedScheduleId='';tableGeneration++;schedule=null;selectedSlot=null;tableLoading=false;
    $('eventOptionTitle').textContent=option?.title||'场照活动暂未开放';
    $('openExhibition').disabled=!option;
    $('sessionChoices').replaceChildren();$('timeTable').replaceChildren();
    $('tableTitle').textContent='选择一场，看看时间安排';$('refreshTable').disabled=!option;
    renderPackages(keep);updateSummary();submitState();
    $('eventOptionChoices').querySelectorAll('button').forEach(button=>{const active=button.dataset.id===option?.id;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    const sessions=option?.sessions||[];
    if(!sessions.length){
      const text=option?.message||'本场时间表待开放，请稍后再来查看。';
      $('tableTitle').textContent=(option?.title||'场照')+' · 时间表待开放';$('timeTable').textContent=text;$('selectedTimeHint').textContent=text;
      const template=selectedTemplate();
      if(template){
        template.days.forEach((day,i)=>{const button=document.createElement('button');button.type='button';const name=document.createElement('strong'),date=document.createElement('small');name.textContent=day.session;date.textContent=day.date;button.append(name,date);button.addEventListener('click',()=>{if(sending)return;templateDay=i;renderTemplate();edited();});$('sessionChoices').append(button);});renderTemplate();
      }
      if(!option)$('exhibitionContent').hidden=false;
      return;
    }
    sessions.forEach(session=>{
      const button=document.createElement('button');button.type='button';button.dataset.id=session.id;button.setAttribute('aria-pressed','false');
      const label=document.createTextNode(session.session+' 场次'),date=document.createElement('small');date.textContent=session.date;button.append(label,date);
      button.addEventListener('click',()=>{if(sending)return;edited();loadSchedule(session.id);});$('sessionChoices').append(button);
    });
    const active=sessions.find(session=>session.id===previous)||sessions[0];
    await loadSchedule(active.id,Boolean(previous&&active.id===previous));
    if(keep&&schedule?.id===previous){
      const stored=visits.get(visitKey(selectedOption?.id||'',schedule.date));
      selectedSlot=stored?.event_id===schedule.id?retainedSlot(schedule,stored):schedule.slots.find(slot=>slot.id===previousSlot&&slot.can_book)||null;
      if([...$('package').options].some(item=>item.value===previousPackage))$('package').value=previousPackage;
      renderPackagePrice();renderTable();updateSummary();submitState();
    }
  }
  async function loadEventOptions(){
    const data=await api('/api/public/event-options');eventOptions=(data.items||[]).map(option=>({...option,title:eventTemplates.find(item=>item.id===option.id)?.title||option.title}));
    // Announce this exhibition before backend setup. These are display-only days,
    // never schedule/slot IDs; only real public API sessions can be submitted.
    const worldline=eventTemplates.find(item=>item.id==='shijiexian-202701');
    if(!eventOptions.some(item=>item.id===worldline.id))eventOptions=[...eventOptions,{id:worldline.id,title:worldline.title,state:'awaiting_schedule',sessions:[]}];
    const choices=$('eventOptionChoices');choices.replaceChildren();choices.hidden=eventOptions.length<=1;
    eventOptions.forEach(option=>{const button=document.createElement('button');button.type='button';button.dataset.id=option.id;button.textContent=option.title;button.addEventListener('click',async()=>{if(!sending){await chooseEventOption(option);edited();}});choices.append(button)});
    await chooseEventOption(eventOptions.find(option=>option.id===(selectedOption?.id||params.get('event')))||eventOptions[0]||null,true);
  }
  function showConnectionProblem(autoOpen=true){
    ready=false;
    $('serviceStatus').hidden=false;
    $('serviceStatus').classList.add('error');
    $('connectionMessage').textContent='在线预约暂时无法连接。';
    $('retryBookingConnection').hidden=false;
    submitState();
    if(autoOpen&&!completed&&!$('contactDialog').open)openContactFallback('connection');
  }
  async function start(){
    if(initializing||sending)return;
    initializing=true;submitState();
    $('serviceStatus').hidden=false;
    $('serviceStatus').classList.remove('error');
    $('connectionMessage').textContent='正在检查预约服务连接…';
    $('retryBookingConnection').hidden=true;
    try{
      // Check the endpoints the form actually needs, using the same CORS and cache settings.
      const [options,values]=await Promise.all([
        api('/api/public/options'),
        api('/api/public/service-catalog')
      ]);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(options.today)||!Array.isArray(values.portrait_addons)||!Array.isArray(values.event_packages)||!values.snow||!Array.isArray(values.effects?.options)){
        throw Error('预约服务暂时无法提供表单资料。');
      }
      // Fail closed: /api/health blocks cross-origin requests, so pickup addresses require an explicit public
      // backend_version/app_version >= 1.15.17 or the pickup_locations_v1 capability. A rolled-back 1.15.16
      // (which exposes neither) keeps the fields hidden and sends no pickup keys instead of triggering a 400.
      const advertisedVersion=[values.backend_version,values.app_version,options.backend_version,options.app_version].find(value=>typeof value==='string'&&value.trim());
      pickupApiSupported=versionAtLeast(advertisedVersion||'0','1.15.17')||options.customer_features?.pickup_locations_v1===true;
      submissionHold=options.event_occupancy==='on_submission';$('eventHoldNote').textContent=(submissionHold?slotAvailability.holdCopy+' ':'')+'提交排单申请后，请截图保存小计划，联系慕言确认实际排单。';
      customerFeatures=options.customer_features||{};
      renderEventDayGuide();
      catalog=detailUI.normalizeCatalog(values);$('portraitDate').min=options.today;$('snowDate').min=options.today;renderAddons();renderForm();ready=true;
      $('serviceStatus').hidden=true;
      try{
        await loadEventOptions();if(visits.size)await recheckVisits();
        if(pendingEventRestore){const warning=await reconcileRestoredEvent();if(warning)say(warning,true);}
        const dialog=$('contactDialog');
        if(dialog.open&&['connection','schedule'].includes(dialog.dataset.state))dialog.close();
      }catch(error){
        tableGeneration++;schedule=null;selectedSlot=null;tableLoading=false;$('timeTable').textContent='活动时间表暂时无法读取，请稍后重试。';
        $('selectedTimeHint').textContent='时间表暂不可用，请稍后重试。';
        if(service()==='event'){
          say(error.message,true);
          if(!completed)openContactFallback('schedule');
        }
      }
    }catch{showConnectionProblem();}
    finally{
      initializing=false;
      submitState();refreshSavedState();
    }
  }
  $('retryBookingConnection').addEventListener('click',start);
  $('contactConnectionHelp').addEventListener('click',event=>{
    if(!plainClick(event))return;
    event.preventDefault();
    openContactFallback('connection');
  });
  $('retryContactConnection').addEventListener('click',()=>{
    if(initializing||sending)return;
    $('retryContactConnection').disabled=true;
    start().finally(()=>{$('retryContactConnection').disabled=false;});
  });
  function payload(){
    stashServiceDay();
    const kind=service();const body={category:mode,nickname:$('nickname').value.trim(),character:(kind==='effects'?$('effectsCharacter'):$('character')).value.trim(),contact_type:$('contactType').value,contact:$('contact').value.trim(),consent:$('consent').checked};
    if(kind==='effects'){
      const notes=$('notes').value.trim();if(notes&&!customerFeatures.booking_details_v2)throw Error('补充备注的在线提交暂未开放，请保留填写内容，联系慕言确认。');
      return {...body,sub_category:'effects',work_ip:$('effectsIP').value.trim(),effect_description:$('effectsBrief').value.trim(),...(customerFeatures.booking_details_v2?{notes}:{})};
    }
    body.notes=$('notes').value.trim();body.party_type=parties[kind];
    if(['portrait','snow'].includes(kind)){
      if((peopleCount(kind)>1||kind==='portrait'&&multiLocation())&&!customerFeatures.booking_details_v2)throw Error('这类详细拍摄安排的在线提交暂未开放，请保留填写内容，联系慕言确认。');
      if(customerFeatures.booking_details_v2)body.participants=peopleEditors[kind].value();
    }
    if(kind==='snow')return {...body,sub_category:'snow',preferred_date:$('snowDate').value};
    if(kind==='portrait'){
      const addonInputs=Array.from($('portraitAddons').querySelectorAll('input:checked')),selectedAddons=addonInputs.map(input=>catalog?.portrait_addons.find(item=>item.id===input.value)).filter(Boolean),needsPickup=selectedAddons.some(item=>item.requires_pickup);
      Object.assign(body,{sub_category:'',preferred_date:$('portraitDate').value,preferred_time:timeEditor.value(),venue_type:$('venueType').value,location:multiLocation()?locationEditor.value()[0]:$('location').value.trim(),needs_pickup:needsPickup,addons:addonInputs.map(input=>input.value)});
      if(needsPickup&&pickupApiSupported){const pickup=$('pickupLocation').value.trim();body.pickup_location=pickup;body.dropoff_location=$('dropoffSameAsPickup').checked?pickup:$('dropoffLocation').value.trim();}
      if(parties.portrait==='multiple')body.people=Number($('portraitPeople').value);if(multiLocation()&&customerFeatures.booking_details_v2)body.location_plan=locationEditor.value();
    }
    else{
      stashVisit();const items=visitList();if(!items.length||items.some(visitError))throw Error('请补全每一天的时段、角色、套餐和风格。');
      const sessionsNow=eventSessions();if(items.some(value=>value.option_id!==selectedOption?.id||!sessionsNow.some(session=>session.id===value.event_id)))throw Error('已选场照日期与当前漫展不一致，请重新选择。');
      if(customerFeatures.event_batch_v1)return {category:'event',nickname:body.nickname,contact_type:body.contact_type,contact:body.contact,consent:body.consent,registration_flow:registrationFlows.event,visits:items.map(value=>({event_id:value.event_id,event_slot_id:value.event_slot_id,character:value.character,party_type:value.party_type,package_id:value.package_id,shoot_style:value.shoot_style,partner_nickname:value.partner_nickname,partner_character:value.partner_character,notes:value.notes,...(customerFeatures.booking_details_v2?{participants:[{cn:body.nickname,character:value.character},...(value.party_type==='double'?[{cn:value.partner_nickname,character:value.partner_character}]:[])]}:{})}))};
      if(items.length>1)throw Error('多日预约服务暂未开放，请联系慕言确认。');
      const value=items[0];Object.assign(body,{event_id:value.event_id,event_slot_id:value.event_slot_id,character:value.character,party_type:value.party_type,package_id:value.package_id,shoot_style:value.shoot_style,partner_nickname:value.partner_nickname,partner_character:value.partner_character,registration_flow:registrationFlows.event,notes:value.notes});
    }
    return body;
  }
  function busy(value){
    sending=value;$('formFields').disabled=value;
    document.querySelectorAll('.service-choices button,.registration-choice button,#sessionChoices button,#openExhibition').forEach(button=>button.disabled=value);
    if(value)$('submit').setAttribute('aria-busy','true');else $('submit').removeAttribute('aria-busy');
    $('retryUnconfirmedSubmit').disabled=value;
    submitState();refreshSavedState();
  }
  $('bookingForm').addEventListener('submit',async event=>{
    event.preventDefault();
    if(sending)return;
    if(completed&&receipt){openContacts(receipt);return;}
    if(initializing){say('正在检查预约服务，请稍候。');return;}
    if(!ready){
      const draft=meaningfulDraft(captureDraft());
      if(draft)saveDraftNow(true);
      openContactFallback('connection','',draft?capturePlan():null);
      return;
    }
    if(!validateSubmission())return;
    if(draftNeedsChoice(localRecords.read('draft'))){
      refreshSavedState('本机还有上次的草稿。要提交当前资料，请先选择「重新填写（替换草稿）」。');
      showSavedReminder(true);
      return;
    }
    let body;
    try{body=payload();}catch(error){say(error.message,true);return;}
    const next=JSON.stringify(body),retryingUnconfirmed=pendingSubmission&&next===signature;
    if(retryingUnconfirmed&&retryCount>=MAX_SUBMIT_RETRIES){
      say('同一笔提交已重试 '+MAX_SUBMIT_RETRIES+' 次仍未收到成功回执。请先联系慕言核对，不要继续重复提交。',true);
      saveDraftNow(true);openContactFallback('unconfirmed','',capturePlan());return;
    }
    body.request_id=next===signature?requestId:crypto.randomUUID();
    if(new TextEncoder().encode(JSON.stringify(body)).length>16000){say('本次填写内容较多，请精简备注后重试；如需保留全部细节，请联系慕言确认。',true);return;}
    const submitted=service(),submittedPlan=capturePlan();
    const endpoint=submitted==='event'&&customerFeatures.event_batch_v1?'/api/public/event/booking-batches':'/api/public/'+mode+'/bookings';
    busy(true);
    const deadline=performance.now()+5000;
    let result,posted=false;
    try{
      if(submitted==='event'&&submissionHold&&!retryingUnconfirmed){
        say('正在核对所选时段…');
        await slotAvailability.check(path=>api(path,{},Math.max(1,deadline-performance.now())),body.visits||[body]);
      }
      if(performance.now()>=deadline)throw Error('核对时段用时过长，请重试。');
      requestId=body.request_id;signature=next;pendingSubmission=true;
      if(!retryingUnconfirmed)retryCount=0;else retryCount=Math.min(MAX_SUBMIT_RETRIES,retryCount+1);
      saveDraftNow(true);
      say('正在提交，等待预约服务确认…');
      posted=true;
      result=await api(endpoint,{method:'POST',body:JSON.stringify(body)},Math.max(1,deadline-performance.now()));
      if(!bookingAcknowledged(result))throw Error('暂未收到完整的预约回执。');
    }catch(error){
      const conflicts=slotAvailability.conflicts(error);
      if(conflicts.length){
        if(posted){pendingSubmission=false;retryCount=0;}
        await reselectEventSlots(conflicts);
        saveDraftNow(true);
      }else if(!posted){
        const message='暂时无法核对时段，本次尚未提交。可以重试，或截图联系慕言。';
        say(message,true);
        saveDraftNow(true);
        openContactFallback('slot-check',message,submittedPlan);
      }else{
        const rejected=error.rejected&&(!retryingUnconfirmed||error.code==='duplicate_day');
        const message=errorCopy(error,submitted,body);
        pendingSubmission=!rejected;if(rejected)retryCount=0;
        say(rejected?message:'提交结果暂未确认，请联系慕言核对。',true);
        saveDraftNow(true);
        openContactFallback(rejected?'rejected':'unconfirmed',message,submittedPlan);
      }
      return;
    }finally{busy(false);renderForm();if(service()==='event'&&schedule)renderTable();}
    const intentNumber=typeof result.intent_number==='string'?result.intent_number:'';
    const slotHeld=submitted==='event'&&submissionHold&&!result.preview;
    receipt={...result,service:result.service||submitted,registrationFlow:registrationFlows[submitted],nickname:body.nickname,character:body.character||'',intent_number:intentNumber,slotHeld,plan:{...submittedPlan,id:result.id,intent_number:intentNumber,preview:Boolean(result.preview)}};
    completed=true;saveReceipt();submitState();if(slotHeld&&schedule)renderTable();say(result.preview?'本地预览填写完成。':slotHeld?'时段已为你保留，预约待慕言确认。':'意向已收到，请截图保存小计划并私发给慕言确认。');
    openContacts(receipt,{celebrate:!result.preview});
  });
  const visitList=()=>Array.from(visits.values()).filter(value=>Boolean(selectedOption)&&value.option_id===selectedOption.id).sort((a,b)=>a.date.localeCompare(b.date));
  function isUnconfirmedSlot(value){
    if(!pendingSubmission||!value?.event_slot_id)return false;
    try{
      const sent=JSON.parse(signature);
      return sent.category==='event'&&(sent.visits||[sent]).some(item=>item.event_id===value.event_id&&item.event_slot_id===value.event_slot_id);
    }catch{return false;}
  }
  function retainedSlot(table,value){
    if(!value)return null;
    const slot=table.slots.find(item=>item.id===value.event_slot_id);
    if(slot?.can_book)return slot;
    // Keep the submitted choice available for receipt recovery, even if it now shows occupied.
    return isUnconfirmedSlot(value)?slot||{id:value.event_slot_id,start:value.start,end:value.end,can_book:false}:null;
  }
  async function reselectEventSlots(conflicts){
    const blocked=new Map(conflicts.map(issue=>[slotAvailability.slotKey(issue),issue]));
    const affected=[];
    for(const visit of visitList()){
      const issue=blocked.get(slotAvailability.slotKey(visit));
      if(!issue)continue;
      visit.event_slot_id='';visit.available=false;visit.time_issue=slotAvailability.issueCopy(issue);
      validatedEventDays.add(visit.event_id);affected.push(visit);
      if(schedule?.id===visit.event_id)selectedSlot=null;
    }
    const first=affected[0],hint=slotAvailability.issueCopy(conflicts[0]);
    if(first&&schedule?.id===first.event_id)await loadSchedule(first.event_id,true);
    await revealSubmissionIssue({id:'timeTable',message:first?.time_issue||hint,eventVisit:first});
    say(hint+(affected.length>1?' 有 '+affected.length+' 天需要重选。':'')+' 其他资料已保留。',true);
  }
  function stashVisit(){
    if(service()!=='event'||!schedule||!selectedSlot)return;
    const pkg=(schedule.packages||catalog?.event_packages||[]).find(item=>item.id===$('package').value);
    visits.set(visitKey(selectedOption?.id||'',schedule.date),{option_id:selectedOption?.id||'',event_id:schedule.id,event_slot_id:selectedSlot.id,date:schedule.date,session:schedule.session,title:selectedOption?.title||schedule.title,start:selectedSlot.start,end:selectedSlot.end,available:Boolean(selectedSlot.can_book||isUnconfirmedSlot({event_id:schedule.id,event_slot_id:selectedSlot.id})),character:$('character').value.trim(),party_type:parties.event,package_id:$('package').value,package_label:pkg?.label||'',shoot_style:$('eventStyle').value,partner_nickname:$('partnerNickname').value.trim(),partner_character:$('partnerCharacter').value.trim(),notes:$('notes').value.trim()});
  }
  function activateVisit(){
    if(service()!=='event'||!schedule)return;
    const saved=visits.get(visitKey(selectedOption?.id||'',schedule.date)),value=saved?.event_id===schedule.id?saved:null;
    selectedSlot=retainedSlot(schedule,value);
    parties.event=value?.party_type||'single';$('character').value=value?.character||'';$('eventStyle').value=value?.shoot_style||'';
    $('partnerNickname').value=value?.partner_nickname||'';$('partnerCharacter').value=value?.partner_character||'';$('notes').value=value?.notes||'';drafts.event=$('notes').value;
    renderPackages(false);
    if(value?.package_id&&isUnconfirmedSlot(value)&&![...$('package').options].some(item=>item.value===value.package_id))$('package').append(new Option(value.package_label||'上次提交的套餐',value.package_id));
    if(value&&[...$('package').options].some(item=>item.value===value.package_id))$('package').value=value.package_id;
    renderPackagePrice();renderForm();
  }
  function visitIssue(value){return !value.available?{id:'timeTable',message:value.time_issue||'原时段已不可选，请重新选择。'}:!value.character?{id:'character',message:'请填写本日角色。'}:!value.package_id?{id:'package',message:'请选择本日套餐。'}:!['bright','dark'].includes(value.shoot_style)?{id:'eventStyle',message:'请选择本日风格。'}:value.party_type==='double'&&!value.partner_nickname?{id:'partnerNickname',message:'请填写本日同行 CN。'}:value.party_type==='double'&&!value.partner_character?{id:'partnerCharacter',message:'请填写本日同行角色。'}:null;}
  function visitError(value){return visitIssue(value)?.message||'';}
  function eventSessions(){
    return (selectedOption?.sessions||[]).filter(session=>typeof session.id==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(session.date||'')).map(session=>({id:session.id,session:session.session||'',date:session.date}));
  }
  function renderEventDayGuide(){
    const guide=$('eventDayGuide'),badge=$('eventGuideBadge'),detail=$('eventGuideExample'),toggle=$('eventGuideToggle');if(!guide)return;
    const items=visitList(),sessions=eventSessions();
    const setDetail=(text,collapsible)=>{detail.textContent=text;toggle.hidden=!collapsible;if(!collapsible){detail.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.textContent='说明';}};
    if(!customerFeatures.event_batch_v1){
      badge.textContent='每次 1 天';badge.hidden=false;
      guide.textContent='当前每次可填写 1 个拍摄日';
      setDetail('',false);
      return;
    }
    if(!sessions.length){
      badge.textContent='可多天一次提交';badge.hidden=!selectedTemplate();
      guide.textContent=selectedTemplate()?'本场时间表待开放':'请先选择一场漫展';
      setDetail('',false);
      return;
    }
    const picked=new Set(items.map(value=>value.event_id)),remaining=sessions.filter(session=>!picked.has(session.id));
    if(sessions.length<=1){
      badge.textContent='本场共 1 天';badge.hidden=false;
      guide.textContent=items.length?'已选 1 天：'+(items[0].session||'')+' · '+(items[0].date||''):'本场可排 1 天';
      setDetail('',false);
      return;
    }
    badge.textContent='可多天一次提交';badge.hidden=false;
    if(!items.length){
      guide.textContent='同一场漫展可一次填写 '+sessions.length+' 天';
      setDetail('先选 '+sessions[0].session+'（'+sessions[0].date+'）的时段，再点 '+sessions.slice(1).map(session=>session.session).join('、')+' 继续选；已选日期会累计，最后一起提交。',true);
    }else if(remaining.length){
      guide.textContent='已选 '+items.length+' 天，还能继续选 '+remaining.length+' 天';
      setDetail('已选 '+items.map(value=>value.session+' · '+value.date).join('、')+'；继续点 '+remaining.map(session=>session.session+' · '+session.date).join('、')+' 选出另一天，多天会一起提交。',true);
    }else{
      guide.textContent='已选 '+items.length+' 天，将一起提交';
      setDetail('已选 '+items.map(value=>value.session+' · '+value.date).join('、')+'；可继续选其他日期，或向下填写联系与拍摄资料一起提交。',true);
    }
  }
  $('eventGuideToggle').addEventListener('click',()=>{const detail=$('eventGuideExample'),toggle=$('eventGuideToggle'),open=detail.hidden;detail.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'收起':'说明';});
  function markSessionChoices(){
    const picked=new Set(visitList().map(value=>value.event_id));
    $('sessionChoices').querySelectorAll('button[data-id]').forEach(button=>button.classList.toggle('is-picked',picked.has(button.dataset.id)));
  }
  function renderContactHint(){
    const hint=$('contactSharedHint');if(!hint)return;
    hint.hidden=!(service()==='event'&&customerFeatures.event_batch_v1&&(eventSessions().length>1||visitList().length>1));
    hint.textContent='场照多天共用同一份联系方式，填写一次即可。';
  }
  function renderVisitCards(){
    markSessionChoices();renderEventDayGuide();renderContactHint();renderEventNextDays();
    const root=$('eventSelections'),items=visitList();root.replaceChildren();
    root.hidden=$('eventSelectionCount').hidden=service()!=='event'||!items.length;
    const sessions=eventSessions(),picked=new Set(items.map(value=>value.event_id)),remaining=sessions.filter(session=>!picked.has(session.id));
    const multi=customerFeatures.event_batch_v1&&sessions.length>1;
    $('eventSelectionCount').textContent='已添加 '+items.length+' 天场照'+(multi?(remaining.length?' · 还可选 '+remaining.length+' 天':' · 将一起提交'):'');
    $('eventContinue').hidden=service()!=='event'||!items.some(item=>item.available);
    if(!$('eventContinue').hidden)$('eventContinue').textContent='已选 '+items.length+' 天 · 填写联系与拍摄资料 ↓';
    if(root.hidden)return;
    items.forEach(value=>{
      const card=document.createElement('article'),head=document.createElement('div'),title=document.createElement('strong'),text=document.createElement('p'),actions=document.createElement('div');
      const error=visitError(value),attempted=validatedEventDays.has(value.event_id)||!value.available;card.className='event-day-card'+(schedule?.id===value.event_id?' is-current':'')+(error&&attempted?' is-unavailable':'');card.dataset.date=value.date;
      head.className='event-day-head';title.textContent=value.session+' · '+value.date+' '+(value.event_slot_id?value.start.slice(11,16)+'–'+value.end.slice(11,16):'时段待重选');head.append(title);
      text.textContent=(value.character||'角色待填写')+' · '+(value.package_label||'套餐待选择')+' · '+(value.shoot_style==='bright'?'亮灰':value.shoot_style==='dark'?'暗调':'风格待选择');
      actions.className='event-day-actions';const edit=document.createElement('button'),remove=document.createElement('button');edit.type=remove.type='button';edit.textContent='填写／修改这天';remove.textContent='移除这天';edit.disabled=remove.disabled=sending;
      edit.addEventListener('click',async()=>{if(sending)return;const option=eventOptions.find(item=>item.id===value.option_id);if(!option){say('原活动暂不可用，请联系慕言。',true);return;}stashVisit();await chooseEventOption(option,true);if(schedule?.id!==value.event_id)await loadSchedule(value.event_id,true);$('detailHeading').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});
      remove.addEventListener('click',async()=>{
        if(sending||remove.disabled)return;
        const current=schedule?.id===value.event_id&&schedule.date===value.date;
        remove.disabled=true;visits.delete(visitKey(value.option_id,value.date));
        if(current){
          selectedSlot=null;const next=visitList()[0];
          if(next){
            await loadSchedule(next.event_id,false);
          }else{
            parties.event='single';$('character').value='';$('eventStyle').value='';$('partnerNickname').value='';$('partnerCharacter').value='';$('notes').value='';$('package').value='';renderPackages(false);renderParty('event');renderTable();
          }
        }
        renderForm();edited();updateSummary();
      });
      actions.append(edit,remove);card.append(head,text);if(error){const note=document.createElement('p');note.className=attempted?'unavailable-note':'field-help';note.textContent=(attempted?'':'待填写 · ')+error;card.append(note);}card.append(actions);root.append(card);
    });
  }
  function scrollToEventTarget(target,block='center'){
    if(!target)return;
    target.scrollIntoView({block,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  function renderEventNextDays(){
    const root=$('eventNextDays'),actions=$('eventNextDaysActions');if(!root||!actions)return;
    const kind=service(),sessions=eventSessions(),selected=kind==='event'&&Boolean(schedule&&selectedSlot);
    const visible=kind==='event'&&Boolean(customerFeatures.event_batch_v1)&&sessions.length>1&&selected&&!completed;
    if(!visible){root.hidden=true;actions.replaceChildren();return;}
    const items=visitList(),currentId=schedule?.id;
    const remaining=sessions
      .filter(session=>session.id!==currentId)
      .map(session=>({session,visit:items.find(value=>value.event_id===session.id)}))
      .filter(({visit})=>!visit||Boolean(visitIssue(visit)))
      .sort((a,b)=>a.session.date.localeCompare(b.session.date));
    if(!remaining.length){root.hidden=true;actions.replaceChildren();return;}
    root.hidden=false;actions.replaceChildren();
    remaining.forEach(({session,visit})=>{
      const button=document.createElement('button'),title=document.createElement('strong'),state=document.createElement('small');
      button.type='button';button.disabled=sending||tableLoading;
      button.dataset.nextDay=session.id;button.dataset.date=session.date;button.dataset.mode=visit?'continue':'select';
      title.textContent=session.session+' · '+session.date;
      state.textContent=visit?'继续填写':'选时段';
      button.setAttribute('aria-label',visit?'继续填写 '+session.session+' · '+session.date:'选择 '+session.session+' · '+session.date+' 的时段');
      button.append(title,state);
      button.addEventListener('click',async()=>{
        if(sending||tableLoading||button.disabled)return;
        button.disabled=true;
        const existing=visitList().find(value=>value.event_id===session.id);
        stashVisit();
        if(existing){
          await loadSchedule(existing.event_id,false);
          if(schedule?.id===existing.event_id)scrollToEventTarget($('detailHeading'),'start');
        }else{
          await loadSchedule(session.id,false);
          if(schedule?.id===session.id){
            const first=Array.from($('timeTable').querySelectorAll('button')).find(item=>!item.disabled);
            scrollToEventTarget(first||$('timeTable'),'center');
            if(first)first.focus({preventScroll:true});
          }
        }
        renderEventNextDays();
      });
      actions.append(button);
    });
  }
  async function recheckVisits(){
    const cache=new Map();await Promise.all(Array.from(visits.values()).map(async value=>{
      if(isUnconfirmedSlot(value)){value.available=true;return;}
      if(!value.event_slot_id)return;
      try{if(!cache.has(value.event_id))cache.set(value.event_id,api('/api/public/event-schedules/'+encodeURIComponent(value.event_id)));const data=(await cache.get(value.event_id)).schedule;
        const slot=data.slots.find(item=>item.id===value.event_slot_id),pkg=(data.packages||catalog.event_packages).find(item=>item.id===value.package_id&&(!item.party_type||item.party_type===value.party_type));
        value.available=Boolean(data.date===value.date&&slot?.can_book);if(slot){value.start=slot.start;value.end=slot.end;}if(value.package_id&&!pkg){value.package_id='';value.package_label='';}else if(pkg)value.package_label=pkg.label;
      }catch{value.available=false;}
    }));
    if(schedule&&selectedSlot&&!visits.get(visitKey(selectedOption?.id||'',schedule.date))?.available)selectedSlot=null;
    updateSummary();
  }
  function restoreVisitRecords(items,fallbackOptionId=''){
    visits.clear();if(!Array.isArray(items))return;
    for(const value of items.slice(0,31)){
      if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value.date))continue;
      const clean={};for(const key of ['option_id','event_id','event_slot_id','date','session','title','start','end','character','party_type','package_id','package_label','shoot_style','partner_nickname','partner_character','notes','time_issue'])clean[key]=typeof value[key]==='string'?value[key].slice(0,key==='notes'?700:200):'';
      if(!clean.option_id&&fallbackOptionId)clean.option_id=fallbackOptionId;
      if(!isUnconfirmedSlot(clean)&&!eventOptions.some(item=>item.id===clean.option_id))continue;
      if(!['single','double'].includes(clean.party_type))continue;clean.available=isUnconfirmedSlot(clean);visits.set(visitKey(clean.option_id,clean.date),clean);
    }
  }

  function capturePlan(){
    updateSummary();
    return {nickname:$('nickname').value.trim(),...window.MuyanPlanImage.snapshot(document.querySelector('.submission .summary-card'))};
  }
  function renderReceiptPlan(receipt){
    window.MuyanPlanImage.card($('receiptPlan'),{...receipt.plan,service:receipt.service,intent_number:displayIntentNumber(receipt),verification_code:window.MuyanPlanImage.codeOf(receipt)},{badge:'意向已收到'});
  }
  function finishCompletion(focus=true){
    clearTimeout(celebrationTimer);$('contactDialog').classList.remove('is-celebrating');if($('successCelebration').open)$('successCelebration').close();$('successCelebration').hidden=true;$('completionPetals').replaceChildren();$('contactResultBody').inert=false;
    if(focus&&$('contactDialog').open)$('closeContact').focus({preventScroll:true});
  }
  function celebrateCompletion(){
    finishCompletion(false);if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const root=$('completionPetals');
    const count=24,petals=document.createDocumentFragment();
    for(let i=0;i<count;i++){
      const petal=document.createElement('i');
      const angle=(i/count)*Math.PI*2,radial=105+(i%4)*34;
      petal.style.setProperty('--x',Math.round(Math.cos(angle)*radial)+'px');
      petal.style.setProperty('--y',Math.round(Math.sin(angle)*radial*.77-22)+'px');
      petal.style.setProperty('--r',(i%2?-1:1)*(70+i*11)+'deg');
      petal.style.setProperty('--delay',(i%5)*19+'ms');
      petals.append(petal);
    }
    root.append(petals);
    $('contactResultBody').inert=true;$('successCelebration').hidden=false;$('successCelebration').showModal();$('contactDialog').classList.add('is-celebrating');$('skipCompletion').focus({preventScroll:true});
    celebrationTimer=setTimeout(()=>finishCompletion(),1100);
  }
  $('skipCompletion').addEventListener('click',()=>finishCompletion());
  $('successCelebration').addEventListener('cancel',event=>{event.preventDefault();finishCompletion();});
  function showContactDialog(state,item=null,fallbackPlan=null){
    const dialog=$('contactDialog'),confirmed=Boolean(item),wasOpen=dialog.open;
    hideSavedReminder();
    contactReceipt=item;
    dialog.dataset.state=state;
    if(!wasOpen)channel='qq';
    if(!wasOpen||confirmed){qqAccount='main';$('contactQQAccount').value='main';}
    $('contactSuccessIcon').hidden=!confirmed||Boolean(item?.preview);
    $('contactPlanNext').hidden=!confirmed&&!fallbackPlan;
    $('receiptPlan').setAttribute('aria-label',confirmed?'已提交的这次的小计划':'本次填写的小计划');
    $('retryContactConnection').hidden=state!=='connection'&&state!=='schedule';
    $('retrySlotCheck').hidden=state!=='slot-check';
    const canRetryUnconfirmed=state==='unconfirmed'&&pendingSubmission&&Boolean(requestId&&signature)&&retryCount<MAX_SUBMIT_RETRIES;
    $('retryUnconfirmedSubmit').hidden=!canRetryUnconfirmed;
    if(canRetryUnconfirmed)$('retryUnconfirmedSubmit').textContent='按原内容重新提交（还可重试 '+(MAX_SUBMIT_RETRIES-retryCount)+' 次）';
    if(!confirmed){
      $('receiptManageLink').hidden=true;
      $('savedReceiptCodeHint').hidden=true;
      $('receiptPlan').replaceChildren();
      if(fallbackPlan){
        $('planNextTitle').textContent='本次填写的小计划';
        $('planSendHint').textContent='可以截图保存这次的小计划，并私发给慕言核对。';
        window.MuyanPlanImage.card($('receiptPlan'),fallbackPlan,{
          badge:state==='unconfirmed'?'提交待核对':'未提交',
          foot:'这是本次填写的内容，拍摄安排以慕言确认为准。'
        });
      }
    }
    renderContact();window.MuyanPickers?.refresh();
    if(!wasOpen)dialog.showModal();
    dialog.scrollTop=0;
  }
  function openContacts(item,{celebrate=false,saved=false}={}){
    const effects=item.service==='effects',event=item.service==='event',friend=item.registrationFlow==='friend';
    const missingCode=!item.preview&&!window.MuyanPlanImage.codeOf(item);
    const waitingForCode=missingCode&&(!saved||item.verificationIssued===false);
    $('successTitle').textContent=item.preview?'预览填写完成':effects?'后期需求已收到':event&&friend?'场照排单已收到':'拍摄意向已收到';
    if(waitingForCode){
      $('contactIntro').textContent='预约已收到，验证码暂未返回。请把小计划上的预约编号私发给慕言核对。';
    }else{
      $('contactIntro').textContent=item.preview?'仅作本地预览，未发送或占用档期，可截图核对计划。':item.slotHeld?'时段已为你保留，预约待慕言确认。':'请按下方说明私发截图确认。';
    }
    $('receiptManageLink').hidden=Boolean(item.preview)||waitingForCode;
    $('savedReceiptCodeHint').hidden=!missingCode||waitingForCode;
    const note=effects?'制作效果、费用和交付安排，以双方沟通确认为准。':item.service==='event'?'提交意向不代表档期已确认。确认预约后，由慕言拉你进拍摄群；具体安排以群聊通知为准。':'提交意向不代表档期已确认，具体安排以沟通结果为准。';
    $('contactFooter').textContent=note+' 如需更正本次信息，请联系慕言调整原预约，无需重复提交。';
    $('planNextTitle').textContent='截图保存计划图';
    renderReceiptPlan(item);
    showContactDialog('receipt',item);
    if(item===receipt)step(2);
    if(celebrate)celebrateCompletion();
  }
  function openContactFallback(state,message='',plan=null){
    const exhausted=state==='unconfirmed'&&pendingSubmission&&retryCount>=MAX_SUBMIT_RETRIES;
    $('successTitle').textContent='联系慕言';
    $('contactIntro').textContent=state==='connection'?'在线预约暂时无法连接，可以通过 QQ 或微信联系慕言。':state==='schedule'?'场照时间表暂时无法读取，可以联系慕言核对档期。':(state==='rejected'||state==='slot-check')?message:exhausted?'同一笔提交已重试 '+MAX_SUBMIT_RETRIES+' 次仍未收到成功回执。请先联系慕言核对是否已收到，不要继续重复提交。':'本次结果提交可能失败，请先联系慕言核对是否收到，避免重复登记。';
    $('contactFooter').textContent=state==='connection'||state==='schedule'?'可以重新连接，或关闭此窗口返回表单。':state==='rejected'?'填写内容仍在表单里，可返回检查，或通过上方联系方式沟通。':state==='slot-check'?'可点下方「重新核对并提交」重试；填写内容仍在表单里，也可关闭窗口返回查看。':exhausted?'已停止自动重试。请先联系慕言核对；填写内容仍在表单里，可关闭窗口返回查看。':'可按原内容重新提交核对结果（沿用上次同意、内容不变不会重复登记），或关闭窗口返回查看。';
    showContactDialog(state,null,plan);
  }
  async function performExactRetry(){
    if(sending||restoringDraft||!pendingSubmission||!requestId||!signature)return false;
    if(!/^[\w-]{1,100}$/.test(requestId))return false;
    let original;try{original=JSON.parse(signature);}catch{return false;}
    if(!original||typeof original!=='object'||Array.isArray(original))return false;
    if(retryCount>=MAX_SUBMIT_RETRIES){
      say('同一笔提交已重试 '+MAX_SUBMIT_RETRIES+' 次仍未收到成功回执。请先联系慕言核对，不要继续重复提交。',true);
      refreshSavedState();openContactFallback('unconfirmed','',capturePlan());return false;
    }
    if(!ready){
      if($('contactDialog').open)$('contactDialog').close();
      say('预约服务尚未连接，请恢复网络后再重新提交。',true);
      refreshSavedState('预约服务尚未连接，请恢复网络后再重新提交。');
      openContactFallback('connection');
      return false;
    }
    const body={...original,request_id:requestId};
    const submitted=body.category==='event'?'event':body.sub_category==='snow'?'snow':body.sub_category==='effects'?'effects':'portrait';
    const endpoint=submitted==='event'?(customerFeatures.event_batch_v1?'/api/public/event/booking-batches':'/api/public/event/bookings'):'/api/public/portrait/bookings';
    const submittedPlan=capturePlan();
    retryCount=Math.min(MAX_SUBMIT_RETRIES,retryCount+1);
    saveDraftNow(true);
    busy(true);say('正在按原内容重新核对提交结果…');
    let result;
    try{
      result=await api(endpoint,{method:'POST',body:JSON.stringify(body)},5000);
      if(!bookingAcknowledged(result))throw Error('暂未收到完整的预约回执。');
    }catch(error){
      const conflicts=slotAvailability.conflicts(error);
      if(conflicts.length){
        pendingSubmission=false;retryCount=0;await reselectEventSlots(conflicts);saveDraftNow(true);
      }else{
        const rejected=error.rejected&&error.code==='duplicate_day';
        const message=errorCopy(error,submitted,body);
        pendingSubmission=!rejected;if(rejected)retryCount=0;
        say(rejected?message:'提交结果暂未确认，请联系慕言核对。',true);
        saveDraftNow(true);
        openContactFallback(rejected?'rejected':'unconfirmed',message,submittedPlan);
      }
      return false;
    }finally{busy(false);renderForm();if(service()==='event'&&schedule)renderTable();}
    const intentNumber=typeof result.intent_number==='string'?result.intent_number:'';
    const slotHeld=submitted==='event'&&submissionHold&&!result.preview;
    receipt={...result,service:result.service||submitted,registrationFlow:body.registration_flow||registrationFlows[submitted],nickname:body.nickname,character:body.character||'',intent_number:intentNumber,slotHeld,plan:{...submittedPlan,id:result.id,intent_number:intentNumber,preview:Boolean(result.preview)}};
    completed=true;saveReceipt();submitState();if(slotHeld&&schedule)renderTable();say(result.preview?'本地预览填写完成。':slotHeld?'时段已为你保留，预约待慕言确认。':'意向已收到，请截图保存小计划并私发给慕言确认。');openContacts(receipt,{celebrate:!result.preview});
    return true;
  }
  function currentContact(){
    const channels=contactReceipt?.contacts?.channels||[];
    const qq=channel==='qq',small=qq&&qqAccount==='small';
    if(small)return {number:'2389375218',copy_value:'2389375218',qr_url:'images/qq-small.webp',copy_label:'复制 QQ 小号'};
    const fallback=qq?{number:'2745867337',copy_value:'2745867337',copy_label:'复制 QQ 号'}:{number:'mi20180709',copy_value:'mi20180709',copy_label:'复制微信号'};
    const receiptChannel=channels.find(item=>item.id===channel)||{};
    return {
      number:receiptChannel.number||fallback.number,
      copy_value:receiptChannel.copy_value||receiptChannel.number||fallback.copy_value,
      copy_label:receiptChannel.copy_label||fallback.copy_label,
      // 二维码固定使用本站随版本发布的 WebP；回执里的 qr_url 可能是旧后台返回的已下架 .png，不再用于图片地址。
      qr_url:qq?'images/qq.webp':'images/wechat.webp'
    };
  }
  const contactCode=$('contactQR');
  let contactCodeMotion=null;
  contactCode.addEventListener('load',()=>{
    if(!$('contactDialog').open||matchMedia('(prefers-reduced-motion: reduce)').matches||!contactCode.animate)return;
    contactCodeMotion?.cancel();
    contactCodeMotion=contactCode.animate([
      {opacity:.48,scale:.956},
      {opacity:1,scale:1}
    ],{duration:410,easing:'cubic-bezier(.16,1,.3,1)'});
    contactCodeMotion.id='muyan-contact-code';
  });
  function renderContact(){
    const item=currentContact(),qq=channel==='qq',small=qq&&qqAccount==='small';
    const confirmed=Boolean(contactReceipt);
    const friend=(contactReceipt?.registrationFlow??registrationFlows[service()])==='friend';
    $('contactQQ').textContent=confirmed?'QQ 大号':'QQ 联系';
    $('contactQQ').classList.toggle('active',qq);$('contactWechat').classList.toggle('active',!qq);$('contactQQ').setAttribute('aria-pressed',String(qq));$('contactWechat').setAttribute('aria-pressed',String(!qq));
    $('contactQQAccountField').hidden=!qq||confirmed;
    $('qqAddHelp').hidden=!qq||friend;
    $('qqBackupHelp').hidden=confirmed;
    $('contactHelp').hidden=confirmed;
    $('contactNotification').hidden=!contactReceipt||friend;
    const qrUrl=item.qr_url||new URL('images/'+(qq?'qq.webp':'wechat.webp'),location.href).href;
    if(contactCode.getAttribute('src')!==qrUrl){
      contactCodeMotion?.cancel();
      contactCode.src=qrUrl;
    }
    contactCode.alt=qq?'慕言 QQ '+(small?'小号':'大号')+'二维码':'慕言微信二维码';
    $('contactKind').textContent=qq?'QQ '+(small?'小号':'大号'):'微信号';
    $('copyNumber').replaceChildren(document.createTextNode(item.number));const hint=document.createElement('span');hint.textContent='点击复制 ↗';$('copyNumber').append(hint);$('copyButton').textContent=item.copy_label||('复制'+(qq?' QQ 号':'微信号'));
    $('contactHelp').textContent=qq?'复制所选 QQ 号后，在 QQ 搜索添加，或使用 QQ 扫码。':'复制微信号后，在微信搜索添加，或使用微信扫码。';$('copyStatus').textContent='';
    if(confirmed){
      const guidance=document.createElement('strong');
      guidance.textContent=friend?'截图保存下方小计划，在现有聊天中私发给慕言确认。':'截图保存下方小计划，添加慕言'+(qq?' QQ 大号':'微信')+'后，把截图私发给慕言确认。';
      $('planSendHint').replaceChildren(guidance);
    }
  }
  async function copyContact(){const item=currentContact(),qq=channel==='qq';try{await navigator.clipboard.writeText(item.copy_value||item.number);$('copyStatus').textContent=(qq?'QQ 号':'微信号')+'已复制。';}catch{$('copyStatus').textContent='暂时无法自动复制，请手动复制上方号码。';}}
  $('copyNumber').addEventListener('click',copyContact);$('copyButton').addEventListener('click',copyContact);
  $('contactQQAccount').addEventListener('change',()=>{qqAccount=$('contactQQAccount').value;renderContact();});
  $('contactQQ').addEventListener('click',()=>{channel='qq';renderContact();});$('contactWechat').addEventListener('click',()=>{channel='wechat';renderContact();});
  $('retrySlotCheck').addEventListener('click',()=>{
    if(sending||$('contactDialog').dataset.state!=='slot-check')return;
    $('contactDialog').close();
    $('bookingForm').requestSubmit();
  });
  $('retryUnconfirmedSubmit').addEventListener('click',async()=>{
    if(sending||restoringDraft)return;
    if(!pendingSubmission||!requestId||!signature||retryCount>=MAX_SUBMIT_RETRIES)return;
    $('contactDialog').close();
    await performExactRetry();
  });
  $('closeContact').addEventListener('click',()=>$('contactDialog').close());
  $('contactDialog').addEventListener('close',()=>finishCompletion(false));

  function clearFieldError(control){
    control.classList.remove('field-invalid');control.removeAttribute('aria-invalid');
    const id=control.id+'Error',error=$(id);if(error)error.remove();
    const descriptions=(control.getAttribute('aria-describedby')||'').split(/\s+/).filter(value=>value&&value!==id);
    if(descriptions.length)control.setAttribute('aria-describedby',descriptions.join(' '));else control.removeAttribute('aria-describedby');
  }
  function fieldMessage(control){
    if(control.id==='consent')return '请先查阅并同意拍摄注意事项。';
    if(control.validity.customError)return control.validationMessage;
    if(control.validity.patternMismatch)return control.id==='contact'?'请填写 5 至 15 位有效 QQ 号码。':'请按提示填写正确格式。';
    if(control.validity.rangeUnderflow||control.validity.rangeOverflow)return control.type==='date'?'请重新选择有效的期望日期。':'拍摄人数请填写 3 至 20 人。';
    if(control.validity.badInput)return '请填写正确的数字或日期。';
    const label=control.closest('label')?.cloneNode(true);label?.querySelectorAll('input,select,textarea,.field-error,.required').forEach(item=>item.remove());
    const name=(label?.textContent||'这一项').trim().replace(/\s+/g,' ');
    return (control.tagName==='SELECT'||control.type==='date'||control.dataset.picker==='time'?'请选择':'请填写')+name+'。';
  }
  function markFieldError(control,message){
    clearFieldError(control);control.classList.add('field-invalid');control.setAttribute('aria-invalid','true');
    const error=document.createElement('span');error.id=control.id+'Error';error.className='field-error';error.textContent=message||fieldMessage(control);
    const label=control.closest('label');if(control.id==='consent'&&label)label.after(error);else (label||control.parentElement).append(error);
    control.setAttribute('aria-describedby',((control.getAttribute('aria-describedby')||'')+' '+error.id).trim());
  }
  function clearTimeError(){clearFieldError($('timeTable'));}
  function clearValidation(){document.querySelectorAll('#bookingForm .field-invalid,#timeTable.field-invalid').forEach(clearFieldError);}
  function revealInvalid(control){
    if(control.id==='timeTable'){$('exhibitionContent').hidden=false;$('openExhibition').setAttribute('aria-expanded','true');$('openExhibition').querySelector('.expand-icon').textContent='−';}
    let parent=control.parentElement;while(parent){if(parent.tagName==='DETAILS')parent.open=true;parent=parent.parentElement;}
    requestAnimationFrame(()=>{const target=window.MuyanPickers?.buttonFor(control)||control;target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});target.focus({preventScroll:true});});
  }
  let readinessFrame=0,issueNavigationBusy=false;
  const invalidControl=control=>!control.disabled&&control.willValidate&&(!control.checkValidity()||control.required&&!control.value.trim());
  function firstSubmissionIssue(){
    const kind=service();
    for(const id of ['nickname','contactType','contact'])if(invalidControl($(id)))return {id,message:fieldMessage($(id))};
    const seen=new Set();
    for(const [index,day] of (serviceDays[kind]?dayList(kind):[]).entries()){
      const issue=seen.has(day.preferred_date)&&day.preferred_date?{id:kind==='snow'?'snowDate':'portraitDate',message:'同一天只能保留一份拍摄安排，请更换日期或移除重复的一天。'}:serviceDayError(day,kind);seen.add(day.preferred_date);
      if(issue)return {...issue,key:day.key,index};
    }
    if(kind==='event'){
      if(!visitList().length)return {id:'timeTable',message:schedule?'请至少选择一天的可提交时段。':'请先选择漫展与开放场次。'};
      for(const [index,visit] of visitList().entries()){const issue=visitIssue(visit);if(issue)return {...issue,eventVisit:visit,index};}
    }
    const current=Array.from(document.querySelectorAll('#bookingForm input,#bookingForm select,#bookingForm textarea')).find(control=>control.id!=='consent'&&invalidControl(control));
    if(current)return {id:current.id,message:fieldMessage(current)};
    if(!ready||initializing||kind==='event'&&tableLoading)return {id:kind==='event'?'timeTable':'serviceStatus',message:'预约服务正在核对，请稍后再试。',waiting:true};
    try{payload();}catch(error){return {id:'submit',message:error.message,waiting:true};}
    if(invalidControl($('consent')))return {id:'consent',message:fieldMessage($('consent'))};
    return null;
  }
  function queueReadiness(){
    if(readinessFrame)return;readinessFrame=requestAnimationFrame(()=>{
      readinessFrame=0;const issue=firstSubmissionIssue(),button=$('submissionReadiness');button.disabled=!issue||sending;button.textContent=issue?(issue.waiting?'暂未就绪：':'还差：')+(Number.isInteger(issue.index)?'第 '+(issue.index+1)+' 天 · ':'')+issue.message:'资料已齐，可以提交';
    });
  }
  async function revealSubmissionIssue(issue){
    if(!issue||issueNavigationBusy)return;issueNavigationBusy=true;
    try{
      if(issue.eventVisit){validatedEventDays.add(issue.eventVisit.event_id);renderVisitCards();}
      if(issue.key&&issue.key!==activeServiceDay[service()]){stashServiceDay();activateServiceDay(service(),issue.key);}
      if(issue.eventVisit&&schedule?.id!==issue.eventVisit.event_id){
        const option=eventOptions.find(value=>value.id===issue.eventVisit.option_id);if(option){if(selectedOption?.id!==option.id){stashVisit();await chooseEventOption(option,true);}if(schedule?.id!==issue.eventVisit.event_id)await loadSchedule(issue.eventVisit.event_id,true);}
      }
      const control=$(issue.id)||$('formMessage');if(control.id==='serviceStatus')control.hidden=false;markFieldError(control,issue.message);revealInvalid(control);
    }catch(error){say(error.message||'暂时无法定位这一天，请在已选日期中重新选择。',true);}finally{issueNavigationBusy=false;queueReadiness();}
  }
  $('submissionReadiness').addEventListener('click',()=>{stashServiceDay();stashVisit();const issue=firstSubmissionIssue();if(issue)revealSubmissionIssue(issue);else queueReadiness();});
  function validateSubmission(){
    if(issueNavigationBusy){say('正在切换到需要补充的日期，请稍后再试。');return false;}
    stashServiceDay();stashVisit();const issue=firstSubmissionIssue();
    if(issue){say((Number.isInteger(issue.index)?'第 '+(issue.index+1)+' 天有待完善的信息。':'')+issue.message,true);revealSubmissionIssue(issue);return false;}
    clearValidation();queueReadiness();return true;
  }
  ['input','change'].forEach(type=>$('bookingForm').addEventListener(type,event=>{const control=event.target;if(control.matches('input,select,textarea')&&control.classList.contains('field-invalid')&&control.validity.valid)clearFieldError(control);}));

  function displayIntentNumber(item){
    const number=item.intent_number||item.plan?.intent_number;
    return typeof number==='string'&&number.trim()?number.trim():String(item.id||'').slice(0,12).toUpperCase();
  }

  const localRecords=window.MuyanBookingStorage||{read:()=>null,write:()=>false,remove:()=>false,available:false};
  let ownedDraftStamp=null, draftChoiceHintShown=false;
  function draftNeedsChoice(record){
    return Boolean(record&&record.savedAt!==ownedDraftStamp);
  }
  const draftFields=['nickname','character','contactType','contact','portraitDate','portraitTime','portraitRange-start','portraitRange-end','portraitPeople','venueType','location','pickupLocation','dropoffLocation','snowDate','effectsBrief','effectsIP','effectsCharacter','eventStyle','partnerNickname','partnerCharacter'];
  const noteKinds=['portrait','snow','event','effects'];
  function hideSavedReminder(){
    clearTimeout(savedToastTimer);savedToastTimer=0;savedToastPointer=false;$('savedBooking').hidden=true;$('openSavedRecords').setAttribute('aria-expanded','false');
  }
  function scheduleSavedReminderHide(){
    clearTimeout(savedToastTimer);
    if($('savedBooking').hidden||savedToastPointer||$('savedBooking').contains(document.activeElement))return;
    savedToastTimer=setTimeout(hideSavedReminder,6000);
  }
  function showSavedReminder(focus=false){
    if($('contactDialog').open)return;
    $('savedBooking').hidden=false;$('openSavedRecords').setAttribute('aria-expanded','true');scheduleSavedReminderHide();
    if(focus){const action=$('savedBooking').querySelector('.saved-actions button:not([hidden]):not(:disabled)');(action||$('closeSavedReminder')).focus({preventScroll:true});}
  }
  function refreshSavedState(message=''){
    clearTimeout(savedExpiryTimer);
    const draft=localRecords.read('draft'),last=localRecords.read('receipt'),hasRecords=Boolean(draft||last);
    const needsChoice=draftNeedsChoice(draft);
    const draftRetries=Math.max(0,Math.min(MAX_SUBMIT_RETRIES,Number.isInteger(draft?.value?.retry?.retries)?draft.value.retry.retries:0));
    const draftUncertain=Boolean(draft&&draft.value.retry?.uncertain&&draft.value.retry.requestId&&draft.value.retry.signature);
    const draftRetryExhausted=Boolean(needsChoice&&draftUncertain&&draftRetries>=MAX_SUBMIT_RETRIES);
    const resubmitDraft=Boolean(needsChoice&&draftUncertain&&draftRetries<MAX_SUBMIT_RETRIES);
    $('restoreAndResubmit').hidden=!resubmitDraft;$('restoreAndResubmit').disabled=sending||restoringDraft;
    $('replaceDraft').hidden=!needsChoice;$('replaceDraft').disabled=sending||restoringDraft;
    $('restoreDraft').hidden=!draft;$('viewLastPlan').hidden=!last;$('clearSaved').hidden=!hasRecords;$('openSavedRecords').hidden=!hasRecords;
    $('restoreDraft').disabled=sending||restoringDraft;$('viewLastPlan').disabled=sending;$('clearSaved').disabled=sending||restoringDraft;$('openSavedRecords').disabled=sending||restoringDraft;
    const copy=message||(!localRecords.available?'当前浏览器无法保存记录，离开前请先截图保存小计划。':needsChoice?(draft.value.retry?.uncertain?(draftRetryExhausted?'上次提交已重试 '+MAX_SUBMIT_RETRIES+' 次仍未核对成功。请先联系慕言核对，避免重复登记。':'上次提交尚待核对。可按原内容重新提交核对结果，或恢复草稿查看后再提交。'):'上次草稿还在。可以继续填写，或用这次的内容替换它。'):draft&&last?'未完成的草稿和上次小计划还在本机。':draft?'有一份未完成的草稿，可以继续填写。':last?'上次小计划仍在本机，可重新查看。':'本机暂时没有草稿或小计划。');
    if($('savedState').textContent!==copy)$('savedState').textContent=copy;
    if(booted&&!savedWelcomeChecked){savedWelcomeChecked=true;if(hasRecords)showSavedReminder();}
    if(message&&/无法保存|未能保存|保存不可用/.test(message)&&!savedStorageWarningShown){savedStorageWarningShown=true;showSavedReminder();}
    const expires=[draft?.expiresAt,last?.expiresAt].filter(Boolean);
    if(expires.length)savedExpiryTimer=setTimeout(()=>refreshSavedState(),Math.max(25,Math.min(...expires)-Date.now()+25));
  }
  function captureDraft(){
    stashServiceDay();
    const values={};draftFields.forEach(id=>values[id]=$(id).value);
    const notesByService={...drafts};notesByService[service()]=$('notes').value;
    return {service:service(),values,contactAccounts:{...contactAccounts,[activeContactType]:$('contact').value},parties:{...parties},notesByService,registrationFlows:{...registrationFlows},templateDay,participants:{portrait:peopleEditors.portrait.value(),snow:peopleEditors.snow.value()},locationPlan:locationEditor.value(),servicePlans:{portrait:dayList('portrait'),snow:dayList('snow')},activeServiceDays:{...activeServiceDay},
      addonIds:Array.from($('portraitAddons').querySelectorAll('input:checked'),input=>input.value),
      eventVisits:Array.from(visits.values()),event:{optionId:selectedOption?.id||'',sessionId:requestedScheduleId||schedule?.id||'',slotId:selectedSlot?.id||'',packageId:$('package').value},
      retry:{requestId,signature,uncertain:pendingSubmission,retries:retryCount}};
  }
  function meaningfulDraft(data){
    return data.eventVisits?.length||['nickname','contact','character','portraitDate','snowDate','effectsBrief','effectsIP','effectsCharacter','partnerNickname','partnerCharacter','location','pickupLocation','dropoffLocation'].some(id=>String(data.values[id]||'').trim())||Object.values(data.notesByService).some(value=>String(value).trim())||data.addonIds.length||data.event.slotId||Object.values(data.parties).some(party=>party!=='single')||Object.values(data.servicePlans||{}).some(items=>items.length>1||items.some(day=>day.character||day.preferred_date||day.time_start||day.time_end||day.pickup_location||day.dropoff_location));
  }
  function saveDraftNow(force=false){
    clearTimeout(draftSaveTimer);if(!booted||restoringDraft||completed||(!draftDirty&&!force))return false;
    const data=captureDraft();if(!meaningfulDraft(data))return false;
    if(draftNeedsChoice(localRecords.read('draft'))){
      if(!draftChoiceHintShown){
        draftChoiceHintShown=true;refreshSavedState();showSavedReminder();
      }
      return false;
    }
    const ok=localRecords.write('draft',data);
    if(ok)ownedDraftStamp=localRecords.read('draft')?.savedAt??null;
    draftDirty=!ok;refreshSavedState(ok?'草稿已保存在本机，24小时内可恢复。':'当前浏览器未能保存草稿，请保留页面或先截图。');
    return ok;
  }
  function queueDraftSave(){
    if(!booted||restoringDraft||sending)return;draftDirty=true;clearTimeout(draftSaveTimer);draftSaveTimer=setTimeout(saveDraftNow,220);
  }
  function saveReceipt(){
    clearTimeout(draftSaveTimer);draftDirty=false;pendingSubmission=false;retryCount=0;
    if(!draftNeedsChoice(localRecords.read('draft')))localRecords.remove('draft');
    ownedDraftStamp=null;draftChoiceHintShown=false;
    const value={id:String(receipt.id),service:receipt.service,registrationFlow:receipt.registrationFlow,nickname:receipt.nickname,character:receipt.character,preview:Boolean(receipt.preview),slotHeld:Boolean(receipt.slotHeld),verificationIssued:Boolean(window.MuyanPlanImage.codeOf(receipt)),intent_number:receipt.intent_number||'',plan:receipt.plan};
    const ok=localRecords.write('receipt',value);refreshSavedState(ok?'小计划已保存在本机，24小时内可重新查看。':'小计划已收到，但本机保存不可用，请先截图保存。');
  }
  function applySavedAddons(){
    if(!pendingAddonIds||!catalog)return;
    const wanted=new Set(pendingAddonIds);$('portraitAddons').querySelectorAll('input').forEach(input=>input.checked=wanted.has(input.value));pendingAddonIds=null;
  }
  function putSavedField(id,value){
    if(typeof value!=='string')return;const input=$(id);
    if(id==='portraitTime'){timeEditor.setValue(value);input.value=timeEditor.value();return;}
    if(input.tagName==='SELECT'){if(Array.from(input.options).some(option=>option.value===value))input.value=value;}
    else input.value=value.slice(0,input.maxLength>0?input.maxLength:150);
  }
  function restoreServicePlans(data,currentKind){
    if(!data.servicePlans||typeof data.servicePlans!=='object'){
      stashServiceDay();if(currentKind==='portrait'&&data.values?.portraitTime&&!timeEditor.value()){const day=serviceDays.portrait.get(activeServiceDay.portrait);if(day)day.preferred_time=String(data.values.portraitTime).slice(0,100);}return;
    }
    for(const kind of ['portrait','snow']){
      serviceDays[kind].clear();activeServiceDay[kind]='';
      const rawPlan=Array.isArray(data.servicePlans[kind])?data.servicePlans[kind]:[];
      const activeRaw=rawPlan.find(raw=>raw&&raw.key===data.activeServiceDays?.[kind])||rawPlan[0];
      const source=activeRaw?[activeRaw]:[];
      for(const raw of source){
        if(!raw||typeof raw!=='object')continue;const day=emptyServiceDay(kind);
        for(const [key,max] of [['preferred_date',10],['preferred_time',100],['time_start',5],['time_end',5],['character',100],['venue_type',20],['location',150],['pickup_location',150],['dropoff_location',150],['notes',1000]])day[key]=typeof raw[key]==='string'?raw[key].slice(0,max):day[key];
        day.party_type=(kind==='portrait'?['single','double','multiple']:['single','double']).includes(raw.party_type)?raw.party_type:'single';day.people=day.party_type==='double'?2:day.party_type==='multiple'?Math.max(3,Math.min(20,Math.trunc(Number(raw.people)||3))):1;
        day.dropoff_same=raw.dropoff_same===true;
        day.addons=Array.isArray(raw.addons)?raw.addons.filter(id=>typeof id==='string').slice(0,20):[];day.location_plan=Array.isArray(raw.location_plan)?raw.location_plan.slice(0,10).map(value=>String(value||'').slice(0,150)):[];day.participants=Array.isArray(raw.participants)?raw.participants.slice(0,20).map(person=>({cn:String(person?.cn||'').slice(0,40),character:String(person?.character||'').slice(0,100)})):[];
        serviceDays[kind].set(day.key,day);if(raw.key===data.activeServiceDays?.[kind])activeServiceDay[kind]=day.key;
      }
      if(!activeServiceDay[kind])activeServiceDay[kind]=dayList(kind)[0]?.key||'';
    }
    if(serviceDays[currentKind])activateServiceDay(currentKind,activeServiceDay[currentKind]);
  }
  async function reconcileRestoredEvent(){
    const remembered=pendingEventRestore;if(!remembered||!ready)return;
    pendingEventRestore=null;
    if(remembered.visits){restoreVisitRecords(remembered.visits,remembered.optionId);await recheckVisits();}
    const option=eventOptions.find(item=>item.id===remembered.optionId);
    if(!option){selectedSlot=null;renderTable();updateSummary();submitState();return '原活动暂不可选，请重新选择漫展和时段。';}
    await chooseEventOption(option,false);
    if(!option.sessions?.length&&selectedTemplate()){
      templateDay=selectedTemplate().days[remembered.templateDay]?remembered.templateDay:0;
      if(Array.from($('package').options).some(item=>item.value===remembered.packageId))$('package').value=remembered.packageId;
      renderPackagePrice();renderTemplate();return '原场次尚未开放，已恢复所选日期；开放后才能选择时段。';
    }
    const session=option.sessions?.find(item=>item.id===remembered.sessionId);
    if(!session){selectedSlot=null;renderTable();updateSummary();submitState();return '原场次尚未开放或已变更，请重新选择时段。';}
    if(schedule?.id!==session.id)await loadSchedule(session.id,false);
    const stored=schedule&&visits.get(visitKey(option.id,schedule.date));
    selectedSlot=schedule&&stored?.event_id===schedule.id?retainedSlot(schedule,stored):schedule?.slots.find(slot=>slot.id===remembered.slotId&&slot.can_book)||null;
    if(Array.from($('package').options).some(item=>item.value===remembered.packageId))$('package').value=remembered.packageId;
    renderPackagePrice();renderTable();updateSummary();submitState();
    return selectedSlot||visitList().some(isUnconfirmedSlot)?'':'原时段已不可选，请重新选择；已填写的其他信息已恢复。';
  }
  async function restoreSavedDraft(){
    if(sending||restoringDraft)return;const record=localRecords.read('draft');if(!record){refreshSavedState('草稿已过期或不存在，请重新填写。');return;}
    const data=record.value;if(!data.values||!data.parties||!data.notesByService){localRecords.remove('draft');refreshSavedState('这份草稿暂时无法恢复，请重新填写。');return;}
    clearTimeout(draftSaveTimer);restoringDraft=true;ownedDraftStamp=record.savedAt;draftChoiceHintShown=false;refreshSavedState();
    try{
      ['portrait','snow','event'].forEach(kind=>{const allowed=kind==='portrait'?['single','double','multiple']:['single','double'];parties[kind]=allowed.includes(data.parties[kind])?data.parties[kind]:'single';});
      for(const name of Object.keys(registrationFlows)){
        const saved=data.registrationFlows?.[name]??(name==='event'?data.eventFlow:null);
        registrationFlows[name]=saved==='friend'?'friend':'new';
      }
      const kind=['portrait','snow','effects','event'].includes(data.service)?data.service:'portrait';selectService(kind);
      draftFields.forEach(id=>putSavedField(id,data.values[id]));
      activeContactType=$('contactType').value;
      for(const type of ['qq','wechat']){
        const account=data.contactAccounts?.[type];
        contactAccounts[type]=type===activeContactType?$('contact').value:typeof account==='string'?account.slice(0,100):'';
      }
      ['portrait','snow'].forEach(name=>peopleEditors[name].setValue(data.participants?.[name]||[]));locationEditor.setValue(data.locationPlan||[]);
      noteKinds.forEach(name=>drafts[name]=typeof data.notesByService[name]==='string'?data.notesByService[name].slice(0,name==='event'?700:1000):'');
      $('notes').value=drafts[kind];$('consent').checked=false;
      pendingAddonIds=Array.isArray(data.addonIds)?data.addonIds.filter(id=>typeof id==='string').slice(0,20):[];applySavedAddons();
      templateDay=Number.isInteger(data.templateDay)&&data.templateDay>=0&&data.templateDay<=2?data.templateDay:0;
      contactType();restoreServicePlans(data,kind);renderForm();step(1);
      const retry=data.retry||{};requestId=typeof retry.requestId==='string'&&/^[\w-]{1,100}$/.test(retry.requestId)?retry.requestId:'';signature=typeof retry.signature==='string'&&retry.signature.length<20000?retry.signature:'';pendingSubmission=Boolean(retry.uncertain&&requestId&&signature);retryCount=pendingSubmission&&Number.isInteger(retry.retries)?Math.max(0,Math.min(MAX_SUBMIT_RETRIES,retry.retries)):0;
      let note='草稿已恢复，请核对信息，并重新勾选拍摄注意事项。';
      if(kind==='event'){
        const value=data.event||{};pendingEventRestore={optionId:String(value.optionId||''),sessionId:String(value.sessionId||''),slotId:String(value.slotId||''),packageId:String(value.packageId||''),templateDay,visits:data.eventVisits};
        if(ready&&!initializing){await loadEventOptions();const warning=await reconcileRestoredEvent();if(warning)note=warning;}
        else note+=' 时段联网后会重新核对。';
      }
      if(pendingSubmission)note+=' 上次提交结果待确认，请先核实，避免重复登记。';
      draftDirty=false;refreshSavedState(note);say(note);
    }finally{restoringDraft=false;refreshSavedState($('savedState').textContent);}
  }
  function validSavedReceipt(value){
    return value&&typeof value.id==='string'&&value.id.length<=150&&['portrait','snow','effects','event'].includes(value.service)&&typeof value.nickname==='string'&&value.nickname.length<=40&&value.plan&&Array.isArray(value.plan.fields)&&value.plan.fields.length>0&&value.plan.fields.length<=512&&value.plan.fields.every(field=>field&&typeof field.label==='string'&&field.label.length<=80&&typeof field.value==='string'&&field.value.length<=6000)&&typeof value.plan.foot==='string'&&value.plan.foot.length<=300;
  }
  $('replaceDraft').addEventListener('click',()=>{
    if(sending||restoringDraft)return;
    const old=localRecords.read('draft');
    if(!draftNeedsChoice(old)){refreshSavedState();return;}
    ownedDraftStamp=old.savedAt;draftChoiceHintShown=false;
    if(meaningfulDraft(captureDraft()))saveDraftNow(true);
    else{localRecords.remove('draft');ownedDraftStamp=null;refreshSavedState('已开始重新填写。');}
    hideSavedReminder();
  });
  $('restoreDraft').addEventListener('click',()=>restoreSavedDraft().then(()=>{showSavedReminder();scheduleSavedReminderHide();}).catch(()=>{restoringDraft=false;refreshSavedState('填写信息已恢复，时间表暂时无法核对，请重新连接。');showSavedReminder();}));
  $('restoreAndResubmit').addEventListener('click',async()=>{
    if(sending||restoringDraft)return;
    const record=localRecords.read('draft'),retry=record?.value?.retry;
    if(!record||!retry?.uncertain||!retry.requestId||!retry.signature||(Number.isInteger(retry.retries)?retry.retries:0)>=MAX_SUBMIT_RETRIES){refreshSavedState();return;}
    try{await restoreSavedDraft();}catch{restoringDraft=false;refreshSavedState('填写信息已恢复，时间表暂时无法核对，请重新连接。');showSavedReminder();return;}
    if(!pendingSubmission||!requestId||!signature)return;
    await performExactRetry();
  });
  $('viewLastPlan').addEventListener('click',()=>{
    if(sending)return;const record=localRecords.read('receipt');
    if(!record){refreshSavedState('上次小计划已过期或不存在。');return;}
    if(!validSavedReceipt(record.value)){localRecords.remove('receipt');refreshSavedState('保存的小计划暂时无法读取，请联系慕言核实。');return;}
    openContacts(record.value,{saved:true});
  });
  $('clearSaved').addEventListener('click',()=>{
    if(sending||restoringDraft)return;clearTimeout(draftSaveTimer);draftDirty=false;ownedDraftStamp=null;draftChoiceHintShown=false;localRecords.remove('draft');localRecords.remove('receipt');
    refreshSavedState('本机保存记录已清除，当前页面的填写内容仍保留。');showSavedReminder();
  });
  $('openSavedRecords').addEventListener('click',()=>{refreshSavedState();showSavedReminder(true);});
  $('closeSavedReminder').addEventListener('click',()=>{hideSavedReminder();if(!$('openSavedRecords').hidden)$('openSavedRecords').focus({preventScroll:true});});
  $('savedBooking').addEventListener('pointerenter',()=>{savedToastPointer=true;clearTimeout(savedToastTimer);});
  $('savedBooking').addEventListener('pointerleave',()=>{savedToastPointer=false;scheduleSavedReminderHide();});
  $('savedBooking').addEventListener('focusin',()=>clearTimeout(savedToastTimer));
  $('savedBooking').addEventListener('focusout',()=>queueMicrotask(scheduleSavedReminderHide));
  window.addEventListener('pageshow',event=>{savedNavigationUntil=0;if(event.persisted){refreshSavedState();if(localRecords.read('draft')||localRecords.read('receipt'))showSavedReminder();}});
  window.addEventListener('pagehide',()=>saveDraftNow());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)saveDraftNow();else refreshSavedState();});

  function referencePrice(kind=service(),snapshot=null){
    const party=snapshot?.party_type||parties[kind];
    if(kind==='snow'){
      const value=Number(party==='double'?catalog?.snow.double_per_person:catalog?.snow.single_per_person);
      if(!Number.isFinite(value)||value<=0)return '待沟通确认';
      return party==='double'?(value*2)+' 元／两人（'+value+' 元／人）':value+' 元';
    }
    if(kind!=='portrait')return '';
    // Match the public main-site base prices. No deposits or balances are shown here.
    const base={single:329,double:429}[party];if(!base)return '按人数与需求沟通报价';
    let total=base,starting=false,discuss=false;
    (snapshot?snapshot.addons:Array.from($('portraitAddons').querySelectorAll('input:checked'),input=>input.value)).forEach(id=>{
      const item=catalog?.portrait_addons.find(item=>item.id===id);if(!item)return;
      if(['fixed_addition','starting_at'].includes(item.pricing)&&Number.isFinite(item.amount)){total+=item.amount;if(item.pricing==='starting_at')starting=true;}else discuss=true;
    });
    return Number(total.toFixed(2))+' 元'+(starting?'起':'')+(discuss?'＋待议费用':'');
  }

  window.addEventListener('offline',()=>showConnectionProblem(!sending));
  window.addEventListener('online',start);
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[data-booking-return], a[href="booking-manage.html"], a.brand[href="./#top"]');
    if(!link||!plainClick(event)||sending||restoringDraft||completed||
       (link.target&&link.target!=='_self'))return;
    if(saveDraftNow(true))savedNavigationUntil=Date.now()+1500;
  });
  window.addEventListener('beforeunload',event=>{
    if(completed||(!sending&&Date.now()<savedNavigationUntil))return;
    if(sending||meaningfulDraft(captureDraft())){event.preventDefault();event.returnValue='';}
  });
  contactType();
  const initial=params.get('type');selectService(['portrait','event','snow','effects'].includes(initial)?initial:'portrait');booted=true;refreshSavedState();start();
})();
