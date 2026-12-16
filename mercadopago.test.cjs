const test=require('node:test'),assert=require('node:assert');
const MP=require('./mercadopago-core.js'),F=require('./finance.js');
const mov=(o={})=>({mp_id:'111',date_created:'2026-11-09T15:00:00.000-03:00',date_approved:'2026-11-09T15:00:05.000-03:00',status:'approved',operation_type:'regular_payment',description:'Funko',payer:'Santi',amount:10000,refunded:0,fee:761,...o});
const doc=()=>({sales:[],incomes:[],expenses:[]});

test('fecha local de Argentina',()=>{
  assert.equal(MP.localDay(mov({date_approved:'2026-11-10T01:30:00.000Z'})),'2026-11-09');
});
test('venta nueva con comisión cuadra el banco',()=>{
  const d=doc();MP.apply(d,mov(),'sale');
  assert.equal(d.sales.length,1);assert.equal(d.sales[0].total,10000);assert.equal(d.sales[0].mpId,'111');
  assert.equal(d.expenses[0].amount,761);assert.equal(d.expenses[0].mpId,'111:fee');
  const s=F.summarize(d);assert.equal(s.bank,(10000-761)*100);assert.equal(s.unclassified,0);
});
test('no se registra dos veces',()=>{
  const d=doc();MP.apply(d,mov(),'sale');
  assert.throws(()=>MP.apply(d,mov(),'operating'),/ya fue registrado/);
  assert.equal(MP.pending([mov()],d).length,0);
});
test('sugiere vincular una venta cargada a mano',()=>{
  const d=doc();d.sales.push({name:'Funko 9.99cm',date:'2026-11-08',total:10000,settlement:'bank'});
  const s=MP.suggest(mov(),d);assert.equal(s.action,'link');assert.equal(s.sale,0);
  MP.apply(d,mov(),'link',0);
  assert.equal(d.sales.length,1);assert.equal(d.sales[0].mpId,'111');assert.equal(d.expenses.length,1);
});
test('no sugiere ventas lejanas o de otro importe',()=>{
  const d=doc();d.sales.push({date:'2026-10-01',total:10000},{date:'2026-11-09',total:9999});
  assert.equal(MP.suggest(mov(),d).action,'sale');
});
test('devolución completa se ignora y no crea comisión',()=>{
  const m=mov({status:'refunded',refunded:10000});
  assert.equal(MP.suggest(m,doc()).action,'ignore');
  const d=doc();MP.apply(d,m,'ignore');
  assert.deepEqual(d.mpIgnored,['111']);assert.equal(d.expenses.length,0);
});
test('reservas e ingresos desde banco se sugieren no registrar',()=>{
  assert.equal(MP.suggest(mov({operation_type:'partition_transfer'}),doc()).action,'ignore');
  assert.equal(MP.suggest(mov({operation_type:'account_fund'}),doc()).action,'ignore');
  assert.equal(MP.ignorable([mov({mp_id:'1',operation_type:'partition_transfer'}),mov({mp_id:'2',operation_type:'money_transfer'})],doc()).length,1);
});
test('plata propia elegida como aporte no es ganancia',()=>{
  const m=mov({operation_type:'account_fund',fee:0});
  const d=doc();MP.apply(d,m,'contribution');
  const s=F.summarize(d);assert.equal(s.profit,0);assert.equal(s.bank,1000000);
});
test('acción inválida no modifica nada',()=>{
  const d=doc();assert.throws(()=>MP.apply(d,mov(),'otra'));assert.deepEqual(d,doc());
});
test('pago que hiciste se registra como gasto, sin comisión',()=>{
  const m=mov({mp_id:'222',direction:'out',operation_type:'regular_payment',description:'Filamento PLA',fee:0});
  assert.equal(MP.suggest(m,doc()).action,'operating');
  const d=doc();MP.apply(d,m,'inventory');
  assert.equal(d.expenses.length,1);assert.equal(d.expenses[0].financeKind,'inventory');assert.equal(d.expenses[0].mpId,'222');
  assert.equal(F.summarize(d).bank,-1000000);
  assert.throws(()=>MP.apply(doc(),m,'sale'));
});
test('transferencia que hiciste se sugiere retiro y vincula un gasto cargado',()=>{
  const m=mov({mp_id:'333',direction:'out',operation_type:'money_transfer',amount:23689.66});
  assert.equal(MP.suggest(m,doc()).action,'withdrawal');
  const d=doc();d.expenses.push({description:'Gasto',date:'2026-11-09',amount:23689.66,financeKind:'withdrawal'});
  const s=MP.suggest(m,d);assert.equal(s.action,'linkExpense');
  MP.apply(d,m,'linkExpense',0);assert.equal(d.expenses.length,1);assert.equal(d.expenses[0].mpId,'333');
});
test('saldo: parte del ajuste y suma entradas netas de comisión y resta salidas',()=>{
  const anchor={amount:1000,at:'2026-11-09T12:00:00.000-03:00'};
  const rows=[mov({mp_id:'a',date_approved:'2026-11-09T11:00:00.000-03:00'}),mov({mp_id:'b'}),mov({mp_id:'c',direction:'out',amount:300,fee:0})];
  const b=MP.balance(rows,anchor);
  assert.equal(b.count,2);assert.equal(b.amount,1000+10000-761-300);
  assert.equal(MP.balance(rows,null),null);
});
test('registro automático: solo desde la fecha, con la sugerencia y sin repetir',()=>{
  const rows=[mov({mp_id:'old',date_approved:'2026-11-01T12:00:00.000-03:00'}),mov({mp_id:'v',operation_type:'money_transfer',fee:0}),mov({mp_id:'own',operation_type:'account_fund'}),mov({mp_id:'g',direction:'out',operation_type:'money_transfer',fee:0})];
  const d=doc();
  assert.equal(MP.autoApply(d,rows,'2026-11-05'),3);
  assert.equal(d.sales.length,1);assert.deepEqual(d.mpIgnored,['own']);assert.equal(d.expenses[0].financeKind,'withdrawal');
  assert.equal(MP.autoApply(d,rows,'2026-11-05'),0);
  assert.equal(MP.pending(rows,d).length,1);
});
