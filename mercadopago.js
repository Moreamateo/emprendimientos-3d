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
  document.querySelectorAll('[data-mp-confirm]').forEach(b=>b.onclick=()=>mpConfirm(b.dataset.mpConfirm));
}
async function mpSync(){
  if(mpBusy)return;mpBusy=true;mpMessage='';renderMercadoPago();
  try{
    const {data,error}=await sb.functions.invoke('mp-sync',{body:{}});
    if(error){
      let detail=error.message;try{detail=(await error.context.json()).error || detail;}catch(_){}
      throw Error(detail);
    }
    await mpLoad();mpMessage=data.saved?`Listo: se revisaron ${data.saved} movimientos de Mercado Pago.`:'No hay movimientos nuevos en Mercado Pago.';
  }catch(e){mpMessage='No se pudo conectar con Mercado Pago: '+(e.message || 'revisá la conexión.');}
  finally{mpBusy=false;renderMercadoPago();}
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
