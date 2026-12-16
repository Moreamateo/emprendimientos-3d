const test=require('node:test'),assert=require('node:assert');
const S=require('./sales-core.js');
const products=[{id:'p1',name:'Llavero Logo',price:1500,cost:400}];
const meta={date:'2026-12-16',client:'',settlement:'bank',saveProducts:true};
test('venta de un producto del catálogo usa su id y calcula total y costo',()=>{
  const {sale,newProducts}=S.buildSale([{name:'llavero logo',qty:3,unitPrice:1500,unitCost:400}],meta,products);
  assert.equal(newProducts.length,0);assert.equal(sale.items[0].productId,'p1');assert.equal(sale.total,4500);assert.equal(sale.cost,1200);assert.equal(sale.qty,3);
});
test('producto nuevo se crea una sola vez aunque aparezca dos veces',()=>{
  const {sale,newProducts}=S.buildSale([{name:'Maceta',qty:1,unitPrice:3000,unitCost:null},{name:'maceta',qty:2,unitPrice:3000,unitCost:null}],meta,products);
  assert.equal(newProducts.length,1);assert.equal(sale.items[0].productId,sale.items[1].productId);assert.equal(sale.cost,null);assert.equal(sale.total,9000);
});
test('sin la casilla no se crean productos',()=>{
  const {newProducts,sale}=S.buildSale([{name:'Maceta',qty:1,unitPrice:3000}],{...meta,saveProducts:false},products);
  assert.equal(newProducts.length,0);assert.equal(sale.items[0].productId,null);
});
test('valida cantidad, precio y fecha',()=>{
  assert.throws(()=>S.buildSale([{name:'X',qty:0,unitPrice:1}],meta,products));
  assert.throws(()=>S.buildSale([{name:'X',qty:1,unitPrice:-1}],meta,products));
  assert.throws(()=>S.buildSale([],meta,products));
  assert.throws(()=>S.buildSale([{name:'X',qty:1,unitPrice:1}],{...meta,date:''},products));
});
test('aviso de nombre parecido',()=>{
  assert.equal(S.similarProduct('Llavero',products)?.id,'p1');assert.equal(S.similarProduct('Llavero Logo',products),null);
});
test('filtros por mes, cliente y producto, ordenado del más nuevo',()=>{
  const rows=[{date:'2026-11-09',client:'Sofi',name:'Llavero',total:1000,cost:300},{date:'2026-12-01',client:'Librería',name:'Maceta',total:5000,cost:null},{date:'2026-11-20',client:'Santi',name:'Llavero x2',total:2000,cost:600}];
  assert.deepEqual(S.filterSales(rows).list.map(x=>x.index),[1,2,0]);
  const nov=S.filterSales(rows,{month:'2026-11'});assert.equal(nov.total,3000);assert.equal(nov.profit,2100);
  assert.equal(S.filterSales(rows,{client:'libre'}).missingCost,1);
  assert.equal(S.filterSales(rows,{product:'llavero'}).count,2);
});
test('pedido con ítems a mano crea productos faltantes una vez y vincula los existentes',()=>{
  const catalog=[{id:'p1',name:'Llavero Logo',price:1500,cost:400}];
  const items=[{name:'Llavero logo',qty:1,unitPrice:1500},{name:'Cartel',qty:1,unitPrice:8000},{name:'cartel',qty:2,unitPrice:8000}];
  const created=S.addMissingProducts(items,catalog,'pedido');
  assert.equal(created.length,1);assert.equal(catalog.length,2);assert.equal(items[0].productId,'p1');
  assert.equal(items[1].productId,items[2].productId);assert.equal(created[0].cost,null);assert.equal(created[0].source,'pedido');
});
