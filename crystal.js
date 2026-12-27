(() => {
  'use strict';
  const $=s=>document.querySelector(s), M=window.CrystalModel||globalThis.CrystalModel;
  const tools={
    scale:['เครื่องชั่ง','ชั่งมวลน้ำตาลให้ตรงกับค่าที่กำหนด มวลนี้เป็นปริมาณเริ่มต้นก่อนกรอง'],
    cylinder:['กระบอกตวง','ตวงน้ำสำหรับเตรียมสารละลาย แบบจำลองใช้มวลน้ำเป็นกรัมในการคำนวณ'],
    hotplate:['เตาให้ความร้อน','เพิ่มอุณหภูมิสารละลายจนถึงค่าที่เลือก เพื่อให้น้ำตาลละลายได้มากขึ้น'],
    thermometer:['เทอร์มอมิเตอร์','แสดงอุณหภูมิสารละลายระหว่างให้ความร้อนและทำให้เย็น'],
    stirrer:['เครื่องกวน','การกวนช่วยให้สารผสมสม่ำเสมอ และอาจเปลี่ยนจำนวนจุดเริ่มผลึกในแบบจำลอง'],
    filter:['ชุดกรอง','แยกน้ำตาลที่ยังไม่ละลายออกก่อนนำสารละลายไปทำให้เย็น'],
    bath:['อ่างทำความเย็น','ลดอุณหภูมิของสารละลายตามอัตราที่เลือก ความเร็วมีผลต่อจำนวนผลึกที่เริ่มเกิด'],
    tray:['จานตกผลึก','รองรับสารละลายขณะบ่มผลึก สังเกตจำนวนและขนาดของผลึกที่เติบโต'],
    seed:['ผลึกตั้งต้น','ผลึกเล็ก ๆ ช่วยเป็นจุดเริ่มการเติบโต เมื่อสารละลายมีความอิ่มตัวยิ่งยวด']
  };
  const fields=['water','sugar','hot','target','rate','stir','seed','grow'];
  const steps=['heating','filtering','cooling','growing'];
  const stepNames=['ให้ความร้อน','กรอง','ทำให้เย็น','บ่มผลึก'];
  const next={heating:'hotReady',filtering:'filtered',cooling:'cooled',growing:'complete'};
  const readyAction={prepare:['heating','เริ่มให้ความร้อน'],hotReady:['filtering','เริ่มกรองสารละลาย'],
    filtered:['cooling','เริ่มทำให้เย็น'],cooled:['growing','เริ่มบ่มผลึก'],complete:[null,'ทดลองรอบใหม่']};
  const descriptions={
    prepare:'ตั้งค่าตัวแปรก่อนเริ่มทดลอง แล้วกดเริ่มให้ความร้อน',
    heating:'สารละลายกำลังร้อนขึ้น น้ำตาลค่อย ๆ ละลายตามอุณหภูมิ',
    hotReady:'ถึงอุณหภูมิที่ตั้งไว้แล้ว พร้อมกรองส่วนที่ยังไม่ละลาย',
    filtering:'กำลังแยกน้ำตาลที่ยังไม่ละลายออกจากสารละลาย',
    filtered:'สารละลายผ่านการกรองแล้ว เตรียมลดอุณหภูมิ',
    cooling:'สารละลายกำลังเย็นลงตามอัตราที่เลือก',
    cooled:'ถึงอุณหภูมิปลายทางแล้ว เริ่มบ่มเพื่อสังเกตผลึก',
    growing:'กำลังบ่มผลึก ปริมาณและขนาดจะเปลี่ยนตามเวลา',
    complete:'สิ้นสุดเวลาบ่ม ดูผลลัพธ์และเปรียบเทียบกับเงื่อนไขที่ตั้งไว้'
  };
  let phase='prepare',running=false,started=false,elapsed=0,total=0,config=null,last=0,frame=0,lastPaint=0;
  let events=[],selected=null,prepared=new Set();
  function guide(){
    const targets={prepare:!prepared.has('scale')?['scale']:!prepared.has('cylinder')?['cylinder']:['hotplate'],hotReady:['filter'],filtered:['bath'],
      cooled:config?.seed?['tray','seed']:['tray'],heating:['hotplate'],filtering:['filter'],cooling:['bath'],growing:['tray']};
    const ids=started?(targets[phase]||[]):[];
    const active=steps.includes(phase);
    let title='',text='';
    if(!started){title='ตั้งปริมาณและเงื่อนไข';text='เลือกมวลน้ำ น้ำตาล และอุณหภูมิ แล้วกดเริ่มการทดลอง'}
    else if(phase==='complete'){title='ดูผลการตกผลึก';text='เปรียบเทียบปริมาณผลึกกับกราฟ หรือเริ่มรอบใหม่ด้วยเงื่อนไขอื่น'}
    else if(active&&running){title='กำลัง'+({heating:'ให้ความร้อน',filtering:'กรอง',cooling:'ทำให้เย็น',growing:'บ่มผลึก'})[phase];
      text='สังเกตการเคลื่อนไหวและรอให้ขั้นตอนเสร็จ แตะอุปกรณ์ที่มีขอบทองเพื่อหยุดหรือข้ามเวลาได้'}
    else {title=phase==='cooled'?'จานตกผลึก':tools[ids[0]]?.[0]||'เลือกอุปกรณ์';
      text=active?'แตะอุปกรณ์ที่มีขอบทองเพื่อเดินเวลาต่อ':
        phase==='cooled'&&config.seed?'แตะจานตกผลึกหรือผลึกตั้งต้นเพื่อเริ่มบ่ม':'แตะอุปกรณ์ที่มีขอบทอง แล้วเลือกการกระทำ'}
    window.LabGuide?.set({host:'.crystal-stage',step:active&&running?'กำลังทดลอง':started?'ขั้นถัดไป':'เตรียมตัว',
      title,text,ids,waiting:active&&running});
  }
  const fmt=(n,d=1)=>Number(n).toLocaleString('th-TH',{maximumFractionDigits:d});
  function read(){
    return {water:+$('#water').value,sugar:+$('#sugar').value,hot:+$('#hot').value,target:+$('#target').value,
      rate:$('#rate').value,stir:$('#stir').value==='yes',seed:$('#seed').checked,grow:+$('#grow').value};
  }
  function outputs(){
    const c=read();
    for(const [id,value,unit] of [['water',c.water,'g'],['sugar',c.sugar,'g'],['hot',c.hot,'°C'],['target',c.target,'°C']])
      $('#'+id+'Out').textContent=value+' '+unit;
  }
  function duration(){return config&&steps.includes(phase)?M.plan(config).durations[phase]:0;}
  function fraction(){return duration()?Math.min(1,elapsed/duration()):0;}
  function event(text){events.push({time:total,text});}
  function stageIndex(){
    return ({prepare:0,heating:0,hotReady:1,filtering:1,filtered:2,cooling:2,cooled:3,growing:3,complete:4})[phase];
  }
  function chart(c,s){
    const x=t=>48+t*4.55, y=v=>209-(v-150)*.48;
    let svg='<g font-family="Segoe UI, sans-serif" font-size="11" fill="#627064">';
    for(const v of [150,200,250,300,350,400,450,500]){
      svg+='<path d="M48 '+y(v)+'H503" stroke="#d9dcd0" stroke-width="1"/><text x="40" y="'+(y(v)+4)+'" text-anchor="end">'+v+'</text>';
    }
    for(const t of [0,20,40,60,80,100])
      svg+='<text x="'+x(t)+'" y="228" text-anchor="middle">'+t+'</text>';
    svg+='<path d="M48 23V209H503" fill="none" stroke="#82917d"/><text x="503" y="245" text-anchor="end">°C</text>';
    const path=Array.from({length:101},(_,t)=>(t?'L':'M')+x(t).toFixed(1)+' '+y(M.solubility(t)).toFixed(1)).join(' ');
    svg+='<path d="'+path+'" fill="none" stroke="#3f624b" stroke-width="2.5"/>';
    if(phase!=='prepare'){
      const v=s.dissolved/c.water*100, cx=x(s.temperature), cy=Math.max(23,Math.min(209,y(v)));
      svg+='<path d="M'+cx+' 209V'+cy+'" stroke="#b47739" stroke-dasharray="4 4"/><circle cx="'+cx+'" cy="'+cy+'" r="5.5" fill="#b47739" stroke="#faf8f1" stroke-width="2"/>';
    }
    $('#solubilityChart').innerHTML=svg+'</g>';
  }
  function render(){
    document.body.classList.toggle('motion-running',running);
    document.body.classList.toggle('analysis-complete',phase==='complete');
    const c=config||read(), f=fraction(), s=M.snapshot(c,phase,f), index=stageIndex();
    const visualProgress=['hotReady','filtered','cooled','complete'].includes(phase)?1:f;
    window.Lab3D?.updateCrystal?.({phase,running,prepared:[...prepared],temperature:s.temperature,progress:visualProgress,water:c.water,
      filtered:s.filtered,count:s.count,size:s.size,seed:c.seed,stir:c.stir});
    $('#metricTemp').textContent=fmt(s.temperature)+' °C';
    $('#metricDissolved').textContent=phase==='prepare'?'—':fmt(s.dissolved)+' g';
    $('#metricMass').textContent=fmt(s.mass)+' g';
    $('#metricKind').textContent=phase==='complete'?s.kind:'รอผล';
    $('#phaseTrack').innerHTML=stepNames.map((n,i)=>'<span class="'+(i<index?'done':i===index?'current':'')+'">'+n+'</span>').join('');
    const prompts={prepare:!prepared.has('scale')?'เลือกเครื่องชั่งเพื่อชั่งน้ำตาล':
      !prepared.has('cylinder')?'เลือกกระบอกตวงเพื่อตวงน้ำ':'เลือกเตาให้ความร้อนเพื่อเริ่ม',
      hotReady:'เลือกชุดกรองเพื่อกรองสารละลาย',
      filtered:'เลือกอ่างทำความเย็นเพื่อเริ่มลดอุณหภูมิ',cooled:'เลือกจานตกผลึกหรือผลึกตั้งต้นเพื่อเริ่มบ่ม'};
    $('#phaseDescription').textContent=started&&prompts[phase]?prompts[phase]:descriptions[phase];
    $('#progressFill').style.width=(f*100)+'%';
    $('#phasePercent').textContent=Math.round(f*100)+'%';
    $('#phaseTime').textContent='เวลารวม '+fmt(total,1)+' นาที';
    const active=steps.includes(phase), button=$('#runButton');
    button.textContent=!started?'เริ่มการทดลอง':phase==='complete'?'ทดลองรอบใหม่':active?(running?'หยุดชั่วคราว':'เดินเวลาต่อ'):readyAction[phase][1];
    button.hidden=started&&phase!=='complete';
    $('#skipButton').disabled=!active;
    $('#settingsForm').querySelectorAll('input,select').forEach(el=>el.disabled=started);
    $('#settingsState').textContent=started?'กำลังใช้ค่าเหล่านี้':'แก้ไขได้';
    document.querySelectorAll('#equipmentList button').forEach(el=>el.disabled=!started);
    $('#skipButton').hidden=started;
    $('#exportButton').disabled=phase!=='complete';
    if(phase==='complete'){
      let text=s.kind+' · ผลึกประมาณ '+fmt(s.mass)+' g จากน้ำตาลที่ละลายหลังกรอง '+fmt(M.plan(c).dissolved)+' g';
      if(s.excess<.5) text+=' สารละลายปลายทางไม่เกินจุดอิ่มตัว';
      else if(s.mass<.5) text+=' เวลาบ่มอาจยังไม่พอให้เกิดจุดเริ่มผลึก';
      else text+=c.rate==='fast'?' การเย็นเร็วทำให้เกิดจุดเริ่มผลึกจำนวนมาก':' อัตราเย็นและเวลาบ่มมีผลต่อขนาดผลึก';
      const residue=M.plan(c).residue;
      if(residue>.5) text+=' มีน้ำตาลที่ไม่ละลายถูกกรองออก '+fmt(residue)+' g';
      $('#outcome').textContent=text;
    } else if(phase==='prepare') $('#outcome').textContent=started?
      (!prepared.has('scale')?'เริ่มจากเครื่องชั่ง':!prepared.has('cylinder')?'ตวงน้ำด้วยกระบอกตวง':'เลือกเตาให้ความร้อนเพื่อเริ่ม'):'ตั้งค่าตัวแปรแล้วกดเริ่มการทดลอง';
    else $('#outcome').textContent=s.ratio>1&&['cooled','growing'].includes(phase)
      ?'สารละลายมีน้ำตาลมากกว่าปริมาณอิ่มตัวที่อุณหภูมินี้ กำลังรอการเกิดผลึก'
      :descriptions[phase];
    chart(c,s);guide();
  }
  function paintLog(){
    $('#eventLog').innerHTML=events.map(e=>'<li>'+fmt(e.time)+' นาที · '+e.text+'</li>').join('');
  }
  function finish(){
    const old=phase;phase=next[phase];running=false;elapsed=0;
    event(({heating:'ให้ความร้อนถึง '+config.hot+' °C',filtering:'กรองสารละลายแล้ว',
      cooling:'ทำให้เย็นถึง '+config.target+' °C',growing:'สิ้นสุดการบ่มผลึก'})[old]);
    paintLog();render();
  }
  function advance(now){
    if(!running) return;
    const dt=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
    // Keep short stages visible for at least two seconds at high playback speeds.
    const d=duration(), speed=Math.min(+$('#speed').value,d*60/2);
    const delta=Math.min(d-elapsed,dt*speed/60);
    elapsed+=delta;total+=delta;
    if(elapsed>=d-.00001){finish();return;}
    if(now-lastPaint>90){render();lastPaint=now;}
    frame=requestAnimationFrame(advance);
  }
  function resume(){
    running=true;last=performance.now();lastPaint=0;render();frame=requestAnimationFrame(advance);
  }
  function reset(){
    running=false;started=false;cancelAnimationFrame(frame);phase='prepare';elapsed=0;total=0;config=null;selected=null;prepared.clear();
    window.EquipmentMenu?.close();
    events=[{time:0,text:'เตรียมอุปกรณ์และกำหนดตัวแปร'}];paintLog();
    window.Lab3D?.reset();if(selected) window.Lab3D?.select(selected);
    outputs();render();
  }
  $('#runButton').addEventListener('click',()=>{
    if(phase==='complete'){reset();return;}
    if(!started){config=read();started=true;event('เริ่มการทดลอง');paintLog();render();return;}
    if(steps.includes(phase)){
      if(running){running=false;cancelAnimationFrame(frame);render();}
      else resume();
      return;
    }
    if(!config) config=read();
    phase=readyAction[phase][0];elapsed=0;event(descriptions[phase]);paintLog();resume();
  });
  $('#skipButton').addEventListener('click',()=>{
    if(!steps.includes(phase)) return;
    running=false;cancelAnimationFrame(frame);total+=duration()-elapsed;finish();
  });
  $('#resetExperiment').addEventListener('click',reset);
  $('#settingsForm').addEventListener('input',()=>{if(!started){outputs();render();}});
  $('#settingsForm').addEventListener('submit',e=>e.preventDefault());
  $('#showLabels').addEventListener('change',e=>$('#labScene').classList.toggle('labels-visible',e.target.checked));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&running){running=false;cancelAnimationFrame(frame);render();}
  });
  function selectTool(id){
    if(!tools[id]||!started) return;
    selected=id;window.Lab3D?.select(id);
    document.querySelectorAll('.scene-label').forEach(el=>el.classList.toggle('selected',el.dataset.object===id));
    document.querySelectorAll('#equipmentList button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.tool===id)));
    $('#equipmentTitle').textContent=tools[id][0];$('#equipmentDescription').textContent=tools[id][1];
    const actions=[], activeTool={heating:'hotplate',filtering:'filter',cooling:'bath',growing:'tray'}[phase];
    const nextTool={prepare:prepared.has('scale')&&prepared.has('cylinder')?'hotplate':null,
      hotReady:'filter',filtered:'bath',cooled:'tray'}[phase];
    if(phase==='prepare'&&['scale','cylinder'].includes(id)&&!prepared.has(id)){
      actions.push({label:id==='scale'?'ชั่งน้ำตาล':'ตวงน้ำ',run:()=>{
        prepared.add(id);event(id==='scale'?'ชั่งน้ำตาลแล้ว':'ตวงน้ำแล้ว');paintLog();
        window.Lab3D?.pulseTool?.(id);render();
      }});
    }
    if(id===nextTool||(phase==='cooled'&&id==='seed'&&config.seed))
      actions.push({label:phase==='cooled'&&id==='seed'?'เติมผลึกตั้งต้นและเริ่มบ่ม':readyAction[phase][1],run:()=>$('#runButton').click()});
    if(id===activeTool){
      actions.push({label:running?'หยุดชั่วคราว':'เดินเวลาต่อ',run:()=>$('#runButton').click()});
      actions.push({label:'ข้ามเวลารอ',run:()=>$('#skipButton').click()});
    }
    const readings={
      scale:()=> 'มวลน้ำตาลที่กำหนด '+fmt(config.sugar)+' g',
      cylinder:()=> 'มวลน้ำที่กำหนด '+fmt(config.water)+' g',
      hotplate:()=> 'อุณหภูมิปัจจุบัน '+$('#metricTemp').textContent+' · ตั้งไว้ '+config.hot+' °C',
      thermometer:()=> 'อุณหภูมิปัจจุบัน '+$('#metricTemp').textContent,
      stirrer:()=>config.stir?'ตั้งค่ากวนเบา ๆ':'ตั้งค่าไม่กวน',
      filter:()=>['filtered','cooling','cooled','growing','complete'].includes(phase)
        ?'น้ำตาลที่กรองออกประมาณ '+fmt(M.plan(config).residue)+' g':'ยังไม่เสร็จขั้นตอนกรอง',
      bath:()=> 'อุณหภูมิปลายทางที่ตั้งไว้ '+config.target+' °C',
      tray:()=> 'ผลึกที่เกิดขณะนี้ '+$('#metricMass').textContent,
      seed:()=>config.seed?'เลือกใช้ผลึกตั้งต้นในการทดลองนี้':'รอบนี้ไม่ได้เลือกใช้ผลึกตั้งต้น'
    };
    if(readings[id])actions.push({label:id==='thermometer'?'อ่านอุณหภูมิ':'ดูค่าของอุปกรณ์',observe:readings[id]});
    window.EquipmentMenu?.open('.crystal-stage .lab-scene',tools[id][0],
      tools[id][1],actions);
    guide();
  }
  $('#equipmentList').innerHTML=Object.entries(tools).map(([id,t])=>'<button type="button" data-tool="'+id+'" aria-pressed="false">'+t[0]+'</button>').join('');
  document.querySelectorAll('#equipmentList button').forEach(el=>el.addEventListener('click',()=>selectTool(el.dataset.tool)));
  document.querySelectorAll('.scene-label').forEach(el=>el.addEventListener('click',()=>selectTool(el.dataset.object)));
  $('#exportButton').addEventListener('click',()=>{
    if(phase!=='complete') return;
    const c=config,s=M.snapshot(c,'complete',1);
    const rows=[['น้ำ (g)',c.water],['น้ำตาลเริ่มต้น (g)',c.sugar],['อุณหภูมิร้อน (°C)',c.hot],
      ['อุณหภูมิปลายทาง (°C)',c.target],['อัตราเย็น',c.rate],['กวน',c.stir?'yes':'no'],
      ['ผลึกตั้งต้น',c.seed?'yes':'no'],['เวลาบ่ม (min)',c.grow],['น้ำตาลที่กรองออก (g)',M.plan(c).residue.toFixed(2)],
      ['ผลึก (g)',s.mass.toFixed(2)],['ลักษณะ',s.kind],['เวลารวม (min)',total.toFixed(2)]];
    const csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='crystal-results.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  reset();
})();
