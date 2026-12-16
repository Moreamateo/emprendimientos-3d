/* Números que cuentan hasta su valor (Estadísticas y totales). Solo cambia lo que se ve. */
(function(){
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const fmt=new Intl.NumberFormat('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
  function countUp(el){
    const node=[...el.childNodes].find(n=>n.nodeType===3 && /\d/.test(n.textContent));
    if(!node || el.dataset.counted)return;
    const m=node.textContent.match(/^(\s*[^\d-]*)(-?[\d.]+,\d{2})(.*)$/s);
    if(!m)return;
    el.dataset.counted='1';
    const target=Number(m[2].replace(/\./g,'').replace(',','.')),start=performance.now(),ms=900;
    const step=t=>{
      const p=Math.min(1,(t-start)/ms),e=1-Math.pow(1-p,3);
      node.textContent=m[1]+fmt.format(target*e)+m[3];
      if(p<1)requestAnimationFrame(step);else node.textContent=m[1]+m[2]+m[3];
    };
    requestAnimationFrame(step);
  }
  const scan=()=>document.querySelectorAll('#m .k').forEach(countUp);
  new MutationObserver(()=>requestAnimationFrame(scan)).observe(document.body,{childList:true,subtree:true});
})();
