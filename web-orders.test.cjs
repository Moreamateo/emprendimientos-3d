const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({crypto:require('node:crypto').webcrypto,console});
vm.runInContext(fs.readFileSync('sales-core.js','utf8'),ctx);
vm.runInContext(`const knownNumber=n=>n!==null&&n!==undefined&&n!==''&&Number.isFinite(Number(n))&&Number(n)>=0?Number(n):null;
const roundMoney=n=>Math.round(n*100)/100;
function snapshotItem(p,qty,unitPrice,name){return {productId:p?.id||null,name:name||p?.name,qty,unitPrice,unitCost:knownNumber(p?.cost),subtotal:roundMoney(qty*unitPrice),snapshot:true};}`,ctx);
vm.runInContext(fs.readFileSync('web-orders.js','utf8'),ctx);
test('un pedido web se convierte en pedido nuevo con precios del catálogo y sin seña',()=>{
  const products=[{id:'p1',name:'Llavero',price:1500,cost:400,public:true}];
  const o=vm.runInContext('webOrderToOrder',ctx)({id:'w1',name:'Ana',contact:'11 5555',note:'Rojo',items:[{id:'p1',name:'Llavero',qty:3},{id:'zz',name:'Otro',qty:500}]},products,'2026-12-16');
  assert.equal(o.status,'Nuevo/Pendiente');assert.equal(o.deposit,0);assert.equal(o.webOrderId,'w1');
  assert.equal(o.items[0].unitPrice,1500);assert.equal(o.items[0].productId,'p1');assert.equal(o.items[1].qty,99);assert.equal(o.items[1].unitPrice,0);
  assert.equal(o.total,4500);assert.match(o.notes,/Contacto: 11 5555/);assert.match(o.notes,/Rojo/);
});
