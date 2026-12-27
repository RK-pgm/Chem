// Contextual controls shared by the laboratory scenes.
window.EquipmentMenu=(()=>{
  let panel=null,returnFocus=null;
  function close(restore=false){
    if(panel){panel.remove();panel=null;}
    if(restore)returnFocus?.focus?.();
  }
  function open(scene,title,description,actions=[],source=null){
    close();const host=typeof scene==='string'?document.querySelector(scene):scene;
    if(!host)return;
    returnFocus=source;
    panel=document.createElement('section');panel.className='equipment-menu';
    panel.setAttribute('aria-label','การกระทำของ '+title);
    const head=document.createElement('div');head.className='equipment-menu-head';
    const heading=document.createElement('strong');heading.textContent=title;
    const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='×';dismiss.setAttribute('aria-label','ปิดเมนูอุปกรณ์');
    dismiss.onclick=()=>close(true);head.append(heading,dismiss);panel.append(head);
    if(description){const p=document.createElement('p');p.textContent=description;panel.append(p);}
    const list=document.createElement('div');list.className='equipment-menu-actions';
    const feedback=document.createElement('p');feedback.className='equipment-menu-feedback';feedback.setAttribute('role','status');feedback.hidden=true;
    for(const a of actions){
      const b=document.createElement('button');b.type='button';b.textContent=a.label;
      b.disabled=!!a.disabled;b.onclick=()=>{
        if(a.observe){feedback.textContent=typeof a.observe==='function'?a.observe():a.observe;feedback.hidden=false;return;}
        close();a.run?.();
      };list.append(b);
    }
    if(actions.length)panel.append(list,feedback);
    host.insertAdjacentElement('afterend',panel);
    if(matchMedia('(max-width:760px)').matches)panel.scrollIntoView({block:'nearest',behavior:'auto'});
  }
  function fromList(scene,title,description,list,source){
    const actions=[...list.querySelectorAll('button')].map(b=>({
      label:(b.querySelector('b')?.textContent||b.textContent).trim(),
      disabled:b.disabled,run:()=>b.click()
    }));
    open(scene,title,description,actions,source);
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel)close(true);});
  return {open,close,fromList};
})();
