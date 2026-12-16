const test=require('node:test'),assert=require('node:assert');
const S=require('./stats-core.js');
const sales=[
  {date:'2026-12-02',client:'Sofi',total:3000,cost:1000,items:[{name:'Llavero',qty:2,subtotal:3000,unitCost:500}]},
  {date:'2026-12-10',client:'',total:5000,cost:null,items:[{name:'Maceta',qty:1,subtotal:5000,unitCost:null}]},
  {date:'2026-11-09',client:'sofi',total:2000,cost:600,items:[{name:'llavero',qty:1,subtotal:2000,unitCost:600}]},
];
test('mes actual, anterior y variación',()=>{
  const d=S.month(sales,'2026-12'),n=S.month(sales,'2026-11');
  assert.equal(d.total,8000);assert.equal(d.count,2);assert.equal(d.avg,4000);assert.equal(d.units,3);assert.equal(d.missingCost,1);assert.equal(d.margin,2000);
  assert.equal(S.change(d.total,n.total),300);assert.equal(S.change(5,0),null);assert.equal(S.prevMonth('2026-01'),'2025-12');
});
test('productos y clientes destacados agrupan sin importar mayúsculas',()=>{
  const p=S.topProducts(sales);assert.equal(p[0].name,'Llavero');assert.equal(p[1].costKnown,false);
  const ll=p.find(x=>x.name==='Llavero');assert.equal(ll.qty,3);assert.equal(ll.revenue,5000);assert.equal(ll.profit,3400);assert.ok(ll.costKnown);
  const c=S.topClients(sales);assert.equal(c[0].name,'Sofi');assert.equal(c[0].count,2);assert.equal(c[1].name,'Consumidor final');
});
test('últimos días',()=>{assert.equal(S.since(sales,10,new Date(2026,11,16)).length,1);});
