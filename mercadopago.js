/* Mercado Pago review panel inside Gastos e ingresos. Reads mp_movements; writes only through commerceChange. */
let mpRows=null,mpBusy=false,mpMessage='',mpUser=null;
async function mpLoad(){
  const {data,error}=await sb.from('mp_movements').select('*').order('date_created',{ascending:false}).limit(1000);
  if(error){mpMessage=/mp_movements/.test(error.message || '')?'Falta activar la conexión en Supabase (mercadopago.sql).':'No se pudieron leer los movimientos: '+error.message;mpRows=[];return;}
  mpRows=data || [];
}
async function renderMercadoPago(){
  const box=document.getElementById('mp-section');if(!box)return;
  if(mpUser!==currentUser?.id){mpUser=currentUser?.id;mpRows=null;mpMessage='';}
  if(mpRows===null){box.innerHTML='<div class="card"><h3>Mercado Pago</h3><p class="s">Cargando movimientos…</p></div>';await mpLoad();if(!document.getElementById('mp-section'))return;}
  const list=MaRoMaMP.pending(mpRows,D);
  document.getElementById('mp-section').innerHTML=`<div class="card mp-card"><h3>Mercado Pago</h3>
    <p class="s">Lo que entra (+) y sale (−) de tu cuenta de Mercado Pago. Revisá cada uno: nada se suma a Ventas, Gastos ni Estadísticas hasta que lo confirmes. La comisión de un cobro se registra sola como gasto.</p>
    <button class="p" id="mp-sync" ${mpBusy?'disabled':''}>${mpBusy?'Buscando…':'Traer movimientos nuevos'}</button>
    ${MaRoMaMP.ignorable(mpRows,D).length?`<button class="s2" id="mp-skip">Descartar los ${MaRoMaMP.ignorable(mpRows,D).length} movimientos de plata propia</button>`:''}
    <form id="mp-auto-form" class="g" style="margin-top:12px"><label>Registrar solo lo nuevo desde<input name="since" type="date" value="${esc(D.mpAuto?.since || '')}"></label><button class="s2">${D.mpAuto?.since?'Cambiar fecha':'Activar registro automático'}</button>${D.mpAuto?.since?'<button class="s2" type="button" id="mp-auto-off">Desactivar</button>':''}</form>
    <p class="s">${D.mpAuto?.since?`Automático activado: cada 5 minutos, con la web abierta, lo que entra o sale desde el ${esc(D.mpAuto.since)} se registra solo con la sugerencia (venta, gasto, retiro…). La plata propia y las reservas no se registran.`:'Con el registro automático, lo nuevo se carga solo en Ventas, Gastos o Ingresos, sin tener que confirmarlo.'}</p>
    <p id="mp-status" aria-live="polite">${esc(mpMessage || (list.length?`${list.length} movimientos para revisar.`:'No hay movimientos pendientes de revisar.'))}</p>
    <div class="expense-grid">${list.map(m=>{
      const s=MaRoMaMP.suggest(m,D),found=MaRoMaMP.matches(m,D),net=MaRoMaMP.net(m),fee=MaRoMaMP.fee(m);
      const outgoing=MaRoMaMP.out(m),linkKey=outgoing?'linkExpense':'link';
      const options=Object.entries(MaRoMaMP.actionsFor(m)).filter(([k])=>k!==linkKey).map(([k,v])=>`<option value="${k}" ${s.action===k?'selected':''}>${esc(v)}</option>`).join('')
        +found.map(({s:row,index},i)=>`<option value="${linkKey}:${index}" ${s.action===linkKey && i===0?'selected':''}>Ya cargado: ${esc(row.name || row.description || 'Registro')} · ${esc(row.date)}</option>`).join('');
      return `<article class="card"><h3 style="color:${outgoing?'#f87171':'#4ade80'}">${outgoing?'− ':'+ '}${money2(net)}${Number(m.refunded)>0?` <small>(devuelto ${money2(Number(m.refunded))})</small>`:''}</h3>
        <p>${esc(MaRoMaMP.localDay(m))} · ${esc(MaRoMaMP.OPERATION[m.operation_type] || m.operation_type || 'Movimiento')}</p>
        <p>${outgoing?'Salida de tu cuenta':esc(m.payer || 'Pagador sin nombre')}${m.description?' · '+esc(m.description):''}</p>
        ${fee?`<p class="s">Comisión: ${money2(fee)} · Te queda: ${money2(Math.round((net-fee)*100)/100)}</p>`:''}
        <p class="s">${esc(s.why)}</p>
        <label>Qué es<select data-mp-action="${esc(m.mp_id)}">${options}</select></label>
        <div class="order-actions"><button class="p" data-mp-confirm="${esc(m.mp_id)}">Confirmar</button></div></article>`;
    }).join('')}</div></div>`;
  document.getElementById('mp-sync').onclick=mpSync;
  const skip=document.getElementById('mp-skip');if(skip)skip.onclick=mpSkipSuggested;
  document.getElementById('mp-auto-form').onsubmit=async e=>{
    e.preventDefault();const since=e.currentTarget.elements.since.value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(since))return toast('Elegí una fecha.');
    if(!confirm(`Desde el ${since}, todo lo pendiente y lo nuevo de Mercado Pago se registrará solo con la sugerencia. ¿Activar?`))return;
    await commerceChange(next=>{next.mpAuto={since};},'Registro automático activado',expenses);
    await mpAutoRegister();
  };
  const off=document.getElementById('mp-auto-off');if(off)off.onclick=()=>commerceChange(next=>{delete next.mpAuto;},'Registro automático desactivado',expenses);
  document.querySelectorAll('[data-mp-confirm]').forEach(b=>b.onclick=()=>mpConfirm(b.dataset.mpConfirm));
}
let mpBalanceInfo=null,mpTimer=null,mpLastSync=null;
// Trae movimientos (y avisa si el saldo cambió). quiet: sin mensajes en pantalla.
async function mpFetch(){
  const {data,error}=await sb.functions.invoke('mp-sync',{body:{}});
  if(error){let detail=error.message;try{detail=(await error.context.json()).error || detail;}catch(_){}throw Error(detail);}
  mpLastSync=new Date();await mpLoad();return data;
}
// Registra solo lo nuevo según la fecha de inicio elegida. Nunca pisa un formulario abierto.
async function mpAutoRegister(){
  const since=D.mpAuto?.since;
  if(!since || !mpRows || typeof liveBusy==='function' && (liveBusy() || pageDraftDirty))return;
  const probe=structuredClone({sales:D.sales,incomes:D.incomes,expenses:D.expenses,mpIgnored:D.mpIgnored || []});
  const count=MaRoMaMP.autoApply(probe,mpRows,since);
  if(!count)return;
  await commerceChange(next=>{MaRoMaMP.autoApply(next,mpRows,since);},`Mercado Pago: ${count} movimientos registrados solos`,render);
}
async function mpBackgroundTick(){
  if(!currentUser || !cloudLoaded || mpBusy)return;
  mpBusy=true;
  try{await mpFetch();}catch(_){/* reintenta en el próximo ciclo */}
  finally{mpBusy=false;}
  await mpAutoRegister();
  if(cur==='stats')renderMpBalance();
  else if(cur==='expenses' && !pageDraftDirty)renderMercadoPago();
}
function mpStartBackground(){mpStopBackground();setTimeout(mpBackgroundTick,3000);mpTimer=setInterval(mpBackgroundTick,5*60*1000);}
function mpStopBackground(){clearInterval(mpTimer);mpTimer=null;mpRows=null;mpUser=null;}
function renderMpBalance(){
  const box=document.getElementById('mp-balance');if(!box)return;
  const b=mpRows?MaRoMaMP.balance(mpRows,D.mpBalance):null;
  // El saldo de Mercado Pago es el único saldo principal de Estadísticas.
  const kpi=document.getElementById('mp-kpi');
  if(kpi){
    kpi.removeAttribute('data-counted');
    kpi.style.color=b && b.amount<0?'#f87171':'';
    kpi.innerHTML=b?`${money2(b.amount)}<small>Saldo en Mercado Pago · actualizado ${esc((mpLastSync || new Date()).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'}))}</small>`
      :mpRows?'Sin ajustar<small>Cargá tu saldo real abajo</small>':'…<small>Saldo en Mercado Pago</small>';
  }
  box.innerHTML=`<details class="card" ${b?'':'open'}><summary>Ajustar saldo de Mercado Pago</summary>
    ${b?`<p class="s">${b.count} movimientos sumados desde el último ajuste (${esc(new Date(b.since).toLocaleString('es-AR'))}).</p>`
      :mpRows?'<p>Todavía no cargaste tu saldo real. Escribilo abajo tal como aparece en la app de Mercado Pago (dinero disponible).</p>':'<p class="s">Cargando movimientos de Mercado Pago…</p>'}
    <p class="s">Mercado Pago no deja leer el saldo directo. La web parte del saldo que cargás y le suma lo que entra y le resta lo que sale. Los rendimientos diarios y los retiros a otro banco no siempre aparecen: si ves diferencia con la app, volvé a ajustarlo.${mpLastSync?' Última sincronización: '+esc(mpLastSync.toLocaleTimeString('es-AR'))+'.':''}</p>
    <form id="mp-balance-form" class="g"><label>Saldo real ahora (AR$)<input name="amount" type="number" step="0.01" required></label><button class="s2">Ajustar saldo</button></form></details>`;
  document.getElementById('mp-balance-form').onsubmit=async e=>{
    e.preventDefault();const amount=Number(e.currentTarget.elements.amount.value);
    if(!Number.isFinite(amount))return toast('Revisá el importe.');
    await commerceChange(next=>{next.mpBalance={amount:Math.round(amount*100)/100,at:new Date().toISOString()};},'Saldo de Mercado Pago ajustado',stats);
  };
  if(mpRows===null && !mpBusy)mpBackgroundTick();
}
async function mpSync(){
  if(mpBusy)return;mpBusy=true;mpMessage='';renderMercadoPago();
  try{
    const data=await mpFetch();mpMessage=data.saved?`Listo: se revisaron ${data.saved} movimientos de Mercado Pago.`:'No hay movimientos nuevos en Mercado Pago.';
  }catch(e){mpMessage='No se pudo conectar con Mercado Pago: '+(e.message || 'revisá la conexión.');}
  finally{mpBusy=false;renderMercadoPago();}
  await mpAutoRegister();
}
async function mpConfirm(id){
  const m=(mpRows || []).find(r=>String(r.mp_id)===String(id));
  const value=document.querySelector(`[data-mp-action="${CSS.escape(String(id))}"]`)?.value || '';
  if(!m || !value)return;
  const [action,sale]=value.split(':');
  mpMessage='';
  await commerceChange(next=>MaRoMaMP.apply(next,m,action,Number(sale)),'Movimiento de Mercado Pago registrado',expenses);
}
async function mpSkipSuggested(){
  const ids=MaRoMaMP.ignorable(mpRows || [],D).map(m=>String(m.mp_id));
  if(!ids.length || !confirm(`¿Marcar ${ids.length} movimientos como "No registrar"? No se crea ninguna venta ni ingreso. Revisá antes que ninguno sea de un cliente.`))return;
  mpMessage='';
  await commerceChange(next=>{const done=new Set(next.mpIgnored || []);(next.mpIgnored ||= []).push(...ids.filter(id=>!done.has(id)));},`${ids.length} movimientos marcados como "No registrar"`,expenses);
}
