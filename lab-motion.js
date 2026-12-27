(() => {
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches)return;
  function temporary(el,cls){
    el.className=cls;const remove=()=>el.remove();
    el.addEventListener('animationend',remove,{once:true});
    setTimeout(remove,1100);
  }
  document.addEventListener('pointerdown',e=>{
    const b=e.target.closest('button,.experiment-card,.text-link');if(!b||b.disabled)return;
    if(getComputedStyle(b).position==='static')b.style.position='relative';
    const r=b.getBoundingClientRect(),wave=document.createElement('span');
    wave.style.left=(e.clientX-r.left)+'px';wave.style.top=(e.clientY-r.top)+'px';
    wave.setAttribute('aria-hidden','true');temporary(wave,'motion-ripple');b.append(wave);
  },{passive:true});
  document.addEventListener('click',e=>{
    const b=e.target.closest('.equipment-menu-actions button,#beginBasic,#runButton,#runPrimary');
    if(!b||b.disabled)return;
    const scene=document.querySelector('.lab-scene,.viewport');if(!scene)return;
    scene.querySelectorAll('.motion-bench-flash').forEach(n=>n.remove());
    const flash=document.createElement('span');flash.setAttribute('aria-hidden','true');
    temporary(flash,'motion-bench-flash');scene.append(flash);
  });
  const result=document.querySelector('#resultLabel'),box=document.querySelector('#resultBox');
  if(result&&box)new MutationObserver(()=>{
    box.animate?.([{opacity:.45,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],
      {duration:420,easing:'cubic-bezier(.2,.75,.22,1)'});
  }).observe(result,{childList:true,characterData:true,subtree:true});
})();
