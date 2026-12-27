if (!['solubility','diffusion'].includes(new URLSearchParams(location.search).get('experiment'))) {
const indicatorMode = new URLSearchParams(location.search).get('experiment') === 'indicator';
const objects = {
  acid: { name: 'สารตัวอย่าง A', short: 'ตัวอย่าง A', kind: 'acid', color: 'เหลืองอ่อน' },
  base: { name: 'สารตัวอย่าง B', short: 'ตัวอย่าง B', kind: 'base', color: 'เขียวอ่อน' },
  paper: { name: indicatorMode ? 'กระดาษอินดิเคเตอร์สากล' : 'กระดาษลิตมัส', kind: 'paper' },
  dropper: { name: 'หลอดหยด', kind: 'dropper' },
  rack: { name: 'แท่นวางหลอดทดลอง', kind: 'rack' }
};
const tested = new Set();
const log = [];
let selected = null;
let toastTimer;
const $ = (selector) => document.querySelector(selector);
const actionTitle = $('#actionTitle');
const actionCopy = $('#actionCopy');
const actionList = $('#actionList');
const resultBody = $('#resultBody');
const resultState = $('#resultState');
const resultLabel = $('#resultLabel');
const scenePrompt = $('#scenePrompt');

function refreshGuide(waiting=false) {
  const next=!tested.has('acid')?'acid':!tested.has('base')?'base':null;
  const name=next==='acid'?'สารตัวอย่าง A':'สารตัวอย่าง B';
  window.LabGuide?.set({host:'.lab-panel',step:waiting?'กำลังทดลอง':next?'ขั้นถัดไป':'เสร็จแล้ว',
    title:waiting?'สังเกตหลอดหยดและกระดาษ':next?name:'เปรียบเทียบผลทั้งสองตัวอย่าง',
    text:waiting?'รอให้หยดสารสัมผัสกระดาษ สีจะค่อย ๆ เปลี่ยน':next?
      (selected===next?'เลือกการหยดสารจากเมนูอุปกรณ์ที่เปิดอยู่':'แตะอุปกรณ์ที่มีขอบสีทอง แล้วเลือกหยดสารลงบนกระดาษ'):
      'ดูผลในบันทึก หรือกดเริ่มใหม่เพื่อทดลองอีกครั้ง',ids:next&&!waiting?[next]:[],waiting});
}
window.refreshLabGuide=refreshGuide;

function setSelected(id) {
  if (window.Lab3D?.busy) return;
  selected = id;
  window.Lab3D?.select(id);
  document.querySelectorAll('.object').forEach((el) => el.classList.toggle('selected', el.dataset.object === id));
  const item = objects[id];
  if (!item) return;
  scenePrompt.innerHTML = `<span class="prompt-dot"></span> เลือกแล้ว: ${item.name}`;
  renderActions();
  refreshGuide();
}

function renderActions() {
  if (!selected) return;
  if (indicatorMode) { renderIndicatorActions(); return; }
  const item = objects[selected];
  const options = [];
  if (item.kind === 'paper') {
    actionTitle.textContent = 'เตรียมกระดาษลิตมัส';
    actionCopy.textContent = 'เลือกสารตัวอย่าง แล้วหยดลงบนแถบกระดาษเพื่อสังเกตสี';
    options.push({ id: 'pick-paper', title: 'หยิบกระดาษลิตมัส', sub: 'ยกชุดแถบทดสอบขึ้นให้เห็น', icon: '↗', run: () => liftObject('paper') });
    options.push({ id: 'acid', title: 'หยดสารตัวอย่าง A', sub: tested.has('acid') ? 'ทดสอบซ้ำได้' : 'ใช้หลอดหยดแตะกระดาษ', icon: '↗', run: () => testSample('acid') });
    options.push({ id: 'base', title: 'หยดสารตัวอย่าง B', sub: tested.has('base') ? 'ทดสอบซ้ำได้' : 'ใช้หลอดหยดแตะกระดาษ', icon: '↗', run: () => testSample('base') });
  } else if (item.kind === 'acid' || item.kind === 'base') {
    actionTitle.textContent = item.name;
    actionCopy.textContent = 'ใช้หลอดหยดแตะสาร แล้วนำไปหยดบนกระดาษลิตมัส';
    options.push({ id: 'test', title: tested.has(selected) ? 'ทดสอบสารนี้อีกครั้ง' : `หยด ${item.short} ลงบนกระดาษ`, sub: 'สังเกตสีที่เปลี่ยนไป', icon: '↗', run: () => testSample(selected) });
    options.push({ id: 'lift', title: 'ยกบีกเกอร์', sub: 'ดูสารละลายในบีกเกอร์', icon: '↗', run: () => liftObject('beaker') });
    options.push({ id: 'paper', title: 'เลือกกระดาษลิตมัส', sub: 'ดูกระดาษและเลือกตัวอย่าง', icon: '↗', run: () => setSelected('paper') });
  } else if (item.kind === 'dropper') {
    actionTitle.textContent = 'หลอดหยด';
    actionCopy.textContent = 'ใช้หลอดหยดเพื่อย้ายสารตัวอย่างไปยังกระดาษทดสอบ';
    options.push({ id: 'acid', title: 'ดูดสารตัวอย่าง A', sub: 'นำหลอดหยดไปดูดสาร', icon: '↗', run: () => drawSample('acid') });
    options.push({ id: 'base', title: 'ดูดสารตัวอย่าง B', sub: 'นำหลอดหยดไปดูดสาร', icon: '↗', run: () => drawSample('base') });
    options.push({ id: 'paper', title: 'เตรียมกระดาษลิตมัส', sub: 'นำสารไปหยดบนแถบกระดาษ', icon: '↗', run: () => setSelected('paper') });
  } else {
    actionTitle.textContent = 'แท่นวางหลอดทดลอง';
    actionCopy.textContent = 'แท่นวางช่วยจัดอุปกรณ์ให้เป็นระเบียบ เลือกบีกเกอร์หรือกระดาษเพื่อทำการทดลอง';
    options.push({ id: 'lift', title: 'ยกแท่นวาง', sub: 'ดูหลอดทดลองบนแท่น', icon: '↗', run: () => liftObject('rack') });
    options.push({ id: 'acid', title: 'เลือกสารตัวอย่าง A', sub: 'สารละลายสำหรับทดสอบ', icon: '↗', run: () => setSelected('acid') });
    options.push({ id: 'base', title: 'เลือกสารตัวอย่าง B', sub: 'สารละลายสำหรับทดสอบ', icon: '↗', run: () => setSelected('base') });
    options.push({ id: 'paper', title: 'เลือกกระดาษลิตมัส', sub: 'เตรียมแถบทดสอบ', icon: '↗', run: () => setSelected('paper') });
  }
  $('#stepNumber').textContent = String(Math.min(tested.size + 1, 3)).padStart(2, '0');
  actionList.innerHTML = options.map((option, index) => `<button class="action-option" data-action="${option.id}"><span class="action-index">${String(index + 1).padStart(2, '0')}</span><span><b>${option.title}</b><small>${option.sub}</small></span><span class="action-arrow">${option.icon}</span></button>`).join('');
  actionList.querySelectorAll('[data-action]').forEach((button, index) => button.addEventListener('click', options[index].run));
}

function renderIndicatorActions() {
  const item = objects[selected];
  const actions = [];
  if (selected === 'acid' || selected === 'base') {
    actionTitle.textContent = item.name;
    actionCopy.textContent = 'หยดสารลงบนกระดาษอินดิเคเตอร์ แล้วเทียบสีกับแถบ pH';
    actions.push([ 'หยดสารลงบนกระดาษ', 'ดูสีและอ่านค่า pH โดยประมาณ', () => testSample(selected) ]);
    actions.push([ 'ยกบีกเกอร์', 'ดูสารละลายในบีกเกอร์', () => liftObject('beaker') ]);
    actions.push([ 'เลือกกระดาษอินดิเคเตอร์', 'เตรียมแถบทดสอบ', () => setSelected('paper') ]);
  } else if (selected === 'paper') {
    actionTitle.textContent = item.name;
    actionCopy.textContent = 'เลือกตัวอย่างที่ต้องการหยด แล้วเปรียบเทียบสีกับแถบอ้างอิง';
    actions.push([ 'หยิบกระดาษ', 'ยกชุดแถบทดสอบ', () => liftObject('paper') ]);
    for (const id of ['acid','base']) actions.push([ 'หยด ' + objects[id].short, 'อ่านค่า pH จากสี', () => testSample(id) ]);
  } else if (selected === 'dropper') {
    actionTitle.textContent = item.name;
    actionCopy.textContent = 'เลือกสารที่ต้องการดูดด้วยหลอดหยด';
    for (const id of ['acid','base']) actions.push([ 'ดูด' + objects[id].name, 'นำสารไปทดสอบ', () => drawSample(id) ]);
    actions.push([ 'เลือกกระดาษอินดิเคเตอร์', 'เตรียมแถบทดสอบ', () => setSelected('paper') ]);
  } else {
    actionTitle.textContent = item.name;
    actionCopy.textContent = 'ยกแท่นวางหรือเลือกสารตัวอย่างเพื่อทดสอบ';
    actions.push([ 'ยกแท่นวาง', 'ดูหลอดทดลองบนแท่น', () => liftObject('rack') ]);
    for (const id of ['acid','base']) actions.push([ 'เลือก' + objects[id].name, 'เริ่มตรวจค่า pH', () => setSelected(id) ]);
  }
  $('#stepNumber').textContent = String(Math.min(tested.size + 1, 3)).padStart(2, '0');
  actionList.innerHTML = actions.map(([title, sub], i) => '<button class="action-option" data-i="' + i + '"><span class="action-index">0' + (i+1) + '</span><span><b>' + title + '</b><small>' + sub + '</small></span><span class="action-arrow">↗</span></button>').join('');
  actionList.querySelectorAll('[data-i]').forEach((button, i) => button.addEventListener('click', actions[i][2]));
}

async function liftObject(kind) {
  if (window.Lab3D?.busy) return;
  window.Lab3D?.focusMobile?.('labScene');
  if (window.Lab3D) await window.Lab3D.lift(kind);
}

async function drawSample(id) {
  if (window.Lab3D?.busy) return;
  window.Lab3D?.focusMobile?.('labScene');
  refreshGuide(true);
  const ok = window.Lab3D ? await window.Lab3D.test(id, true) : true;
  if (ok) {
    setSelected(id);
    notify(`ดูดสารตัวอย่าง ${id === 'acid' ? 'A' : 'B'} แล้ว เลือกหยดลงบนกระดาษได้`);
  }
}

async function testSample(id) {
  if (window.Lab3D?.busy || !['acid', 'base'].includes(id)) return;
  setSelected(id);
  refreshGuide(true);
  window.Lab3D?.focusMobile?.('labScene');
  if (window.Lab3D) {
    actionTitle.textContent = 'กำลังทดสอบ';
    actionCopy.textContent = 'หลอดหยดกำลังดูดสารและหยดลงบนกระดาษทดสอบ';
    actionList.querySelectorAll('button').forEach(button => { button.disabled = true; });
    const ok = await window.Lab3D.test(id);
    if (!ok) return;
  }
  commitTest(id);
  window.Lab3D?.focusMobile?.('resultBox');
}

function commitTest(id) {
  const sample = objects[id];
  if (!sample || !['acid', 'base'].includes(sample.kind)) return;
  tested.add(id);
  const isAcid = sample.kind === 'acid';
  const color = indicatorMode ? (isAcid ? 'ส้ม' : 'น้ำเงิน') : (isAcid ? 'แดง' : 'น้ำเงิน');
  const classification = indicatorMode ? (isAcid ? 'pH ≈ 3' : 'pH ≈ 10') : (isAcid ? 'กรด' : 'เบส');
  const detail = isAcid
    ? 'กระดาษลิตมัสสีน้ำเงินเปลี่ยนเป็นสีแดง ส่วนกระดาษสีแดงคงเดิม จึงจำแนกสารตัวอย่าง A เป็นกรด'
    : 'กระดาษลิตมัสสีแดงเปลี่ยนเป็นสีน้ำเงิน ส่วนกระดาษสีน้ำเงินคงเดิม จึงจำแนกสารตัวอย่าง B เป็นเบส';
  resultLabel.textContent = `ผลการทดสอบ ${sample.short}`;
  resultState.textContent = classification;
  resultState.style.background = isAcid ? '#f2e4df' : '#e1e9ee';
  resultState.style.color = isAcid ? '#9c5c4f' : '#58758c';
  if (indicatorMode) {
    resultBody.innerHTML = '<b>สี' + color + '</b> · เมื่อเทียบกับแถบสี สารตัวอย่างนี้มีค่า pH ประมาณ ' + (isAcid ? '3 จัดเป็นกรด' : '10 จัดเป็นเบส') + ' ตัวเลขเป็นค่าตัวอย่างในแบบจำลอง';
  } else {
    resultBody.innerHTML = `<b style="color:${isAcid ? '#984f43' : '#42678e'}">${color}</b> · ${detail}<br><span>ลิตมัสจำแนกกรด/เบสได้ แต่ไม่ระบุค่า pH เป็นตัวเลข</span>`;
  }
  $('#resultBox').style.background = isAcid ? '#f2e8df' : '#e3eaf0';
  if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    $('#resultBox').animate?.(
      [{ transform: 'translateY(5px)', opacity: .55 }, { transform: 'translateY(0)', opacity: 1 }],
      { duration: 420, easing: 'ease-out' }
    );
  }
  log.unshift({ id, classification, color });
  renderLog();
  $('#sceneCount').textContent = `${tested.size} / 2 ตัวอย่างที่ทดสอบ`;
  actionTitle.textContent = tested.size === 2 ? 'ทดสอบครบแล้ว' : 'บันทึกผลแล้ว';
  actionCopy.textContent = tested.size === 2 ? 'ทดสอบครบทั้งสองตัวอย่างแล้ว คุณเริ่มทดลองใหม่ได้ทุกเมื่อ' : 'เลือกสารตัวอย่างอีกชนิดเพื่อเปรียบเทียบผล';
  actionList.innerHTML = `<button class="action-option" data-next="${id === 'acid' ? 'base' : 'acid'}"><span class="action-index">0${tested.size + 1}</span><span><b>ทดสอบ${id === 'acid' ? 'สารตัวอย่าง B' : 'สารตัวอย่าง A'}</b><small>เปรียบเทียบผลการเปลี่ยนสี</small></span><span class="action-arrow">↗</span></button><button class="action-option" data-action="paper"><span class="action-index">↺</span><span><b>กลับไปที่กระดาษลิตมัส</b><small>เลือกการกระทำอื่น</small></span><span class="action-arrow">↗</span></button>`;
  actionList.querySelector('[data-next]').addEventListener('click', (event) => testSample(event.currentTarget.dataset.next));
  actionList.querySelector('[data-action="paper"]').addEventListener('click', () => setSelected('paper'));
  $('#stepNumber').textContent = String(tested.size + 1).padStart(2, '0');
  scenePrompt.innerHTML = `<span class="prompt-dot"></span> หยด ${sample.short} แล้ว · ผล: ${classification}`;
  refreshGuide();
}

