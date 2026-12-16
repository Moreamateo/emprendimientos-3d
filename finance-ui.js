function financeOptions(options,value,blank=true){
  return (blank?'<option value="">Sin clasificar</option>':'')+Object.entries(options).map(([k,v])=>`<option value="${k}" ${k===value?'selected':''}>${esc(v)}</option>`).join('');
}
function financeFields(group,row={}){
  return `<div class="g">${group==='sales'?'':`<label>Tipo de movimiento<select name="financeKind" required>${financeOptions(MaRoMaFinance.kinds[group],row.financeKind)}</select></label>`}
    <label>Medio de cobro / pago<select name="settlement" required>${financeOptions(group==='sales'?MaRoMaFinance.accounts:{bank:'Banco / transferencia',cash:'Efectivo',...(group==='expenses'?{none:'Sin movimiento de dinero'}:{})},row.settlement)}</select></label></div>
    <p class="s">Los préstamos y aportes no son ganancias. Comprar stock mueve dinero; su costo se reconoce al vender. Para un trabajo que cancela deuda, el medio de cobro se ignora y no se mueve dinero.</p>`;
}
function monthName(key,long=false){
  const [y,m]=key.split('-').map(Number),t=new Date(y,m-1,1).toLocaleDateString('es-AR',{month:'long',...(long?{year:'numeric'}:{})});
  return long?t.charAt(0).toUpperCase()+t.slice(1):t;
}
// Lo que más se vende y quién más compra, en los últimos 90 días (si no hay, en todo el historial).
function statsHighlights(){
  const all=get('sales'),recent=MaRoMaStats.since(all,90),rows=recent.length?recent:all,label=recent.length?'últimos 90 días':'todo el historial';
  const products=MaRoMaStats.topProducts(rows),clients=MaRoMaStats.topClients(rows);
  const bar=(x,max)=>`<span class="rank-bar" style="--w:${max?Math.max(4,x/max*100):0}%"></span>`;
  const pMax=products[0]?.revenue || 0,cMax=clients[0]?.revenue || 0;
  return `<div class="stats-ranks">
    <div class="card"><h3>🏆 Productos más vendidos</h3><p class="s">${label}</p>${products.map((r,i)=>`<div class="rank"><b>${i+1}. ${esc(r.name)}</b><span>${money2(r.revenue)}</span>${bar(r.revenue,pMax)}<small>${r.qty} pieza${r.qty===1?'':'s'} · ${r.costKnown?'ganancia '+money2(r.profit):'falta costo para la ganancia'}</small></div>`).join('') || '<p>Todavía no hay ventas.</p>'}</div>
    <div class="card"><h3>⭐ Mejores clientes</h3><p class="s">${label}</p>${clients.map((r,i)=>`<div class="rank"><b>${i+1}. ${esc(r.name)}</b><span>${money2(r.revenue)}</span>${bar(r.revenue,cMax)}<small>${r.count} compra${r.count===1?'':'s'}</small></div>`).join('') || '<p>Todavía no hay ventas.</p>'}</div>
  </div>`;
}
function stats(){
  const v=MaRoMaFinance.summarize(D),fmt=c=>money2(c/100);
  const now=new Date(),months=Array.from({length:6},(_,i)=>{
    const d=new Date(now.getFullYear(),now.getMonth()-5+i,1),key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    return {label:d.toLocaleDateString('es-AR',{month:'short',year:'2-digit'}),...(v.monthly[key] || {revenue:0,cost:0})};
  }),max=Math.max(1,...months.flatMap(m=>[m.revenue,m.cost]));
  const cm=MaRoMaStats.monthKey(now),pm=MaRoMaStats.prevMonth(cm),S=get('sales');
  const a=MaRoMaStats.month(S,cm),b=MaRoMaStats.month(S,pm);
  const res=k=>{const t=v.monthly[k] || {revenue:0,cost:0};return t.revenue-t.cost;},ra=res(cm),rb=res(pm);
  const delta=(x,y)=>{const c=MaRoMaStats.change(x,y);return c===null?'<em class="delta">sin datos del mes anterior</em>':`<em class="delta ${c>=0?'up':'down'}">${c>=0?'▲':'▼'} ${Math.abs(c)} % vs ${esc(monthName(pm))}</em>`;};
  $('#m').innerHTML=`<h2>Estadísticas</h2>
    <p class="s">${esc(monthName(cm,true))}: cómo viene el mes comparado con ${esc(monthName(pm))}. Más abajo, el total histórico y el detalle.</p>
    <div class="card g stats-month">
      <div class="k">${money2(a.total)}<small>Vendido este mes</small>${delta(a.total,b.total)}</div>
      <div class="k" style="color:${ra<0?'#f87171':'#4ade80'}">${fmt(ra)}<small>Resultado del mes (ventas − costos − gastos)${v.provisional?' · provisional':''}</small>${delta(ra,rb)}</div>
      <div class="k">${a.count}<small>Ventas · ${a.units} piezas</small>${delta(a.count,b.count)}</div>
      <div class="k">${money2(a.avg)}<small>Ticket promedio por venta</small>${delta(a.avg,b.avg)}</div>
    </div>
    <div class="card g">
      <div class="k">${fmt(v.sales)}<small>Total vendido histórico</small></div>
      <div class="k" id="stats-result" style="color:${v.profit<0?'#f87171':'#4ade80'}">${fmt(v.profit)}<small>${v.profit<0?'Pérdida':'Ganancia'} histórica ${v.provisional?'(provisional)':''}</small></div>
      <div class="k" id="mp-kpi">…<small>Saldo en Mercado Pago</small></div>
    </div>
    <div id="mp-balance"></div>
    <div class="card chart-card"><h3>Últimos 6 meses</h3><p class="s">Pasá el dedo o el mouse por una barra para ver el importe.</p><div class="legend"><span><i class="ing"></i> Ingresos de actividad</span><span><i class="gas"></i> Costos conocidos + gastos</span></div><div class="chart-bars">${months.map(m=>`<div class="chart-col"><div class="chart-bar-group"><div class="chart-bar ing" style="height:${m.revenue/max*100}%" title="Ingresos ${esc(m.label)}: ${fmt(m.revenue)}"></div><div class="chart-bar gas" style="height:${m.cost/max*100}%" title="Costos y gastos ${esc(m.label)}: ${fmt(m.cost)}"></div></div><div class="chart-label">${esc(m.label)}</div></div>`).join('')}</div></div>
    ${statsHighlights()}
    <details class="card"><summary>Otros saldos calculados</summary>
      <div class="g" style="margin-top:12px">
        <div class="k">${fmt(v.bank)}<small>${v.unclassified?'Banco parcial: falta clasificar':'Banco calculado con tus registros'}</small></div>
        <div class="k">${fmt(v.cash)}<small>Efectivo registrado</small></div>
        <div class="k">${fmt(v.debt)}<small>Deuda neta registrada ${v.debt<0?'(revisar: cancelaciones mayores al préstamo)':''}</small></div>
      </div>
      <p class="s">Se calculan con lo que cargaste en Ventas y Gastos e ingresos, no con tu cuenta real.</p>
    </details>
    <details class="card stats-more"><summary>Detalle contable: cómo se calcula, pendientes, mes a mes y conciliación</summary>
    <div class="card"><h3>Cómo se calcula tu ganancia</h3>
      <p>Ventas ${fmt(v.sales)} + otros ingresos y rendimientos ${fmt(v.extra)} − costos de ventas ${fmt(v.cost)} − gastos del período ${fmt(v.operating)} − pérdidas de producción ${fmt(v.productionLoss)} = <strong>${fmt(v.profit)}</strong>.</p>
      <p>${v.provisional?'Esta ganancia es provisional: faltan costos o movimientos por clasificar. Puede cambiar cuando completes esos datos.':'Este importe usa los costos y gastos que registraste.'} La ganancia no es dinero disponible para gastar: los préstamos y las compras de stock afectan el banco de otra manera.</p>
    </div>
    <div class="card"><h3>Detalle y datos pendientes</h3>
      <p>${v.missingCosts} ventas/trabajos sin costo, por ${fmt(v.missingCostSales)}. Sus costos no se consideran cero: el resultado queda provisional.</p>
      <p>${v.unclassified} movimientos sin clasificación completa o importe válido. Revisalos abajo para calcular banco y deuda correctamente.</p>
      <p>Costos conocidos: <strong>${fmt(v.cost)}</strong> · Margen de ventas ${v.provisional?'provisional':''}: <strong>${fmt(v.salesMargin)}</strong> · Gastos del período: ${fmt(v.operating)} · Pérdidas de producción: ${fmt(v.productionLoss)} · Otros ingresos de actividad y rendimientos: ${fmt(v.extra)}.</p>
      <p>Compras de stock pagadas: ${fmt(v.inventory)} · Stock disponible valorizado (estimado): ${fmt(v.stockValue)} · Efectivo registrado: ${fmt(v.cash)}.</p>
      <p class="s">El saldo calculado requiere todo el historial y, si corresponde, un saldo inicial. No consulta tu banco. Las cantidades de stock se ajustan en Stock; el consumo incluido en el costo de una venta no se resta otra vez.</p>
    </div>
    <div class="card"><h3>Resultado por mes</h3>${Object.entries(v.monthly).sort(([a],[b])=>b.localeCompare(a)).map(([m,t])=>`<p>${esc(m)} · Ingresos de actividad ${fmt(t.revenue)} · Costos conocidos y gastos ${fmt(t.cost)} · Resultado ${fmt(t.revenue-t.cost)}${v.provisional?' (provisional)':''}</p>`).join('') || '<p>Sin movimientos.</p>'}</div>
    <div class="card"><h3>Conciliar registros existentes</h3><p>Clasificá cada registro una sola vez. Si un préstamo o una compra ya aparece en Gastos e ingresos, editá ese registro; no crees otro. Para registrar nuevos préstamos, rendimientos o devoluciones usá Gastos e ingresos. Las ventas se registran en Ventas.</p><div id="finance-editor"></div>
    ${['sales','incomes','expenses'].map(group=>`<h3>${{sales:'Ventas',incomes:'Ingresos',expenses:'Pagos'}[group]}</h3>${get(group).map((r,i)=>`<p>${esc(r.date || 'Sin fecha')} · ${esc(r.name || r.description || r.desc || 'Sin concepto')} · ${money2(Number(group==='sales'?r.total:r.amount)||0)} · ${esc(MaRoMaFinance.kinds[group][group==='sales'?'sale':r.financeKind] || 'Sin clasificar')} · ${esc(r.financeKind==='production_loss'?'Sin movimiento de dinero':MaRoMaFinance.accounts[r.financeKind==='work'?'debt':r.settlement] || 'Medio sin clasificar')} <button class="s2" data-finance-group="${group}" data-finance-index="${i}">Clasificar</button></p>`).join('')}`).join('')}</div></details>`;
  document.querySelectorAll('[data-finance-group]').forEach(b=>b.onclick=()=>editFinance(b.dataset.financeGroup,Number(b.dataset.financeIndex)));
  if(typeof renderMpBalance==='function')renderMpBalance();
}
function stockMovementHistory(){
  return `<details class="card"><summary>Historial de movimientos de stock</summary>${get('stockMovements').slice().reverse().map(r=>`<p>${esc(r.date)} · ${esc(get('stock').find(s=>s.id===r.stockId)?.name || r.stockName || 'Material retirado')} · ${esc({opening:'Alta de stock existente',purchase:'Compra',adjustment:'Ajuste de peso',remove:'Baja',production_loss:'Pérdida de producción',loss_reversal:'Reversión de pérdida',loss_recorded:'Pérdida con peso ajustado previamente'}[r.kind] || r.kind)} · ${esc(r.grams)} g${r.wasteGrams?` · desperdicio registrado: ${esc(r.wasteGrams)} g`:""}</p>`).join('') || '<p>Sin movimientos registrados desde esta actualización.</p>'}</details>`;
}
async function editFinance(group,index){
  if(group==='expenses'){
    const before=get('expenses')[index],signature=JSON.stringify(before);
    await navigatePage('expenses');
    if(cur==='expenses' && !navigationBusy){
      const actual=get('expenses').findIndex(r=>before?.id?r.id===before.id:JSON.stringify(r)===signature);
      if(actual>=0)expenseEditor(actual);else toast('El gasto cambió en otra sesión. Buscalo en la lista actualizada.');
    }
    return;
  }
  const row=get(group)[index],root=$('#finance-editor');
  root.innerHTML=`<form id="finance-form" class="card"><h3>Clasificar: ${esc(row.name || row.description || row.desc || 'Movimiento')}</h3>${financeFields(group,row)}
  ${group==='incomes'?`<label>Costo del trabajo compensado (opcional)<input name="workCost" type="number" min="0" step="0.01" value="${esc(row.cost ?? '')}" placeholder="Sin registrar"></label>`:''}
  <button class="p">Guardar clasificación</button><button class="s2" type="button" id="finance-cancel">Cancelar</button></form>`;
  $('#finance-cancel').onclick=()=>root.innerHTML='';
  $('#finance-form').onsubmit=async e=>{
    e.preventDefault();const f=e.currentTarget.elements;
    await commerceChange(next=>{
      const target=next[group][index];target.settlement=f.settlement.value;
      if(group!=='sales')target.financeKind=f.financeKind.value;
      if(group==='incomes' && target.financeKind==='work')target.cost=knownNumber(f.workCost.value);
    },'Clasificación guardada',stats);
  };
  root.scrollIntoView({behavior:'smooth'});
}
