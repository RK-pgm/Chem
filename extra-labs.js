(() => {
  const mode=new URLSearchParams(location.search).get('experiment');
  if(!['solubility','diffusion'].includes(mode)) return;
  const dissolve=mode==='solubility', $=s=>document.querySelector(s);
  const names=dissolve
    ? {acid:'เกลือ',base:'ทราย',paper:'แก้วน้ำ',dropper:'แท่งคน'}
    : {acid:'สีแดง',base:'สีน้ำเงิน',paper:'แก้วน้ำ',dropper:'หลอดหยด'};
  const title=dissolve?'การละลายของสารในน้ำ':'การแพร่ของสีในน้ำ';
  let selected=null, sample=null, stirred=false, dye=null, stage=0, busy=false;
  const seen=new Set();
  function guide(){
    let id=null,title='',text='';
    if(busy){title='สังเกตการเคลื่อนไหว';text='รอให้ขั้นตอนบนโต๊ะเสร็จ ผลจะอัปเดตให้อัตโนมัติ'}
    else if(dissolve){
      if(!sample){id=!seen.has('acid')?'acid':'base';title=names[id];text='แตะสารที่มีขอบทอง แล้วเลือกเทลงในน้ำ'}
      else if(!stirred){id='dropper';title=names.dropper;text='แตะแท่งคน แล้วเลือกคนสารในน้ำ'}
      else if(seen.size<2){id='paper';title=names.paper;text='เลือกเปลี่ยนน้ำใหม่เพื่อเปรียบเทียบสารอีกชนิด'}
      else{title='เปรียบเทียบผลแล้ว';text='ดูบันทึกการละลาย หรือเริ่มใหม่เพื่อเปลี่ยนปริมาณ'}
    }else{
      if(!dye){id=!seen.has('acid')?'acid':'base';title=names[id];text='แตะสีที่มีขอบทอง แล้วเลือกหยดลงในน้ำ'}
      else if(stage<3){id='paper';title=names.paper;text='แตะแก้วน้ำ แล้วเลือกรอสังเกตการแพร่'}
      else if(seen.size<2){id='paper';title=names.paper;text='เปลี่ยนน้ำใหม่เพื่อเปรียบเทียบกับอีกสี'}
      else{title='เปรียบเทียบผลแล้ว';text='ดูการกระจายสีในบันทึกการทดลอง'}
    }
    window.LabGuide?.set({host:'.lab-panel',step:busy?'กำลังทดลอง':'คำแนะนำ',title,text,ids:id?[id]:[],waiting:busy});
  }
  window.refreshLabGuide=guide;
  const entries=[];
  const list=$('#actionList'), titleEl=$('#actionTitle'), copy=$('#actionCopy');
  document.title=title+' — Chemistry Lab';
  $('#experimentEyebrow').textContent=dissolve?'การทดลองที่ 03 · สารละลาย':'การทดลองที่ 04 · การแพร่';
  $('#experimentTitle').textContent=title;
  $('#experimentIntro').textContent=dissolve
    ?'เทสารลงในน้ำแล้วคน เพื่อเปรียบเทียบสิ่งที่เกิดขึ้นกับเกลือและทราย'
    :'หยดสีลงในน้ำ แล้วสังเกตการกระจายตัวเมื่อเวลาผ่านไป';
  $('#experimentNote').innerHTML=dissolve
    ?'<b>ข้อควรรู้</b> เกลือละลายในน้ำได้ในปริมาณจำกัด ส่วนทรายส่วนใหญ่ไม่ละลายในน้ำ'
    :'<b>ข้อควรรู้</b> สีแพร่จากบริเวณที่มีความเข้มข้นสูงไปยังบริเวณที่มีความเข้มข้นต่ำ เวลาในภาพเป็นการย่อเวลาเพื่อสังเกต';
  $('#footerId').textContent=dissolve?'CHEM / 03':'CHEM / 04';
  $('#helpDialog .dialog-note').textContent='เลือกอุปกรณ์และทำตามขั้นตอนในแผงด้านข้าง';
  $('.scene-label[data-object="rack"]').hidden=true;
  $('.mobile-object[data-object="rack"]').hidden=true;
  for(const [id,name] of Object.entries(names)){
    $('.scene-label[data-object="'+id+'"]').textContent=name;
    $('.mobile-object[data-object="'+id+'"]').textContent=name;
  }
  $('#phReference').hidden=true;
  function prompt(text){$('#scenePrompt').innerHTML='<span class="prompt-dot"></span> '+text;}
  function select(id){
    if(busy || !names[id]) return;
    selected=id; window.Lab3D?.select(id);
    document.querySelectorAll('.scene-label, .mobile-object').forEach(el=>el.classList.toggle('selected',el.dataset.object===id));
    prompt('เลือกแล้ว: '+names[id]); render();guide();
  }
  function button(title,sub,fn){return {title,sub,fn};}
  function render(){
    const actions=[];
    titleEl.textContent=selected?names[selected]:'เตรียมอุปกรณ์';
    copy.textContent=dissolve?'เลือกเกลือหรือทรายเพื่อเทลงในแก้วน้ำ':'เลือกสีแล้วใช้หลอดหยดลงในแก้วน้ำ';
    if(dissolve){
      if(selected==='acid'||selected==='base'){
        copy.textContent='เท'+names[selected]+'ลงในน้ำเพื่อสังเกตการเปลี่ยนแปลง';
        if(!sample) actions.push(button('เท'+names[selected]+'ลงในน้ำ','ดูสารตกลงในแก้ว',()=>run('pour',selected)));
      } else if(selected==='dropper'&&sample){
        actions.push(button('คนสารในน้ำ','ใช้แท่งคนเพื่อดูการละลาย',()=>run('stir')));
      } else if(selected==='paper'&&sample){
        actions.push(button('เปลี่ยนน้ำใหม่','เตรียมทดสอบสารอีกชนิด',fresh));
      }
    } else {
      if(!dye&&(selected==='acid'||selected==='base')){
        actions.push(button('หยด'+names[selected]+'ลงในน้ำ','ดูสีเริ่มแพร่ในแก้ว',()=>run('dye',selected)));
      } else if(!dye&&selected==='dropper'){
        for(const id of ['acid','base']) actions.push(button('ใช้หลอดหยดกับ'+names[id],'นำสีลงในน้ำ',()=>run('dye',id)));
      } else if(dye&&selected==='paper'){
        copy.textContent='สังเกตขอบเขตของสีเมื่อเวลาผ่านไป';
        if(stage<3) actions.push(button('รอสังเกตการแพร่','ดูสีค่อย ๆ กระจายออก',()=>run('wait')));
        actions.push(button('เปลี่ยนน้ำใหม่','ทดลองเปรียบเทียบสีอีกสี',fresh));
      }
    }
    if(!actions.length)copy.textContent='เลือกอุปกรณ์ที่เกี่ยวข้องกับขั้นตอนถัดไปบนโต๊ะ';
    $('#stepNumber').textContent=String(dissolve?(stirred?3:sample?2:1):(dye?Math.min(stage+2,4):1)).padStart(2,'0');
    list.innerHTML=actions.map((a,i)=>'<button class="action-option" data-i="'+i+'"><span class="action-index">0'+(i+1)+'</span><span><b>'+a.title+'</b><small>'+a.sub+'</small></span><span class="action-arrow">↗</span></button>').join('');
    list.querySelectorAll('[data-i]').forEach((el,i)=>el.addEventListener('click',actions[i].fn));
  }
  function result(label,status,body){
    $('#resultLabel').textContent=label;$('#resultState').textContent=status;$('#resultBody').textContent=body;
    $('#resultState').removeAttribute('style');$('#resultBox').removeAttribute('style');
  }
  function record(label,detail){
    entries.unshift({label,detail});
    $('#logCount').textContent=entries.length+' รายการ';
    $('#experimentLog').innerHTML=entries.map((e,i)=>'<li class="log-entry"><span class="log-n">'+String(i+1).padStart(2,'0')+'</span><span>'+e.label+'<small>'+e.detail+'</small></span></li>').join('');
  }
  function progress(){
    $('#sceneCount').textContent=dissolve?(sample?(stirred?'คนแล้ว':'เทสารแล้ว'):'รอเลือกสาร'):(dye?'สังเกต '+stage+' / 3':'รอหยดสี');
  }
  async function run(action,id){
    if(busy || !window.Lab3D) return;
    busy=true;
    guide();
    window.Lab3D.focusMobile?.('labScene');
    if(id){selected=id;window.Lab3D.select(id);document.querySelectorAll('.scene-label, .mobile-object').forEach(el=>el.classList.toggle('selected',el.dataset.object===id));}
    titleEl.textContent='กำลังทดลอง';copy.textContent='สังเกตการเคลื่อนไหวบนโต๊ะทดลอง';
    list.querySelectorAll('button').forEach(el=>el.disabled=true);
    const ok=await window.Lab3D.extraAction(action,id);
    if(!ok){busy=false;return;}
    if(action==='pour'){
      sample=id;stirred=false;
      result('หลังเทสาร','รอคน',id==='acid'?'เม็ดเกลือเริ่มสัมผัสน้ำ ลองคนเพื่อสังเกตการละลาย':'เม็ดทรายตกลงสู่ก้นแก้ว ลองคนแล้วสังเกตอีกครั้ง');
    } else if(action==='stir'){
      stirred=true;seen.add(sample);
      const detail=sample==='acid'?'เม็ดเกลือละลายในน้ำจนมองไม่เห็นในตัวอย่างนี้':'ทรายยังเป็นเม็ดและค่อย ๆ ตกลงก้นแก้ว';
      result('หลังคนสาร',sample==='acid'?'ละลาย':'ไม่ละลาย',detail);record(names[sample],detail);
    } else if(action==='dye'){
      dye=id;stage=0;result('หลังหยดสี','เริ่มแพร่','สีเริ่มกระจายจากจุดที่หยด กดรอสังเกตเพื่อดูเวลาที่ผ่านไป');
      record(names[id],'หยดสีลงในน้ำ');
    } else if(action==='wait'){
      stage=Math.min(3,stage+1);
      result('การแพร่ของสี',stage===3?'กระจายทั่วขึ้น':'กำลังแพร่',stage===3?'สีมีการกระจายทั่วน้ำมากขึ้นเมื่อเวลาผ่านไป':'บริเวณที่มีสีขยายกว้างขึ้น');
      if(stage===3){seen.add(dye);record(names[dye],'สีแพร่กระจายมากขึ้น');}
    }
    busy=false;progress();prompt('ทดลองแล้ว · '+(dissolve?names[sample]:names[dye]));render();guide();
    window.Lab3D.focusMobile?.('resultBox');
  }
  function fresh(){
    if(busy) return;
    window.Lab3D?.reset();sample=null;stirred=false;dye=null;stage=0;
    select('paper');result('ผลที่สังเกตได้','รอการทดลอง','แก้วน้ำพร้อมทดสอบตัวอย่างใหม่');progress();guide();
  }
  document.querySelectorAll('.scene-label, .mobile-object').forEach(el=>el.addEventListener('click',()=>select(el.dataset.object)));
  $('#resetButton').addEventListener('click',()=>{
    window.Lab3D?.reset();busy=false;selected=null;sample=null;stirred=false;dye=null;stage=0;entries.length=0;seen.clear();
    document.querySelectorAll('.scene-label, .mobile-object').forEach(el=>el.classList.remove('selected'));
    $('#logCount').textContent='0 รายการ';$('#experimentLog').innerHTML='<li class="empty-log">ยังไม่มีการบันทึก<br><span>เริ่มจากเลือกอุปกรณ์บนโต๊ะ</span></li>';
    result('ผลที่สังเกตได้','รอการทดลอง','ผลการทดลองจะปรากฏที่นี่');prompt('เลือกอุปกรณ์เพื่อเริ่มทดลอง');progress();render();guide();
  });
  $('#helpButton').addEventListener('click',()=>$('#helpDialog').showModal());
  $('#helpDialog').addEventListener('click',e=>{if(e.target===$('#helpDialog')) $('#helpDialog').close();});
  progress();render();guide();
})();
