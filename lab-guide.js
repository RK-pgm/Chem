// A quiet, contextual guide shared by every bench.
window.LabGuide=(()=>{
  let card=null,key='';
  function clear(){
    card?.remove();card=null;key='';
    document.querySelectorAll('.guide-target').forEach(el=>el.classList.remove('guide-target'));
    window.Lab3D?.setGuide?.([]);window.OpticsScene?.setGuide?.([]);
  }
  function set({host,step='',title='',text='',ids=[],waiting=false}){
    const signature=JSON.stringify([host,step,title,text,ids,waiting]);
    if(signature===key&&card?.isConnected)return;
    clear();key=signature;
    const root=document.querySelector(host);if(!root)return;
    card=document.createElement('aside');card.className='lab-guide'+(waiting?' guide-waiting':'');
    card.setAttribute('aria-live','polite');
    const badge=document.createElement('span');badge.className='guide-badge';badge.textContent=step||'คำแนะนำ';
    const copy=document.createElement('div'),heading=document.createElement('strong'),body=document.createElement('p');
    heading.textContent=title;body.textContent=text;copy.append(heading,body);card.append(badge,copy);
    root.prepend(card);
    for(const id of ids){
      const escaped=window.CSS?.escape?window.CSS.escape(id):id;
      document.querySelectorAll('.scene-label[data-object="'+escaped+'"],.mobile-object[data-object="'+escaped+'"],'+
        '#equipmentList [data-tool="'+escaped+'"],#toolList [data-id="'+escaped+'"]').forEach(el=>el.classList.add('guide-target'));
    }
    window.Lab3D?.setGuide?.(ids);window.OpticsScene?.setGuide?.(ids);
  }
  return {set,clear};
})();
