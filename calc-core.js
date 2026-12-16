/* Calculadora 3D: fórmula pura, sin pantalla. Peso, tiempo y extras son de toda la tanda; la cantidad la divide.
   Alineada con calculadoras conocidas (Prusa, Snapmaker, Omni, Hacé Cuentas):
   costo = material + electricidad + desgaste + fallas + mano de obra + extras; precio = costo × multiplicador. */
(function(root){
  const MARGINS=[1.5,2,2.5,3,4];   // x1,5 a x2 es lo habitual en venta directa
  const DEFAULT_MULT=2;
  const ROUND_TO=100;              // el precio sugerido por unidad se redondea hacia arriba a $100
  function calculate3D(v){
    const n=k=>Math.max(0,Number(v[k])||0);
    const hours=n('h')+n('min')/60;
    const mat=n('g')/1000*n('pk');
    const luz=n('w')/1000*hours*n('kwh');
    const des=n('wear')*hours;
    const labor=n('laborRate')*n('laborHours');
    const ins=n('ins');
    // Tasa de fallas: un % de las impresiones sale mal y se repite. Afecta lo que se gasta al imprimir,
    // no la mano de obra ni los extras (así lo hacen Prusa y Hacé Cuentas).
    const contingency=(mat+luz+des)*n('err')/100;
    const base=mat+luz+des+labor+ins;
    const all=base+contingency;
    const qty=Math.max(1,Math.floor(n('qty')));
    const unit=all/qty;
    const rawUnitPrice=unit*n('mult');
    const unitPrice=rawUnitPrice>0?Math.ceil(rawUnitPrice/ROUND_TO-1e-9)*ROUND_TO:0;
    const price=unitPrice*qty;
    return {mat,luz,des,labor,ins,base,contingency,cost:all,all,price,unitPrice,rawPrice:rawUnitPrice*qty,unit,qty,hours,profit:price-all};
  }
  // Cómo darían el mismo trabajo otras calculadoras públicas (para comparar, no se usa al vender).
  function references(v,markup=DEFAULT_MULT){
    const n=k=>Math.max(0,Number(v[k])||0),hours=n('h')+n('min')/60;
    const mat=n('g')/1000*n('pk'),luz=n('w')/1000*hours*n('kwh'),labor=n('laborRate')*n('laborHours');
    const lifeHours=n('lifeHours') || 3000;
    return {
      // Snapmaker / All3DP: material + luz + (precio impresora ÷ horas de vida) × horas + mano de obra
      snapmaker:(mat+luz+n('machineCost')/lifeHours*hours+labor)*markup,
      // Omni: (material + mano de obra) × (1 + margen). No incluye luz ni amortización.
      omni:(mat+labor)*markup,
      // Hacé Cuentas (AR): (filamento + luz) × 1,10 de desgaste + amortización + mano de obra, × multiplicador
      haceCuentas:((mat+luz)*1.10+n('machineCost')/lifeHours*hours+labor)*markup,
    };
  }
  root.Calc3D={calculate3D,references,MARGINS,DEFAULT_MULT,ROUND_TO};
  root.calculate3D=calculate3D;
  if(typeof module!=='undefined')module.exports=root.Calc3D;
})(typeof globalThis!=='undefined'?globalThis:this);
