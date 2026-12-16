/* Ventas: venta rápida (buscar producto, + / −, varios productos, último medio de cobro) e historial con filtros. */
let salesFilters={month:'',client:'',product:''};
function sales(syncQuotes = true) {
  const rows=get('sales'),products=get('products');
  const clients=[...new Set([...rows,...get('quotes'),...get('orders')].map(r=>r.client).filter(c=>typeof c==='string' && c))].sort((a,b)=>a.localeCompare(b,'es'));
  const lastSettlement=D.cfg?.lastSettlement || 'bank';
  const photos=[];
  $('#m').innerHTML=`<section id="sales-ui"><h2>Ventas</h2><p class="s">Registrá una venta en segundos. Los importes guardados no cambian al editar el catálogo.</p>
  <form class="card quick-sale" id="sale-form" autocomplete="off"><div class="title">⚡ Venta rápida</div>
    <div class="g">
      <label>Producto<input name="product" list="sale-products" placeholder="Buscá o escribí uno nuevo" required maxlength="250"></label>
      <label>Cantidad<span class="qty-box"><button type="button" class="s2" data-qty="-1" aria-label="Restar uno">−</button><input name="qty" type="number" min="1" step="1" value="1" required><button type="button" class="s2" data-qty="1" aria-label="Sumar uno">+</button></span></label>
      <label>Precio unitario (AR$)<input name="price" type="number" min="0" step="0.01" required></label>
      <label>Costo unitario (AR$), opcional<input name="cost" type="number" min="0" step="0.01" placeholder="Sin registrar"></label>
    </div>
    <datalist id="sale-products">${products.map(p=>`<option value="${esc(p.name)}"></option>`).join('')}</datalist>
    <p id="sale-product-hint" class="s" aria-live="polite"></p>
    <label class="expense-check" id="sale-new-product" hidden><input type="checkbox" name="saveProducts" checked> Guardar los productos nuevos en el catálogo</label>
    <button type="button" class="s2" id="sale-add-line">+ Agregar otro producto a esta venta</button>
    <ul id="sale-cart" class="sale-cart"></ul>
    <div class="g">
      <label>Cliente<input name="client" list="sale-clients" maxlength="250" placeholder="Consumidor final"></label>
      <label>Fecha<input name="date" type="date" required value="${localDate()}"></label>
    </div>
    <datalist id="sale-clients">${clients.map(c=>`<option value="${esc(c)}"></option>`).join('')}</datalist>
    ${financeFields('sales',{settlement:lastSettlement})}
    <p id="sale-total" class="sale-total" aria-live="polite"></p>
    <button class="p" style="margin-top:6px">Guardar venta</button>
  </form>
  <div id="quote-sync-review"></div><div id="sale-editor"></div>
  <div class="card g" id="sale-filters">
    <label>Mes<input type="month" id="sf-month" value="${esc(salesFilters.month)}"></label>
    <label>Cliente<input id="sf-client" list="sale-clients" value="${esc(salesFilters.client)}" placeholder="Todos"></label>
    <label>Producto<input id="sf-product" list="sale-products" value="${esc(salesFilters.product)}" placeholder="Todos"></label>
    <button class="s2" type="button" id="sf-clear">Limpiar filtros</button>
  </div>
  <p id="sale-summary" aria-live="polite"></p><div id="sale-list" class="sale-list"></div></section>`;

  const form=$('#sale-form'),f=form.elements;let cart=[];
  const line=()=>({name:f.product.value.trim(),qty:Number(f.qty.value),unitPrice:Number(f.price.value),unitCost:f.cost.value===''?null:Number(f.cost.value)});
  const lines=()=>[...cart,...(f.product.value.trim()?[line()]:[])];
  const refresh=()=>{
    const all=lines(),total=roundMoney(all.reduce((n,l)=>n+(Number(l.qty)||0)*(Number(l.unitPrice)||0),0));
    const anyNew=all.some(l=>l.name && !MaRoMaSales.findProduct(l.name,products));
    $('#sale-new-product').hidden=!anyNew;
    const name=f.product.value.trim(),p=MaRoMaSales.findProduct(name,products),similar=!p && MaRoMaSales.similarProduct(name,products);
    $('#sale-product-hint').innerHTML=!name?'':p?`Del catálogo · precio ${money2(knownNumber(p.price) ?? 0)}`:similar?`Producto nuevo. ¿Quisiste decir <button type="button" class="link-btn" id="sale-use-similar">${esc(similar.name)}</button>?`:'Producto nuevo';
    const use=$('#sale-use-similar');if(use)use.onclick=()=>{f.product.value=similar.name;fill();};
    $('#sale-total').innerHTML=total?`Total: <strong>${money2(total)}</strong>`:'';
    $('#sale-cart').innerHTML=cart.map((l,i)=>`<li>${esc(l.name)} · ${l.qty} × ${money2(l.unitPrice)} <button type="button" class="link-btn" data-cart-remove="${i}">Quitar</button></li>`).join('');
    document.querySelectorAll('[data-cart-remove]').forEach(b=>b.onclick=()=>{cart.splice(Number(b.dataset.cartRemove),1);refresh();});
  };
  const fill=()=>{
    const p=MaRoMaSales.findProduct(f.product.value,products);
    if(p){f.price.value=knownNumber(p.price) ?? '';f.cost.value=knownNumber(p.cost) ?? '';}
    refresh();
  };
  f.product.addEventListener('change',fill);f.product.addEventListener('input',refresh);
  ['qty','price','cost'].forEach(k=>f[k].addEventListener('input',refresh));
  form.querySelectorAll('[data-qty]').forEach(b=>b.onclick=()=>{f.qty.value=Math.max(1,(Number(f.qty.value)||1)+Number(b.dataset.qty));refresh();});
  $('#sale-add-line').onclick=()=>{
    const l=line();
    if(!l.name || !(l.qty>=1) || !Number.isFinite(l.unitPrice) || f.price.value==='')return toast('Completá producto, cantidad y precio antes de agregar otro.');
    cart.push(l);f.product.value='';f.qty.value=1;f.price.value='';f.cost.value='';refresh();f.product.focus();
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    let built;
    try{built=MaRoMaSales.buildSale(lines(),{date:f.date.value,client:f.client.value,settlement:f.settlement.value,saveProducts:f.saveProducts.checked},products);}
    catch(err){return toast(err.message);}
    const {sale,newProducts}=built;
    await commerceChange(next=>{
      // Los productos nuevos se crean una sola vez aunque otra sesión los haya agregado.
      for(const p of newProducts){
        const existing=MaRoMaSales.findProduct(p.name,next.products);
        if(existing){existing.id ||= crypto.randomUUID();sale.items.forEach(i=>{if(i.productId===p.id)i.productId=existing.id;});}
        else next.products.push(p);
      }
      next.sales.push(sale);
      next.cfg={...(next.cfg || {}),lastSettlement:sale.settlement || 'bank'};
    },newProducts.length?`Venta guardada · ${newProducts.length} producto${newProducts.length>1?'s':''} nuevo${newProducts.length>1?'s':''} en el catálogo`:'Venta guardada',sales);
  };

  const drawList=()=>{
    const r=MaRoMaSales.filterSales(rows,salesFilters);
    $('#sale-summary').innerHTML=`${r.count} venta${r.count===1?'':'s'} · Vendido: <strong>${money2(r.total)}</strong> · Ganancia: <strong>${money2(r.profit)}</strong>${r.missingCost?` (${r.missingCost} sin costo)`:''}`;
    photos.length=0;
    $('#sale-list').innerHTML=r.list.map(({s:r,index:saleIndex})=>{
      const items=recordItems(r),cost=knownNumber(r.cost),total=knownNumber(r.total);
      const gain=cost===null || total===null?null:roundMoney(total-cost);
      return `<details class="card sale-row"><summary><span class="sale-date">${esc(r.date || 'Sin fecha')}</span><span class="sale-name">${esc(r.name || r.desc || 'Venta')}<small>${esc(r.client || 'Consumidor final')}${r.mpId?' · Mercado Pago':''}</small></span><span class="sale-amount">${total===null?'—':money2(total)}<small class="${gain===null?'':gain<0?'neg':'pos'}">${gain===null?'Sin costo':'Ganancia '+money2(gain)}</small></span></summary>
        <div class="sale-detail">${items.map(item=>{
          const reference=products.find(p=>item.productId && p.id===item.productId) || (!item.snapshot ? products.find(p=>p.name===item.name) : null);
          const i=photos.push({name:item.name,photoPath:item.photoPath || (!item.snapshot ? reference?.photoPath : null)})-1;
          return `<div class="sale-item-line"><div class="product-photo" data-photo="${i}"><small>Sin foto</small></div><div><b>${esc(item.name)}</b><p>${item.qty} × ${item.priceUnknown?'Sin registrar':money2(item.unitPrice)} = ${item.priceUnknown?'Sin registrar':money2(item.subtotal)} · Costo unitario ${item.unitCost===null?'sin registrar':money2(item.unitCost)}</p></div></div>`;
        }).join('')}
        <p class="s">${esc(MaRoMaFinance.accounts[r.settlement] || 'Medio sin clasificar')}</p>
        <div class="order-actions"><button class="s2" data-edit-sale="${saleIndex}">Editar venta</button><button class="danger" data-delete-sale="${saleIndex}">Eliminar venta</button></div></div></details>`;
    }).join('') || '<p class="card">No hay ventas con esos filtros.</p>';
    document.querySelectorAll('#sales-ui [data-edit-sale]').forEach(b=>b.onclick=()=>editSale(Number(b.dataset.editSale)));
    document.querySelectorAll('#sales-ui [data-delete-sale]').forEach(b=>b.onclick=()=>deleteSale(Number(b.dataset.deleteSale)));
    loadProductPhotos($('#sale-list'),photos,currentUser?.id);
  };
  $('#sf-month').onchange=e=>{salesFilters.month=e.target.value;drawList();};
  $('#sf-client').oninput=e=>{salesFilters.client=e.target.value;drawList();};
  $('#sf-product').oninput=e=>{salesFilters.product=e.target.value;drawList();};
  $('#sf-clear').onclick=()=>{salesFilters={month:'',client:'',product:''};sales(false);};
  drawList();refresh();
  quoteSyncReview();
  if(syncQuotes)syncSoldQuotes();
}
