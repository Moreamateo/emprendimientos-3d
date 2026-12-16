/* Mercado Pago: pure helpers (classification, pending list, records). No DOM, no network. */
(function(root){
  const r2=n=>Math.round((Number(n)+Number.EPSILON)*100)/100;
  const ACTIONS={
    sale:'Venta nueva',
    link:'Ya la cargué como venta',
    operating:'Ingreso por actividad',
    contribution:'Plata mía (aporte de capital)',
    loan:'Préstamo recibido',
    ignore:'No registrar'
  };
  const OUT_ACTIONS={
    operating:'Gasto del taller',
    inventory:'Compra de stock (filamento, insumos)',
    withdrawal:'Retiro personal',
    repayment:'Devolución de préstamo',
    linkExpense:'Ya lo cargué como gasto',
    ignore:'No registrar'
  };
  const out=m=>m.direction==='out';
  const actionsFor=m=>out(m)?OUT_ACTIONS:ACTIONS;
  const OPERATION={regular_payment:'Pago',pos_payment:'Pago con QR / Point',money_transfer:'Transferencia',account_fund:'Ingreso desde banco o billetera',partition_transfer:'Movimiento entre tus reservas',recurring_payment:'Suscripción',payment_addition:'Pago'};
  // Argentina local date of the movement.
  function localDay(m){
    const t=Date.parse(m.date_approved || m.date_created);
    if(!Number.isFinite(t))return '';
    return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
  }
  const net=m=>r2((Number(m.amount)||0)-(Number(m.refunded)||0));
  const fee=m=>net(m)>0?r2(Number(m.fee)||0):0;
  function used(data){
    const ids=new Set((data.mpIgnored || []).map(String));
    for(const g of ['sales','incomes','expenses'])for(const row of data[g] || [])if(row.mpId)ids.add(String(row.mpId));
    return ids;
  }
  function pending(rows,data){
    const done=used(data);
    return rows.filter(m=>!done.has(String(m.mp_id))).sort((a,b)=>String(b.date_created).localeCompare(String(a.date_created)));
  }
  const dayDiff=(a,b)=>Math.abs(Date.parse(a)-Date.parse(b))/864e5;
  // Sales already typed by hand: same total, ±3 days, not linked to another movement.
  function matches(m,data){
    const day=localDay(m),amount=net(m);
    if(out(m))return (data.expenses || []).map((s,index)=>({s,index})).filter(({s})=>!s.mpId && r2(s.amount)===amount && s.date && day && dayDiff(s.date,day)<=3 && s.financeKind!=='production_loss');
    return (data.sales || []).map((s,index)=>({s,index})).filter(({s})=>!s.mpId && r2(s.total)===amount && s.date && day && dayDiff(s.date,day)<=3 && s.settlement!=='debt');
  }
  function suggest(m,data){
    if(net(m)<=0)return {action:'ignore',why:'Se devolvió completo.'};
    const found=matches(m,data);
    if(found.length && out(m))return {action:'linkExpense',sale:found[0].index,why:`Parece el gasto "${found[0].s.description || found[0].s.name || 'sin concepto'}" del ${found[0].s.date}.`};
    if(found.length)return {action:'link',sale:found[0].index,why:`Parece la venta "${found[0].s.name || 'sin nombre'}" del ${found[0].s.date}.`};
    if(m.operation_type==='partition_transfer')return {action:'ignore',why:'Es plata que moviste entre tus reservas de Mercado Pago: no es un ingreso ni un gasto.'};
    if(out(m) && m.operation_type==='money_transfer')return {action:'withdrawal',why:'Es una transferencia que hiciste. Si fue para vos, es retiro personal; si pagaste algo del taller, elegí gasto o compra de stock.'};
    if(out(m))return {action:'operating',why:'Es un pago que hiciste. Elegí si fue un gasto del taller, compra de stock o algo personal.'};
    if(m.operation_type==='account_fund')return {action:'ignore',why:'Entró desde un banco o billetera (por ejemplo tu Ualá) y Mercado Pago no dice quién la mandó. Si es plata tuya, no la registres. Si es un cliente, elegí Venta nueva.'};
    if(m.operation_type==='money_transfer')return {action:'sale',why:'Es una transferencia: revisá si es una venta o plata tuya.'};
    return {action:'sale',why:'Es un cobro a tu cuenta.'};
  }
  function feeExpense(m,date){
    return {id:crypto.randomUUID(),mpId:m.mp_id+':fee',description:'Comisión Mercado Pago',name:'Comisión Mercado Pago',date,amount:fee(m),category:'Servicios',payee:'Mercado Pago',notes:'Cobro #'+m.mp_id,includedInSaleCost:false,financeKind:'operating',settlement:'bank',updatedAt:new Date().toISOString()};
  }
  // Mutates the cloud document `next`. Throws if the movement was already used.
  function apply(next,m,action,saleIndex){
    if(!actionsFor(m)[action])throw Error('Elegí qué hacer con el movimiento.');
    if(used(next).has(String(m.mp_id)))throw Error('Ese movimiento ya fue registrado.');
    const date=localDay(m),amount=net(m),name=(m.description || '').trim() || 'Cobro Mercado Pago';
    for(const k of ['sales','incomes','expenses'])next[k] ||= [];
    if(action==='ignore'){(next.mpIgnored ||= []).push(String(m.mp_id));return;}
    if(action==='linkExpense'){
      const row=next.expenses[saleIndex];
      if(!row || row.mpId)throw Error('Ese gasto cambió o ya está vinculado. Recargá y reintentá.');
      row.mpId=String(m.mp_id);row.settlement='bank';return;
    }
    if(out(m)){
      const description=(m.description || '').trim() || 'Pago Mercado Pago';
      next.expenses.push({id:crypto.randomUUID(),mpId:String(m.mp_id),description,name:description,date,amount,category:action==='inventory'?'Insumos':'Otros',payee:'',notes:'Mercado Pago #'+m.mp_id,includedInSaleCost:false,financeKind:action,settlement:'bank',updatedAt:new Date().toISOString()});
      return;
    }
    if(action==='link'){
      const sale=next.sales[saleIndex];
      if(!sale || sale.mpId)throw Error('Esa venta cambió o ya está vinculada. Recargá y reintentá.');
      sale.mpId=String(m.mp_id);sale.settlement='bank';
    }else if(action==='sale'){
      const item={productId:null,name,qty:1,unitPrice:amount,unitCost:null,photoPath:null,subtotal:amount,snapshot:true};
      next.sales.push({id:crypto.randomUUID(),mpId:String(m.mp_id),settlement:'bank',date,client:m.payer || '',name,items:[item],qty:1,total:amount,cost:null});
    }else{
      next.incomes.push({id:crypto.randomUUID(),mpId:String(m.mp_id),financeKind:action,settlement:'bank',date,name,amount,notes:'Mercado Pago #'+m.mp_id+(m.payer?' · '+m.payer:''),updatedAt:new Date().toISOString()});
    }
    if(fee(m)>0)next.expenses.push(feeExpense(m,date));
  }
  // Every pending movement whose suggestion is to skip it.
  const ignorable=(rows,data)=>pending(rows,data).filter(m=>suggest(m,data).action==='ignore');
  // Balance = saldo real cargado una vez + todo lo que entró y salió después.
  function balance(rows,anchor){
    if(!anchor || !Number.isFinite(Number(anchor.amount)) || !Date.parse(anchor.at))return null;
    const from=Date.parse(anchor.at);let cents=Math.round(Number(anchor.amount)*100),count=0;
    for(const m of rows){
      if(!(Date.parse(m.date_approved || m.date_created)>from))continue;
      const n=Math.round(net(m)*100);
      cents+=out(m)?-n:n-Math.round(fee(m)*100);count++;
    }
    return {amount:cents/100,count,since:anchor.at};
  }
  // Registro automático: aplica la sugerencia a lo pendiente desde la fecha elegida.
  function autoApply(next,rows,since){
    if(!since)return 0;
    let n=0;
    for(const m of pending(rows,next)){
      if(localDay(m)<since)continue;
      const s=suggest(m,next);
      apply(next,m,s.action,s.sale);n++;
    }
    return n;
  }
  root.MaRoMaMP={balance,autoApply,ACTIONS,OUT_ACTIONS,actionsFor,out,OPERATION,localDay,net,fee,pending,matches,suggest,apply,ignorable};
  if(typeof module!=='undefined')module.exports=root.MaRoMaMP;
})(typeof globalThis!=='undefined'?globalThis:this);
