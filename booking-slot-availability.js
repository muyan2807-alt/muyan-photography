(() => {
  'use strict';
  const holdCopy='提交成功后，所选时段会为你保留，预约仍需慕言确认。';
  const schedulePath=eventId=>'/api/public/event-schedules/'+encodeURIComponent(eventId);
  const slotKey=({event_id,event_slot_id})=>JSON.stringify([event_id,event_slot_id]);
  const issueCopy=issue=>issue.slot_status==='occupied'?'这个时段刚刚被占用，请重新选择时段。':'这个时段已不可选，请重新选择时段。';
  function conflicts(error){
    if(error.conflicts)return error.conflicts;
    return error.status===409&&error.code==='event_slot_unavailable'&&error.event_id&&error.event_slot_id?[error]:[];
  }
  async function check(api,choices){
    const distinct=[...new Map(choices.map(choice=>[slotKey(choice),choice])).values()];
    const results=await Promise.allSettled(distinct.map(async choice=>{
      try{
        const {slot}=await api(schedulePath(choice.event_id)+'/slots/'+encodeURIComponent(choice.event_slot_id)+'/availability');
        if(slot?.id!==choice.event_slot_id||typeof slot.can_book!=='boolean')throw Error('时段核对暂未返回有效结果。');
        return slot.can_book?null:{...choice,slot_status:slot.status};
      }catch(error){
        if(error.status===404)return {...choice,slot_status:'unavailable'};
        throw error;
      }
    }));
    const blocked=results.flatMap(result=>result.status==='fulfilled'&&result.value?[result.value]:[]);
    if(blocked.length)throw Object.assign(Error(issueCopy(blocked[0])),{conflicts:blocked});
    const failed=results.find(result=>result.status==='rejected');
    if(failed)throw failed.reason;
  }
  window.MuyanSlotAvailability=Object.freeze({check,conflicts,issueCopy,slotKey,holdCopy});
})();
