/* Pedidos desde la web: publica el catálogo visible y muestra la bandeja "Pedidos web nuevos". */
const WEB_ORDER_PAGE='pedir.html';
const CATALOG_BUCKET='catalog-photos';
let webCatalogSent='',webCatalogBusy=false;
function webCatalogItems(){
  return get('products').filter(p=>p.public && p.name).map(p=>({id:String(p.id || p.name),name:String(p.name).slice(0,120),price:Number(p.price) || 0,
    photoPath:productPhotoPath(p.photoPath,currentUser?.id)?p.photoPath:null}));
}
// Nombre de la copia pública: mismo archivo que la foto privada, dentro de tu carpeta del bucket público.
const catalogPhotoName=(uid,path)=>`${uid}/${path.split('/').pop()}`;
// Copia al bucket público solo las fotos de las piezas visibles y borra las que ya no se muestran.
async function syncCatalogPhotos(uid,items){
  const wanted=new Set(items.filter(i=>i.photoPath).map(i=>catalogPhotoName(uid,i.photoPath)));
  const {data:listed}=await sb.storage.from(CATALOG_BUCKET).list(uid,{limit:1000});
  const have=new Set((listed || []).map(f=>`${uid}/${f.name}`));
  for(const i of items){
    if(!i.photoPath)continue;
    const name=catalogPhotoName(uid,i.photoPath);
    if(!have.has(name)){
      try{
        const {data:blob,error}=await sb.storage.from(PRODUCT_BUCKET).download(i.photoPath);
        if(error)throw error;
        const {error:upErr}=await sb.storage.from(CATALOG_BUCKET).upload(name,blob,{contentType:'image/jpeg',upsert:true,cacheControl:'86400'});
        if(upErr)throw upErr;
      }catch(_){i.photo=null;continue;}
    }
    i.photo=sb.storage.from(CATALOG_BUCKET).getPublicUrl(name).data.publicUrl;
  }
  const stale=[...have].filter(n=>!wanted.has(n));
  if(stale.length)await sb.storage.from(CATALOG_BUCKET).remove(stale);
}
async function publishCatalog(force=false){
  if(!currentUser || !cloudLoaded || webCatalogBusy)return;
  const uid=currentUser.id,items=webCatalogItems(),shop=String(D.cfg?.tallerName || 'Emprendimientos 3D').slice(0,80);
  const key=JSON.stringify([shop,items]);
  if(!force && key===webCatalogSent)return;
  webCatalogBusy=true;
  try{
    await syncCatalogPhotos(uid,items);
    const pub=items.map(({photoPath,...i})=>({...i,photo:i.photo || null}));
    const {error}=await sb.from('public_catalog').upsert({owner_id:uid,shop_name:shop,items:pub,updated_at:new Date().toISOString()});
    if(!error)webCatalogSent=key;
  }finally{webCatalogBusy=false;}
}
function webOrderLink(){return new URL(WEB_ORDER_PAGE,location.href.split('#')[0]).href.replace(/\?.*$/,'');}
async function renderWebOrders(){
  const box=document.getElementById('web-orders');if(!box || !currentUser)return;
  // Las piezas visibles se marcan en Productos; acá se publican si cambiaron.
  publishCatalog();
  const visible=webCatalogItems().length;
  const {data,error}=await sb.from('web_orders').select('id,created_at,name,contact,items,note').eq('owner_id',currentUser.id).eq('status','nuevo').order('created_at',{ascending:false}).limit(50);
  if(!document.body.contains(box))return;
  const rows=error?[]:data || [];
  box.innerHTML=`<details class="card web-orders" ${rows.length?'open':''}><summary>🌐 Pedidos web nuevos ${rows.length?`<span class="badge">${rows.length}</span>`:''}</summary>
    <p class="s">Link para tus clientes: <a href="${esc(webOrderLink())}" target="_blank" rel="noopener">${esc(webOrderLink())}</a> <button type="button" class="link-btn" id="web-copy">Copiar</button><br>
    ${visible?`Muestra ${visible} producto${visible>1?'s':''}.`:'Todavía no hay productos visibles: marcá "Visible para clientes" en Productos.'} Los clientes solo pueden enviar pedidos; no ven nada más de tu taller.</p>
    ${error?'<p class="s">No se pudieron cargar los pedidos web. Reintentá más tarde.</p>':rows.map(r=>`<article class="web-order"><b>${esc(r.name)}</b> · ${esc(r.contact)}<small>${esc(new Date(r.created_at).toLocaleString('es-AR'))}</small>
      <ul>${(Array.isArray(r.items)?r.items:[]).map(i=>`<li>${esc(i.name)} × ${Number(i.qty) || 1}</li>`).join('')}</ul>${r.note?`<p>${esc(r.note)}</p>`:''}
      <div class="order-actions"><button class="p" data-web-accept="${esc(r.id)}">Aceptar y pasar a pedidos</button><button class="s2" data-web-reject="${esc(r.id)}">Rechazar</button></div></article>`).join('') || '<p class="s">No hay pedidos web nuevos.</p>'}
  </details>`;
  const copy=document.getElementById('web-copy');if(copy)copy.onclick=()=>navigator.clipboard?.writeText(webOrderLink()).then(()=>toast('Link copiado'));
  box.querySelectorAll('[data-web-accept]').forEach(b=>b.onclick=()=>acceptWebOrder(rows.find(r=>r.id===b.dataset.webAccept)));
  box.querySelectorAll('[data-web-reject]').forEach(b=>b.onclick=async()=>{
    if(!confirm('¿Rechazar este pedido web? No se agrega a tus pedidos.'))return;
    const {error}=await sb.from('web_orders').update({status:'rechazado'}).eq('id',b.dataset.webReject);
    toast(error?'No se pudo rechazar. Reintentá.':'Pedido web rechazado');renderWebOrders();
  });
}
async function acceptWebOrder(row){
  if(!row)return;
  let added=false;
  await commerceChange(next=>{
    if(next.orders.some(o=>o.webOrderId===row.id))throw Error('Este pedido web ya está en tus pedidos.');
    next.orders.push(webOrderToOrder(row,next.products,localDate()));added=true;
  },'Pedido web agregado a tus pedidos',orders);
  if(added || get('orders').some(o=>o.webOrderId===row.id))await sb.from('web_orders').update({status:'aceptado'}).eq('id',row.id);
  if(cur==='orders')renderWebOrders();
}
function webOrderToOrder(row,products,today){
  const items=(Array.isArray(row.items)?row.items:[]).slice(0,20).map(i=>{
    const p=products.find(x=>x.id && String(x.id)===String(i.id)) || MaRoMaSales.findProduct(i.name,products);
    const qty=Math.min(99,Math.max(1,Math.floor(Number(i.qty)) || 1)),price=knownNumber(p?.price) ?? 0;
    return snapshotItem(p || null,qty,price,String(p?.name || i.name || 'Producto').slice(0,250));
  });
  const total=roundMoney(items.reduce((n,i)=>n+i.subtotal,0));
  return {id:crypto.randomUUID(),webOrderId:row.id,source:'web',client:String(row.name || '').trim().slice(0,250),date:today,deliveryDate:'',status:'Nuevo/Pendiente',
    notes:[`Contacto: ${row.contact}`,row.note?`Nota del cliente: ${row.note}`:''].filter(Boolean).join('\n').slice(0,4000),items,total,deposit:0,updatedAt:new Date().toISOString()};
}
