# Calculadora 3D: fórmula y comparación

La fórmula está en `calc-core.js` y sus pruebas en `calc.test.cjs`.

**Costo** = material + electricidad + desgaste + fallas + mano de obra + extras

- **Material:** gramos ÷ 1000 × precio del kg.
- **Electricidad:** watts ÷ 1000 × horas × precio del kWh.
- **Desgaste:** $/h × horas. La referencia es costo de la impresora × 1,20 ÷ 3.000 h; el 20 % extra cubre repuestos y mantenimiento. Se puede editar.
- **Fallas:** % sobre material + luz + desgaste. Representa las impresiones que salen mal y se repiten. No se aplica a la mano de obra ni a los extras.
- **Mano de obra:** $/h × horas de trabajo.
- **Extras:** monto fijo (insumos, pintura, envío).

**Precio sugerido por unidad** = costo ÷ cantidad × multiplicador, redondeado hacia arriba a $100.

## Qué cambió

| Antes | Ahora | Por qué |
|---|---|---|
| Multiplicador estándar x4 (opciones x2 a x5) | Estándar x2 (opciones x1,5, x2, x2,5, x3, x4) | Las calculadoras y guías recomiendan x1,5 a x2 para venta directa. x4 duplicaba el precio de mercado. |
| "Margen de error" sobre todo el costo | "Tasa de fallas" solo sobre lo impreso | Así lo hacen Prusa y Hacé Cuentas: la mano de obra y los extras no se repiten cuando una impresión falla. |
| Precio con centavos | Redondeado a $100 por unidad | Precio de venta presentable. |
| Guardar como producto guardaba el costo y el precio de toda la tanda | Guarda costo y precio por unidad | Un producto es una pieza. |

Si ya tenías un multiplicador guardado (por ejemplo x2), se conserva. No se recalculan productos, presupuestos ni ventas ya guardados.

## Comparación con otras calculadoras (x2 en todas)

Valores usados: PLA a $25.000/kg, luz a $50/kWh, impresora de 220 W y $855.250, fallas 5 %, sin mano de obra ni extras.

| Pieza | Costo | Antes (x4) | **Ahora (x2)** | Snapmaker / All3DP | Hacé Cuentas (AR) | Omni |
|---|---|---|---|---|---|---|
| Chica: 15 g, 45 min | $672 | $2.687 | **$1.400** | $1.194 | $1.271 | $750 |
| Mediana: 80 g, 4 h | $3.583 | $14.332 | **$7.200** | $6.369 | $6.777 | $4.000 |
| Grande: 300 g, 14 h | $13.066 | $52.262 | **$26.200** | $23.290 | $24.821 | $15.000 |

La calculadora nueva queda entre un 6 % y un 17 % por encima de Snapmaker y Hacé Cuentas, por las fallas, el 20 % de mantenimiento y el redondeo. Omni da menos porque no cuenta la luz ni el desgaste de la máquina.

Fuentes:
- [Prusa: calculadora de precio](https://blog.prusa3d.com/es/calculadora-precio-impresion-3d_38905/)
- [Prusa: cómo calcular los costes](https://blog.prusa3d.com/es/como-calcular-los-costes-de-impresion_38650/)
- [Snapmaker](https://www.snapmaker.com/blog/how-to-calculate-your-3d-printing-costs/)
- [Flashforge](https://www.flashforge.com/blogs/news/3d-printing-cost-calculator-guide)
- [Omni Calculator](https://www.omnicalculator.com/es/otros/calculadora-de-costes-de-impresion-3d)
- [All3DP](https://all3dp.com/2/3d-printing-cost-calculator/)
- [Hacé Cuentas](https://hacecuentas.com/calculadora-costo-impresion-3d-pieza)
