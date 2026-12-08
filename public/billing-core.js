(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GuBilling=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const types=['payment_confirmed','payment_failed','payment_refunded','cancel_requested','canceled'];
  function create({id,tenantId,kind,amountCents,planId}){
    if(!id||!tenantId||!['consumer','platform'].includes(kind)||!Number.isSafeInteger(amountCents)||amountCents<=0)throw new Error('INVALID_SUBSCRIPTION');
    return {id,tenantId,kind,amountCents,planId,currency:'BRL',status:'pending',cancelAtPeriodEnd:false,invoices:[],eventIds:[],history:[]};
  }
  function apply(current,event){
    if(!event.id||event.subscriptionId!==current.id||event.tenantId!==current.tenantId||event.kind!==current.kind)throw new Error('EVENT_SCOPE_MISMATCH');
    if(!types.includes(event.type))throw new Error('UNKNOWN_EVENT');
    if(current.eventIds.includes(event.id))return {state:current,duplicate:true};
    const state=JSON.parse(JSON.stringify(current));
    if(event.type.startsWith('payment_')){
      if(!event.paymentId||event.amountCents!==state.amountCents||event.currency!=='BRL')throw new Error('PAYMENT_MISMATCH');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(event.periodEnd)||!Number.isFinite(Date.parse(event.periodEnd+'T12:00:00Z'))||new Date(event.periodEnd+'T12:00:00Z').toISOString().slice(0,10)!==event.periodEnd)throw new Error('INVALID_PERIOD');
      let invoice=state.invoices.find(x=>x.id===event.paymentId);
      if(invoice && invoice.periodEnd!==event.periodEnd)throw new Error('INVOICE_PERIOD_MISMATCH');
      if(!invoice){invoice={id:event.paymentId,periodEnd:event.periodEnd,amountCents:event.amountCents,status:'pending'};state.invoices.push(invoice)}
      if(event.type==='payment_refunded')invoice.status='refunded';
      else if(event.type==='payment_confirmed'&&invoice.status!=='refunded')invoice.status='paid';
      else if(event.type==='payment_failed'&&!['paid','refunded'].includes(invoice.status))invoice.status='failed';
      const latest=[...state.invoices].sort((a,b)=>b.periodEnd.localeCompare(a.periodEnd))[0];
      if(state.status!=='canceled')state.status=latest.status==='paid'?'active':latest.status==='refunded'?'refunded':'past_due';
    }else if(event.type==='cancel_requested')state.cancelAtPeriodEnd=true;
    else state.status='canceled';
    state.eventIds.push(event.id);
    state.history.push({id:event.id,type:event.type,at:event.at||null,paymentId:event.paymentId||null});
    return {state,duplicate:false};
  }
  function paidThrough(state){return state?.invoices.filter(x=>x.status==='paid').map(x=>x.periodEnd).sort().at(-1)||null}
  function canUse(state,date){return !!state&&state.status!=='canceled'&&!!paidThrough(state)&&paidThrough(state)>=date}
  return {create,apply,paidThrough,canUse};
});