function renderLog() {
  $('#logCount').textContent = `${log.length} รายการ`;
  $('#experimentLog').innerHTML = log.length ? log.map((entry, index) => `<li class="log-entry"><span class="log-n">${String(index + 1).padStart(2, '0')}</span><span>${objects[entry.id].short}<small>กระดาษเปลี่ยนเป็นสี${entry.color}</small></span><span class="log-result">${entry.classification}</span></li>`).join('') : '<li class="empty-log">ยังไม่มีการบันทึก<br /><span>เริ่มจากเลือกอุปกรณ์บนโต๊ะ</span></li>';
}

function notify(message) {
  const toast = $('#toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

document.querySelectorAll('.object').forEach((el) => el.addEventListener('click', () => setSelected(el.dataset.object)));
document.querySelectorAll('[data-quick]').forEach((el) => el.addEventListener('click', () => setSelected(el.dataset.quick)));
$('#resetButton').addEventListener('click', () => {
  window.Lab3D?.reset();
  tested.clear(); log.length = 0; selected = null;
  document.querySelectorAll('.object').forEach((el) => el.classList.remove('selected'));
  actionTitle.textContent = 'เตรียมอุปกรณ์'; actionCopy.textContent = 'คลิกกระดาษลิตมัสหรือบีกเกอร์ เพื่อเลือกว่าจะหยิบ จุ่ม หรือหยดสาร';
  actionList.innerHTML = '<button class="action-option" data-quick="paper"><span class="action-index">01</span><span><b>หยิบกระดาษลิตมัส</b><small>เตรียมแถบทดสอบ</small></span><span class="action-arrow">↗</span></button><button class="action-option" data-quick="acid"><span class="action-index">02</span><span><b>เลือกสารตัวอย่าง A</b><small>เริ่มตรวจสอบสาร</small></span><span class="action-arrow">↗</span></button><button class="action-option" data-quick="base"><span class="action-index">03</span><span><b>เลือกสารตัวอย่าง B</b><small>เริ่มตรวจสอบสาร</small></span><span class="action-arrow">↗</span></button>';
  actionList.querySelectorAll('[data-quick]').forEach((el) => el.addEventListener('click', () => setSelected(el.dataset.quick)));
  resultLabel.textContent = 'ผลที่สังเกตได้'; resultState.textContent = 'รอการทดลอง'; resultState.removeAttribute('style'); resultBody.textContent = 'ผลการเปลี่ยนสีจะปรากฏตรงนี้หลังจากทดสอบสาร'; $('#resultBox').removeAttribute('style');
  $('#stepNumber').textContent = '01'; $('#sceneCount').textContent = '0 / 2 ตัวอย่างที่ทดสอบ'; scenePrompt.innerHTML = '<span class="prompt-dot"></span> เลือกอุปกรณ์เพื่อเริ่มทดลอง'; renderLog(); configureExperiment(); refreshGuide(); notify('เริ่มการทดลองใหม่แล้ว');
});
$('#helpButton').addEventListener('click', () => $('#helpDialog').showModal());
$('#helpDialog').addEventListener('click', (event) => { if (event.target === $('#helpDialog')) $('#helpDialog').close(); });

function configureExperiment() {
  if (!indicatorMode) return;
  document.title = 'วัดค่า pH — Chemistry Lab';
  $('#experimentEyebrow').textContent = 'การทดลองที่ 02 · ค่า pH';
  $('#experimentTitle').textContent = 'วัดค่า pH ด้วยอินดิเคเตอร์สากล';
  $('#experimentIntro').textContent = 'หยดสารลงบนกระดาษอินดิเคเตอร์ แล้วเทียบสีกับแถบ pH เพื่ออ่านค่าโดยประมาณ';
  $('#experimentNote').innerHTML = '<b>ข้อควรรู้</b> ค่า pH ในแบบจำลองเป็นค่าตัวอย่าง การอ่านสีจริงขึ้นอยู่กับชนิดของอินดิเคเตอร์และแถบสีอ้างอิง';
  $('#footerId').textContent = 'CHEM / 02';
  $('#phReference').hidden = false;
  document.querySelector('.scene-label[data-object="paper"]').textContent = 'กระดาษอินดิเคเตอร์';
  document.querySelector('.mobile-object[data-object="paper"]').textContent = 'กระดาษอินดิเคเตอร์';
  actionCopy.textContent = 'เลือกอุปกรณ์บนโต๊ะ แล้วหยดสารลงบนกระดาษอินดิเคเตอร์';
  const quick = actionList.querySelector('[data-quick="paper"] b');
  if (quick) quick.textContent = 'เลือกกระดาษอินดิเคเตอร์';
  $('#helpDialog .dialog-note').textContent = 'แถบสีและค่า pH เป็นตัวอย่างเพื่อการเรียนรู้';
}
configureExperiment();
refreshGuide();
}
