(() => {
  const mode=new URLSearchParams(location.search).get('experiment')||'litmus';
  const dissolve=mode==='solubility',diffuse=mode==='diffusion',body=document.body;
  const card=document.createElement('section');card.className='setup-card';
  const volumes=dissolve||diffuse?[50,100,150]:[10,20,30];
  const options=(values,unit,selected)=>values.map(v=>'<option value="'+v+'" '+(v===selected?'selected':'')+'>'+v+' '+unit+'</option>').join('');
  card.innerHTML='<h2>ตั้งปริมาณก่อนเริ่ม</h2><p>เลือกปริมาณ แล้วกดเริ่มเพื่อใช้อุปกรณ์บนโต๊ะ</p><div class="setup-fields">'+
    '<label>'+(dissolve||diffuse?'ปริมาณน้ำ':'ปริมาณสารตัวอย่าง')+'<select id="setupVolume">'+options(volumes,'mL',volumes[1])+'</select></label>'+
    (dissolve?'<label>มวลสาร<select id="setupMass">'+options([1,2,3],'g',2)+'</select></label>':
      '<label>จำนวนหยด<select id="setupDrops">'+options([1,2,3],'หยด',1)+'</select></label>')+
    '<button type="button" id="beginBasic">เริ่มการทดลอง</button></div>';
  document.querySelector('.main-grid').before(card);
  let started=false;body.classList.add('workflow-setup');
  function begin(){
    const value=id=>+document.querySelector('#'+id)?.value||1;
    window.Lab3D?.setAmounts?.({volume:value('setupVolume'),mass:dissolve?value('setupMass'):2,drops:dissolve?1:value('setupDrops')});
    started=true;body.classList.remove('workflow-setup');body.classList.add('workflow-active');card.hidden=true;
    document.querySelector('#scenePrompt').textContent='เลือกอุปกรณ์เพื่อดูการกระทำ';
    window.refreshLabGuide?.();
  }
  card.querySelector('button').onclick=begin;
  function reset(){
    started=false;window.EquipmentMenu.close();window.LabGuide?.clear();body.classList.remove('workflow-active');body.classList.add('workflow-setup');card.hidden=false;
  }
  document.querySelector('#resetButton').addEventListener('click',reset);
  document.addEventListener('click',e=>{
    const source=e.target.closest('.object');if(!source||!started)return;
    const title=document.querySelector('#actionTitle').textContent;
    const desc=document.querySelector('#actionCopy').textContent;
    const list=document.querySelector('#actionList');
    const allowed={acid:['test','lift'],base:['test','lift'],paper:['pick-paper','acid','base'],
      dropper:['acid','base'],rack:['lift']};
    const buttons=[...list.querySelectorAll('button')].filter(b=>!b.dataset.action||allowed[source.dataset.object]?.includes(b.dataset.action));
    window.EquipmentMenu.open('.lab-scene',title,desc,buttons.map(b=>({
      label:(b.querySelector('b')?.textContent||b.textContent).trim(),disabled:b.disabled,run:()=>b.click()
    })),source);
  });
  window.LabGuide?.clear();
})();
