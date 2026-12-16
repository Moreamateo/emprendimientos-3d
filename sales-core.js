/* Ventas: lógica pura de la venta rápida (sin pantalla). Arma la venta, crea productos nuevos y filtra el historial. */
(function(root){
  const r2=n=>Math.round((Number(n)+Number.EPSILON)*100)/100;
  const known=v=>v!==null && v!==undefined && v!=='' && Number.isFinite(Number(v)) && Number(v)>=0;
  const norm=s=>String(s || '').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const findProduct=(name,products)=>products.find(p=>norm(p.name)===norm(name)) || null;
  // Un producto con nombre parecido (para avisar antes de crear un duplicado).
  function similarProduct(name,products){
    const n=norm(name);if(n.length<3 || findProduct(name,products))return null;
    return products.find(p=>{const q=norm(p.name);return q && (q.includes(n) || n.includes(q));}) || null;
  }
  // lines: [{name, qty, unitPrice, unitCost|null}] · meta: {date, client, settlement, saveProducts}
  function buildSale(lines,meta,products){
    const items=[],newProducts=[];
    for(const line of lines){
      const name=String(line.name || '').trim(),qty=Math.floor(Number(line.qty)),unitPrice=Number(line.unitPrice);
      if(!name)throw Error('Falta el nombre de un producto.');
      if(!Number.isSafeInteger(qty) || qty<1)throw Error(`Revisá la cantidad de "${name}".`);
      if(!Number.isFinite(unitPrice) || unitPrice<0)throw Error(`Revisá el precio de "${name}".`);
      const unitCost=known(line.unitCost)?r2(line.unitCost):null;
      let product=findProduct(name,products) || newProducts.find(p=>norm(p.name)===norm(name)) || null;
      if(!product && meta.saveProducts){
        product={id:crypto.randomUUID(),name,price:r2(unitPrice),cost:unitCost,source:'venta'};
        newProducts.push(product);
      }
      items.push({productId:product?.id || null,name,qty,unitPrice:r2(unitPrice),unitCost,photoPath:product?.photoPath || null,subtotal:r2(qty*unitPrice),snapshot:true});
    }
    if(!items.length)throw Error('Agregá al menos un producto.');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(meta.date || ''))throw Error('Revisá la fecha.');
    const total=r2(items.reduce((n,i)=>n+i.subtotal,0));
    const cost=items.every(i=>i.unitCost!==null)?r2(items.reduce((n,i)=>n+i.qty*i.unitCost,0)):null;
    const sale={id:crypto.randomUUID(),settlement:meta.settlement || '',date:meta.date,client:String(meta.client || '').trim(),
      name:items.map(i=>i.qty>1?`${i.name} x${i.qty}`:i.name).join(', '),items,qty:items.reduce((n,i)=>n+i.qty,0),total,cost};
    return {sale,newProducts};
  }
  // Ítems escritos a mano (pedidos): crea en el catálogo los que no existen y les pone su productId.
  function addMissingProducts(items,products,source){
    const created=[];
    for(const item of items){
      const name=String(item.name || '').trim();
      if(!name || (item.productId && products.some(p=>p.id===item.productId)))continue;
      let p=findProduct(name,products);
      if(!p){p={id:crypto.randomUUID(),name,price:r2(Number(item.unitPrice) || 0),cost:known(item.unitCost)?r2(item.unitCost):null,source};products.push(p);created.push(p);}
      p.id ||= crypto.randomUUID();
      item.productId=p.id;
    }
    return created;
  }
  // Historial: filtros por mes, cliente y producto, ordenado del más nuevo al más viejo.
  function filterSales(rows,{month='',client='',product=''}={}){
    const c=norm(client),p=norm(product);
    const list=rows.map((s,index)=>({s,index})).filter(({s})=>
      (!month || String(s.date || '').startsWith(month)) &&
      (!c || norm(s.client).includes(c)) &&
      (!p || norm(s.name).includes(p) || (s.items || []).some(i=>norm(i.name).includes(p))))
      .sort((a,b)=>String(b.s.date || '').localeCompare(String(a.s.date || '')) || b.index-a.index);
    const total=r2(list.reduce((n,{s})=>n+(Number(s.total) || 0),0));
    const withCost=list.filter(({s})=>known(s.cost) && known(s.total));
    const profit=r2(withCost.reduce((n,{s})=>n+Number(s.total)-Number(s.cost),0));
    return {list,total,profit,count:list.length,missingCost:list.length-withCost.length};
  }
  root.MaRoMaSales={norm,findProduct,similarProduct,buildSale,addMissingProducts,filterSales};
  if(typeof module!=='undefined')module.exports=root.MaRoMaSales;
})(typeof globalThis!=='undefined'?globalThis:this);
