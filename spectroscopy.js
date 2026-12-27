(() => {
  const $=s=>document.querySelector(s), M=window.SpectralModel;
  const tools={instrument:['เครื่องวัดการดูดกลืนแสง','ส่งแสงผ่านคิวเวตแล้ววัดแสงที่ผ่านออกมา ใช้สร้างค่าการดูดกลืนแสง'],pipette:['ไมโครปิเปต','ถ่ายของเหลวปริมาตรน้อยเพื่อเตรียมสารละลาย'],rack:['ชั้นวางมาตรฐาน','วางสารมาตรฐานหลายความเข้มข้นสำหรับสร้างกราฟ'],flask:['ขวดวัดปริมาตร','ใช้เตรียมสารละลายเจือจางที่ทราบปริมาตร'],cuvette:['คิวเวต','บรรจุตัวอย่างในทางเดินแสง ควรให้ผิวใสสะอาด'],standards:['ขวดสารมาตรฐาน','สารที่ทราบความเข้มข้นใช้หาความสัมพันธ์กับการดูดกลืนแสง'],timer:['ตัวจับเวลา','ใช้ติดตามช่วงเวลาที่ตัวอย่างพักให้ฟองและการไหลลดลง']};
  const stages=[['prepare','เตรียมสาร',5],['blank','ปรับศูนย์ด้วยสารเปล่า',4],['calibrate','วัดสารมาตรฐาน',12],['settle','พักตัวอย่าง',0],['measure','วัดตัวอย่าง',4]];
  const stageTools=[['pipette','flask'],['instrument','cuvette'],['standards','rack','instrument'],['timer'],['cuvette','instrument']];
  let index=-1,running=false,elapsed=0,total=0,last=0,frame=0,c=null,result=null,logs=[],painted=0;
  const fmt=(n,d=2)=>Number(n).toLocaleString('th-TH',{maximumFractionDigits:d});
  function read(){return {concentration:+$('#concentration').value,wavelength:+$('#wavelength').value,path:+$('#path').value,dilution:+$('#dilution').value,settle:+$('#settle').value,drift:+$('#drift').value,bubbles:$('#bubbles').checked};}
  function outputs(){const v=read();$('#concentrationOut').textContent=v.concentration+' mg/L';$('#wavelengthOut').textContent=v.wavelength+' nm';$('#driftOut').textContent=v.drift+' / 30';}
  function duration(){return index===3?c.settle:(stages[index]?.[2]||0);}
  function log(s){logs.push(fmt(total,1)+' วินาที · '+s);$('#log').innerHTML=logs.map(v=>'<li>'+v+'</li>').join('');}
  function guide(){
    const ids=index>=0&&index<5?stageTools[index]:[];
    let title='',text='';
    if(index<0){title='ตั้งค่าตัวอย่าง';text='เลือกความเข้มข้น ความยาวคลื่น และการเจือจาง แล้วกดเริ่มการทดลอง'}
    else if(index===5){title='ดูผลการวิเคราะห์';text='อ่านกราฟสอบเทียบและความเข้มข้นที่คำนวณได้ หรือเริ่มรอบใหม่'}
    else if(running){title='กำลัง'+stages[index][1];text='รอให้ขั้นตอนเสร็จ สังเกตการเคลื่อนไหว หรือแตะอุปกรณ์เพื่อหยุดหรือข้ามเวลา'}
    else {title=tools[ids[0]][0];text=elapsed>0?'แตะอุปกรณ์ที่มีขอบทองเพื่อเดินเวลาต่อ':
      'แตะอุปกรณ์ที่มีขอบทอง แล้วเลือก '+stages[index][1];}
    window.LabGuide?.set({host:'.bench',step:running?'กำลังทดลอง':index<0?'เตรียมตัว':index===5?'เสร็จแล้ว':'ขั้นถัดไป',
      title,text,ids,waiting:running});
  }
  function chart(){
    const x=v=>48+v*21,y=v=>218-v*115;
    let s='<g font-family="Segoe UI,sans-serif" font-size="11" fill="#627572">';
    for(let a=0;a<=1.5;a+=.5)s+='<path d="M48 '+y(a)+'H468" stroke="#dce3db"/><text x="39" y="'+(y(a)+4)+'" text-anchor="end">'+a.toFixed(1)+'</text>';
    for(let v=0;v<=20;v+=5)s+='<text x="'+x(v)+'" y="236" text-anchor="middle">'+v+'</text>';
    s+='<path d="M48 24V218H468" stroke="#70827b" fill="none"/><text x="468" y="253" text-anchor="end">mg/L</text><text x="10" y="15">A</text>';
    if(result&&index>=2){const count=index===2?Math.max(0,Math.min(5,Math.floor(elapsed/12*5))):5;
      const pts=result.std.slice(0,count);
      if(count===5)s+='<path d="M'+x(0)+' '+y(result.line.intercept)+'L'+x(20)+' '+y(result.line.intercept+20*result.line.slope)+'" stroke="#287866" stroke-width="2.5" fill="none"/>';
      for(const p of pts)s+='<circle cx="'+x(p.c)+'" cy="'+y(p.a)+'" r="4.5" fill="#b08b4d"/>';
    }
    $('#chart').innerHTML=s+'</g>';
  }
  function render(){
    document.body.classList.toggle('motion-running',running);
    document.body.classList.toggle('analysis-complete',index===5);
    const f=duration()?Math.min(1,elapsed/duration()):0,done=index===5;
    $('#steps').innerHTML=stages.map((s,i)=>'<span class="'+(i<index?'done':i===index?'active':'')+'">'+(i+1)+' '+s[1]+'</span>').join('');
    $('#status').textContent=done?'วัดเสร็จแล้ว ดูผลและกราฟด้านล่าง':index<0?'ตั้งค่าตัวแปรแล้วกดเริ่มการทดลอง':
      running?stages[index][1]+' · กำลังดำเนินการ':elapsed>0?stages[index][1]+' · หยุดชั่วคราว':'เลือกอุปกรณ์สำหรับขั้นตอน '+stages[index][1];
    $('#progressFill').style.width=(f*100)+'%';$('#percent').textContent=Math.round(f*100)+'%';$('#elapsed').textContent='เวลารวม '+fmt(total,1)+' วินาที';
    $('#runButton').textContent=done?'ทดลองรอบใหม่':'เริ่มการทดลอง';
    $('#runButton').hidden=index>=0&&!done;
    $('#skip').disabled=index<0||done;$('#skip').hidden=index>=0;$('#export').disabled=!done;
    document.querySelectorAll('#toolList button').forEach(b=>b.disabled=index<0);
    $('#settings').querySelectorAll('input,select').forEach(e=>e.disabled=index>=0);
    $('#lockState').textContent=index<0?'แก้ไขได้':'กำลังใช้ค่าเหล่านี้';
    const measured=done, calibrated=index>=3;
    $('#abs').textContent=measured?result.raw.toFixed(3):'—';$('#trans').textContent=measured?fmt(result.transmission,1)+'%':'—';
    $('#estimate').textContent=measured?fmt(result.estimate,1)+' mg/L':'—';$('#quality').textContent=measured?result.verdict:'รอผล';
    if(measured)$('#interpret').textContent='ความชัน '+fmt(result.line.slope,4)+' · R² '+fmt(result.line.r2,4)+' · คลาดเคลื่อน '+fmt(result.error,1)+'% เมื่อเทียบกับค่าที่กำหนด '+(result.verdict==='อยู่ในช่วงสอบเทียบ'?'ผลอยู่ในช่วงมาตรฐานของแบบจำลอง':'ควรปรับเงื่อนไขและวัดซ้ำ');
    else $('#interpret').textContent=calibrated?'สอบเทียบแล้ว กำลังเตรียมอ่านตัวอย่าง':'ดำเนินการวัดเพื่อดูผลและคำอธิบาย';
    const phase=index===0?'prepare':index===1?'blankLoad':index===2?'standardLoad':index===4?'load':index===3?'settle':'ready';
    window.OpticsScene?.update({phase,progress:f,running,rate:running?+$('#speed').value/Math.max(1,duration()):0,
      absorbance:measured?result.raw:0,color:[.13,.36,.79]});
    chart();guide();
  }
  function finish(){running=false;log('เสร็จสิ้น '+stages[index][1]);elapsed=0;index++;render();}
  function tick(now){if(!running)return;const dt=Math.min(.25,Math.max(0,(now-last)/1000))*+$('#speed').value;last=now;
    const step=Math.min(dt,duration()-elapsed);elapsed+=step;total+=step;
    if(elapsed>=duration()-.0001){finish();return;}if(now-painted>80){render();painted=now;}frame=requestAnimationFrame(tick);}
  function resume(){running=true;last=performance.now();render();frame=requestAnimationFrame(tick);}
  function reset(){cancelAnimationFrame(frame);index=-1;running=false;elapsed=total=0;c=result=null;logs=[];focused='';window.EquipmentMenu?.close();window.OpticsScene?.select('');log('เตรียมโต๊ะทดลอง');outputs();render();}
  $('#runButton').onclick=()=>{if(index===5){reset();return;}if(running){running=false;cancelAnimationFrame(frame);render();return;}
    if(index<0){c=read();result=M.calculate(c);index=0;log('เริ่มการทดลอง');render();return;}
    else if(elapsed===0&&index>0){/* next stage waits for confirmation */}
    resume();};
  // Each completed stage waits for the next user action.
  const originalFinish=finish;
  $('#skip').onclick=()=>{if(index<0||index===5)return;cancelAnimationFrame(frame);total+=duration()-elapsed;originalFinish();};
  $('#reset').onclick=reset;$('#settings').oninput=()=>{if(index<0){outputs();render();}};$('#settings').onsubmit=e=>e.preventDefault();
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){running=false;cancelAnimationFrame(frame);render();}});
  let focused='';
  function select(id){if(!tools[id]||index<0)return;focused=id;
    $('#toolTitle').textContent=focused?tools[focused][0]:'เลือกอุปกรณ์';
    $('#toolDesc').textContent=focused?tools[focused][1]:'แตะอุปกรณ์ในฉากหรือเลือกชื่อเพื่อยกอุปกรณ์ขึ้น';
    window.OpticsScene?.select(focused);
    document.querySelectorAll('#toolList button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===focused)));
    const actions=[];
    if(index<5&&stageTools[index].includes(id)){
      if(running||elapsed>0){
        actions.push({label:running?'หยุดชั่วคราว':'เดินเวลาต่อ',run:()=>$('#runButton').click()});
        actions.push({label:'ข้ามเวลารอ',run:()=>$('#skip').click()});
      }else actions.push({label:stages[index][1],run:()=>{log(stages[index][1]);resume();}});
    }
    const readings={
      instrument:()=> 'ความยาวคลื่นที่ตั้งไว้ '+c.wavelength+' nm'+(index===5?' · A = '+result.raw.toFixed(3):''),
      pipette:()=> 'อัตราเจือจางที่เลือก '+c.dilution+' เท่า',
      flask:()=> 'ความเข้มข้นหลังเจือจางตามแบบจำลอง '+fmt(c.concentration/c.dilution,1)+' mg/L',
      rack:()=> 'สารมาตรฐาน 0, 5, 10, 15 และ 20 mg/L',
      standards:()=> 'ใช้สารมาตรฐาน 5 ระดับ ตั้งแต่ 0 ถึง 20 mg/L',
      cuvette:()=> 'ระยะทางเดินแสง '+c.path+' cm',
      timer:()=> 'เวลาพักที่ตั้งไว้ '+c.settle+' วินาที · เวลารวม '+fmt(total,1)+' วินาที'
    };
    actions.push({label:'ดูค่าของอุปกรณ์',observe:readings[id]});
    window.EquipmentMenu?.open('.viewport',tools[id][0],tools[id][1]+
      (!stageTools[index]?.includes(id)?' · ดูค่าได้ระหว่างทดลอง':''),actions);
    guide();
  }
  $('#toolList').innerHTML=Object.entries(tools).map(([id,t])=>'<button data-id="'+id+'">'+t[0]+'</button>').join('');
  document.querySelectorAll('#toolList button').forEach(b=>b.onclick=()=>select(b.dataset.id));
  window.addEventListener('optics-select',e=>select(e.detail));
  $('#toolTitle').textContent='เลือกอุปกรณ์';
  $('#toolDesc').textContent='แตะอุปกรณ์ในฉากหรือเลือกชื่อเพื่อยกอุปกรณ์ขึ้น';
  $('#export').onclick=()=>{if(index!==5)return;const rows=[['ความเข้มข้นจริง mg/L',c.concentration],['ความยาวคลื่น nm',c.wavelength],['ทางเดินแสง cm',c.path],['เจือจาง',c.dilution],['เวลาพัก s',c.settle],['การดูดกลืน',result.raw],['ความเข้มข้นคำนวณ mg/L',result.estimate],['สถานะ',result.verdict],...result.std.map(p=>['มาตรฐาน '+p.c,p.a])];
    const csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='spectroscopy.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
  reset();
})();
