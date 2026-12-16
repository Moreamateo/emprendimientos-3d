/* Estadísticas: cuentas puras sobre las ventas (mes actual vs anterior, productos y clientes destacados). */
(function(root){
  const r2=n=>Math.round((Number(n)+Number.EPSILON)*100)/100;
  const known=v=>v!==null && v!==undefined && v!=='' && Number.isFinite(Number(v));
  const norm=s=>String(s || '').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
  const monthKey=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
  const prevMonth=key=>{const [y,m]=key.split('-').map(Number);return monthKey(new Date(y,m-2,1));};
  const itemsOf=s=>Array.isArray(s.items) && s.items.length?s.items:[{name:s.name || s.desc || 'Venta',qty:Number(s.qty) || 1,subtotal:Number(s.total) || 0,unitCost:known(s.cost)?Number(s.cost)/(Number(s.qty) || 1):null}];
  function month(sales,key){
    const rows=sales.filter(s=>String(s.date || '').startsWith(key));
    const total=r2(rows.reduce((n,s)=>n+(Number(s.total) || 0),0));
    const withCost=rows.filter(s=>known(s.cost));
    return {key,count:rows.length,total,avg:rows.length?r2(total/rows.length):0,
      margin:r2(withCost.reduce((n,s)=>n+Number(s.total)-Number(s.cost),0)),missingCost:rows.length-withCost.length,
      units:rows.reduce((n,s)=>n+itemsOf(s).reduce((m,i)=>m+(Number(i.qty) || 0),0),0)};
  }
  // Variación porcentual; null si el mes anterior fue cero (no se puede comparar).
  const change=(now,before)=>before?Math.round((now-before)/Math.abs(before)*100):null;
  function since(sales,days,today=new Date()){
    const from=new Date(today.getFullYear(),today.getMonth(),today.getDate()-days);
    const key=`${from.getFullYear()}-${String(from.getMonth()+1).padStart(2,'0')}-${String(from.getDate()).padStart(2,'0')}`;
    return sales.filter(s=>String(s.date || '')>=key);
  }
  function topProducts(sales,limit=5){
    const map=new Map();
    for(const s of sales)for(const i of itemsOf(s)){
      const k=norm(i.name);if(!k)continue;
      const row=map.get(k) || {name:i.name,qty:0,revenue:0,profit:0,costKnown:true};
      const qty=Number(i.qty) || 0,rev=Number(i.subtotal ?? qty*Number(i.unitPrice)) || 0;
      row.qty+=qty;row.revenue=r2(row.revenue+rev);
      if(known(i.unitCost))row.profit=r2(row.profit+rev-qty*Number(i.unitCost));else row.costKnown=false;
      map.set(k,row);
    }
    return [...map.values()].sort((a,b)=>b.revenue-a.revenue || b.qty-a.qty).slice(0,limit);
  }
  function topClients(sales,limit=5){
    const map=new Map();
    for(const s of sales){
      const name=String(s.client || '').trim() || 'Consumidor final',k=norm(name);
      const row=map.get(k) || {name,count:0,revenue:0};
      row.count++;row.revenue=r2(row.revenue+(Number(s.total) || 0));map.set(k,row);
    }
    return [...map.values()].sort((a,b)=>b.revenue-a.revenue).slice(0,limit);
  }
  root.MaRoMaStats={monthKey,prevMonth,month,change,since,topProducts,topClients};
  if(typeof module!=='undefined')module.exports=root.MaRoMaStats;
})(typeof globalThis!=='undefined'?globalThis:this);
