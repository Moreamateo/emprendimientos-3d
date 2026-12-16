const test=require('node:test'),assert=require('node:assert');
const C=require('./calc-core.js');
const base={pk:25000,kwh:50,w:220,machineCost:855250,wear:855250*1.2/3000,err:5,laborRate:0,laborHours:0,ins:0,qty:1,mult:2};
const cases=[{name:'chica',g:15,h:0,min:45},{name:'mediana',g:80,h:4,min:0},{name:'grande',g:300,h:14,min:0}];
test('componentes del costo como las calculadoras de referencia',()=>{
  const r=C.calculate3D({...base,g:80,h:4,min:0,err:0});
  assert.equal(r.mat,2000);assert.equal(Math.round(r.luz),44);assert.equal(Math.round(r.des),1368);
});
test('la falla se aplica solo a lo impreso, no a mano de obra ni extras',()=>{
  const r=C.calculate3D({...base,g:0,h:0,min:0,laborRate:1000,laborHours:2,ins:500,err:10});
  assert.equal(r.contingency,0);assert.equal(r.all,2500);
});
test('precio por unidad redondeado hacia arriba a $100 y total por cantidad',()=>{
  const r=C.calculate3D({...base,g:80,h:4,min:0,qty:4});
  assert.equal(r.unitPrice%100,0);assert.ok(r.unitPrice>=r.unit*2);assert.equal(r.price,r.unitPrice*4);
  assert.equal(C.calculate3D({...base,g:0,h:0,min:0}).price,0);
});
for(const c of cases)test(`caso ${c.name}: con x2 queda dentro de ±20 % de Snapmaker y Hacé Cuentas`,()=>{
  const v={...base,...c},r=C.calculate3D(v),ref=C.references(v,2);
  for(const k of ['snapmaker','haceCuentas']){const d=r.price/ref[k]-1;assert.ok(Math.abs(d)<=0.2,`${k}: ${d}`);}
});
