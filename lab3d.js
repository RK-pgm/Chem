/* A small, local WebGL scene. All dimensions are in scene units. */
(() => {
  'use strict';
  const indicatorMode=new URLSearchParams(location.search).get('experiment')==='indicator';
  const experiment=new URLSearchParams(location.search).get('experiment');
  const solubility=experiment==='solubility', diffusion=experiment==='diffusion', extra=solubility||diffusion;
  const crystal=document.body?.dataset.lab==='crystal';
  const canvas = document.getElementById('labCanvas');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true });
  const ctx = gl ? null : canvas.getContext('2d');
  if (!gl && !ctx) { document.getElementById('webglNotice').hidden = false; return; }
  const V = (x, y, z) => [x, y, z];
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const n = Math.hypot(...a) || 1; return a.map(v => v/n); };
  const identity = () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
  const mul = (a, b) => {
    const c = Array(16).fill(0);
    for (let j=0;j<4;j++) for (let i=0;i<4;i++) for (let k=0;k<4;k++) c[j*4+i] += a[k*4+i]*b[j*4+k];
    return c;
  };
  const translate = ([x,y,z]) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];
  const scale = ([x,y,z]) => [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1];
  const rotX = a => { const c=Math.cos(a),s=Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; };
  const rotY = a => { const c=Math.cos(a),s=Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; };
  const rotZ = a => { const c=Math.cos(a),s=Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; };
  const transform = (p, r=[0,0,0], s=[1,1,1]) => mul(translate(p), mul(rotY(r[1]), mul(rotZ(r[2]), mul(rotX(r[0]), scale(s)))));
  function perspective(fov, aspect, near, far) {
    const f=1/Math.tan(fov/2), n=1/(near-far);
    return [f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*n,-1, 0,0,2*far*near*n,0];
  }
  function lookAt(eye, target) {
    const z=unit(sub(eye,target)), x=unit(cross([0,1,0],z)), y=cross(z,x);
    return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,eye),-dot(y,eye),-dot(z,eye),1];
  }
  function normalMatrix(m) {
    const a=m.slice(0,3), b=m.slice(4,7), c=m.slice(8,11);
    const u=cross(b,c), v=cross(c,a), w=cross(a,b), d=dot(a,u) || 1;
    return [...u,...v,...w].map(n=>n/d);
  }
  function shader(type, source) {
    const sh=gl.createShader(type); gl.shaderSource(sh,source); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  let loc={}, posLoc=0, normLoc=1;
  if (gl) {
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`
    attribute vec3 aPosition; attribute vec3 aNormal;
    uniform mat4 uModel, uVP; uniform mat3 uNormal;
    varying vec3 vNormal, vWorld;
    void main(){ vec4 p=uModel*vec4(aPosition,1.0); vWorld=p.xyz; vNormal=normalize(uNormal*aNormal); gl_Position=uVP*p; }
  `));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    uniform vec4 uColor; uniform vec3 uEye; uniform float uGloss;
    varying vec3 vNormal, vWorld;
    void main(){ vec3 n=normalize(vNormal);
      vec3 l=normalize(vec3(-0.5,1.0,0.7)); vec3 v=normalize(uEye-vWorld);
      float diffuse=max(dot(n,l),0.0); float fill=max(dot(n,normalize(vec3(0.8,0.4,-0.7))),0.0);
      float spec=pow(max(dot(n,normalize(l+v)),0.0),32.0)*uGloss;
      vec3 col=uColor.rgb*(0.48+0.43*diffuse+0.14*fill)+vec3(spec);
      gl_FragColor=vec4(col,uColor.a);
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  loc = Object.fromEntries(['uModel','uVP','uNormal','uColor','uEye','uGloss'].map(k=>[k,gl.getUniformLocation(program,k)]));
  posLoc=gl.getAttribLocation(program,'aPosition'); normLoc=gl.getAttribLocation(program,'aNormal');
  gl.enableVertexAttribArray(posLoc); gl.enableVertexAttribArray(normLoc);
  }
  function mesh(triangles) {
    const data=new Float32Array(triangles);
    if (!gl) return {data,count:triangles.length/6};
    const buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    return {buf,count:triangles.length/6};
  }
  function quad(out, p, n) {
    for (const i of [0,1,2,0,2,3]) out.push(...p[i], ...(Array.isArray(n[0]) ? n[i] : n));
  }
  const cubeData=[];
  [
    [[1,0,0],[[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]]],
    [[-1,0,0],[[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]]],
    [[0,1,0],[[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]]],
    [[0,-1,0],[[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]]],
    [[0,0,1],[[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],[-.5,-.5,.5]]],
    [[0,0,-1],[[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5],[.5,-.5,-.5]]]
  ].forEach(([n,p])=>quad(cubeData,p,n));
  const cube=mesh(cubeData);
  function cylinder(caps) {
    const out=[], N=32;
    for(let i=0;i<N;i++){
      const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N;
      const na=[Math.cos(a),0,Math.sin(a)], nb=[Math.cos(b),0,Math.sin(b)];
      quad(out,[[na[0],-.5,na[2]],[nb[0],-.5,nb[2]],[nb[0],.5,nb[2]],[na[0],.5,na[2]]],[na,nb,nb,na]);
      if(caps) for(const y of [-.5,.5]) for(const p of [[0,y,0],[na[0],y,na[2]],[nb[0],y,nb[2]]]) out.push(...p,0,Math.sign(y),0);
    }
    return mesh(out);
  }
  function torus() {
    const out=[], N=32, M=6;
    function point(a,b){const r=1+.045*Math.cos(b); return [[r*Math.cos(a),.045*Math.sin(b),r*Math.sin(a)],[Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a)]];}
    for(let i=0;i<N;i++) for(let j=0;j<M;j++){
      const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N,c=j*2*Math.PI/M,d=(j+1)*2*Math.PI/M;
      const q=[point(a,c),point(b,c),point(b,d),point(a,d)];
      quad(out,q.map(v=>v[0]),q.map(v=>v[1]));
    }
    return mesh(out);
  }
  function sphere() {
    const out=[], N=16, M=10;
    function p(a,b){return [Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a)];}
    for(let i=0;i<N;i++) for(let j=0;j<M;j++){
      const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N,c=-Math.PI/2+j*Math.PI/M,d=-Math.PI/2+(j+1)*Math.PI/M;
      const q=[p(a,c),p(b,c),p(b,d),p(a,d)]; quad(out,q,q);
    }
    return mesh(out);
  }
  const solid=cylinder(true), shell=cylinder(false), ring=torus(), ball=sphere();
  function taperedMesh(sides, levels) {
    const out=[];
    function point(level,i){const a=i*2*Math.PI/sides;return [Math.cos(a)*level[1],level[0],Math.sin(a)*level[1]];}
    function face(a,b,c,d){
      const n=unit(cross(sub(b,a),sub(c,a)));
      if(d) quad(out,[a,b,c,d],n); else for(const p of [a,b,c]) out.push(...p,...n);
    }
    for(let j=0;j<levels.length-1;j++) for(let i=0;i<sides;i++){
      const a=point(levels[j],i),b=point(levels[j],i+1),c=point(levels[j+1],i+1),d=point(levels[j+1],i);
      face(a,d,c,b);
    }
    return mesh(out);
  }
  const funnelMesh=taperedMesh(40,[[-.5,.14],[.5,1]]);
  const crystalMesh=taperedMesh(6,[[-.5,.72],[.19,1],[.5,.06]]);
  const colors={
    floor:[.78,.81,.77,1], top:[.79,.77,.67,1], edge:[.24,.35,.34,1], leg:[.30,.39,.37,1],
    glass:[.63,.78,.69,.28], rim:[.46,.60,.51,.86], shine:[.98,.99,.95,.68],
    acid:[.89,.71,.29,.83], base:[.27,.68,.58,.79], red:[.82,.27,.30,1], blue:[.23,.43,.78,1],
    paper:[.91,.85,.68,1], wood:[.49,.60,.48,1], rubber:[.25,.40,.32,1], white:[.93,.95,.89,1],
    indicatorA:[.94,.48,.15,1], indicatorB:[.24,.43,.78,1],
    water:[.53,.75,.74,.28], salt:[.93,.91,.82,1], sand:[.71,.51,.30,1],
    dyeRed:[.75,.22,.24,.65], dyeBlue:[.20,.39,.75,.65]
  };
  const homes={acid:[-1.85,0,-.72],base:[-.25,0,-.9],rack:[1.85,0,-.7],paper:[-.8,0,1.12],dropper:[1.35,.16,1.12]};
  const crystalTools={
    scale:[-3.8,0,1.45], cylinder:[-3.75,0,-1.45], hotplate:[-1.65,0,-.65],
    thermometer:[-1.40,.35,-.65], stirrer:[-.65,0,1.65], filter:[.55,0,-1.55],
    bath:[2.75,0,-.85], tray:[2.55,0,1.5], seed:[4.05,0,-1.85]
  };
  if(crystal) Object.assign(homes,crystalTools);
  if(extra){
    homes.acid=[-2.25,0,-.78];homes.base=[-.78,0,-.96];
    homes.paper=[1.25,0,.85];homes.dropper=[2.1,.16,1.12];
  }
  const labels=[...document.querySelectorAll('.scene-label')];
  const state={yaw:.35,pitch:.52,zoom:1,selected:null,colors:{},amounts:{volume:20,mass:2,drops:1},drop:homes.dropper.slice(),dropColor:null,paperLift:0,rackLift:0,dropRot:-1.12,dropVisible:true,beakerLift:0,bulbPress:0};
  const expState={sample:null,stir:0,dissolved:0,cloud:0,pour:null,rod:null,dyeDrop:null};
  const crystalState={phase:'prepare',temperature:25,progress:0,crystals:0,seeded:true,stir:true};
  let opaque=[], transparent=[], vp=identity(), eye=[0,0,0], frame=0, animation=0, running=false, dirty=true;
  let focusGroup='', focusLifts={},focusVelocity={},motionClock=0,guideIds=[],toolPulse=null;
  const pulseFraction=id=>!reduceFocusMotion&&toolPulse?.id===id?Math.max(0,Math.min(1,(motionClock*1000-toolPulse.start)/800)):1;
  const inGroup=(id,fn)=>{const old=focusGroup;focusGroup=id;try{fn();}finally{focusGroup=old;}};
  function add(shape,p,s,color,r=[0,0,0],parent=null,gloss=.06) {
    const model=parent ? mul(parent,transform(p,r,s)) : transform(p,r,s);
    model[13]+=(focusLifts[focusGroup]||0);
    const cmd={shape,model,color,gloss};
    (color[3]<.99 ? transparent : opaque).push(cmd);
  }
  const box=(p,s,c,r=[0,0,0],par=null)=>add(cube,p,s,c,r,par);
  const cyl=(p,rad,h,c,par=null)=>add(solid,p,[rad,h,rad],c,[0,0,0],par);
  const rim=(p,rad,c,par=null)=>add(ring,p,[rad,rad,rad],c,[0,0,0],par,.25);
  const sphereAt=(p,s,c,par=null)=>add(ball,p,s,c,[0,0,0],par,.25);
  function shadow(x,z,r,par=null) { cyl([x,.009,z],r,.012,[.20,.29,.22,.13],par); }
  function beaker(id) {
    const p=homes[id], par=translate([p[0],state.beakerLift*(state.selected===id?1:0),p[2]]);
    const liquid=diffusion?(id==='acid'?colors.dyeRed:colors.dyeBlue):colors[id];
    shadow(0,0,.52,translate(p));
    cyl([0,.045,0],.43,.075,colors.rim,par);
    const fill=extra?.48:.48*(state.amounts.volume/20);
    cyl([0,.08+fill/2,0],.375,fill,liquid,par);
    rim([0,.08+fill,0],.375,liquid,par);
    add(shell,[0,.66,0],[.43,1.22,.43],colors.glass,[0,0,0],par,.5);
    rim([0,1.27,0],.43,colors.rim,par); rim([0,.09,0],.425,colors.rim,par);
    for(let i=0;i<5;i++) box([.18,.25+i*.17,.39],[i%2 ? .12:.19,.014,.012],colors.shine,[0,0,0],par);
    box([-.29,.79,.30],[.025,.73,.014],colors.shine,[0,0,0],par);
  }
  function rack() {
    const p=homes.rack, par=translate([p[0],state.rackLift,p[2]]);
    box([p[0],.009,p[2]],[1.65,.012,.94],[.20,.29,.22,.13]);
    box([0,.08,0],[1.55,.13,.85],colors.wood,[0,0,0],par);
    for(const x of [-.69,.69]) box([x,.42,0],[.10,.67,.7],colors.wood,[0,0,0],par);
    box([0,.55,0],[1.55,.10,.80],colors.wood,[0,0,0],par);
    for(const x of [-.51,-.17,.17,.51]){
      cyl([x,.62,0],.105,.025,colors.edge,par);
      add(shell,[x,.83,0],[.087,.72,.087],colors.glass,[0,0,0],par,.35);
      cyl([x,.70,0],.07,.23,colors.acid,par);
      rim([x,1.19,0],.087,colors.rim,par);
    }
  }
  function papers() {
    const p=homes.paper, par=translate([p[0],state.paperLift,p[2]]);
    function wetSpot(){
      if(!state.wetId||!state.wetProgress)return;
      const f=state.wetProgress,x=state.wetId==='acid'?.08:.46;
      const c=indicatorMode?(state.wetId==='acid'?colors.indicatorA:colors.indicatorB):
        (state.wetId==='acid'?colors.red:colors.blue);
      add(solid,[x,.143,0],[.10*f,.012,.19*f],c,[0,-.12,0],par);
    }
    box([0,.055,0],[1.05,.09,.66],colors.paper,[0,-.12,0],par);
    box([-.32,.11,-.06],[.32,.035,.48],colors.white,[0,-.12,0],par);
    if(indicatorMode){
      for(let i=0;i<2;i++){
        const id=i===0?'acid':'base', c=state.colors[id]?(i===0?colors.indicatorA:colors.indicatorB):colors.paper;
        box([.08+i*.38,.115,0],[.24,.025,.48],c,[0,-.12,0],par);
      }
      wetSpot();
      return;
    }
    for(let i=0;i<2;i++){
      for(let j=0;j<2;j++){
        const id=i===0?'acid':'base', original=j===0?colors.red:colors.blue;
        const result=state.colors[id] ? (id==='acid'?colors.red:colors.blue) : original;
        box([-.08+i*.38+j*.16,.115,0],[.13,.025,.48],result,[0,-.12,0],par);
      }
    }
    wetSpot();
  }
  function dropper() {
    const par=transform(state.drop,[0,0,state.dropRot]);
    // The origin is the tip. Local +Y runs toward the bulb.
    add(shell,[0,.48,0],[.064,.84,.064],colors.glass,[0,0,0],par,.6);
    add(solid,[0,.07,0],[.028,.16,.028],colors.rim,[0,0,0],par);
    if(state.dropColor) add(solid,[0,.37,0],[.043,.53,.043],diffusion?(state.dropColor==='acid'?colors.dyeRed:colors.dyeBlue):colors[state.dropColor],[0,0,0],par);
    cyl([0,.87,0],.087,.10,colors.rim,par);
    const press=state.bulbPress;
    sphereAt([0,1.05,0],[.14*(1+.12*press),.25*(1-.35*press),.14*(1+.12*press)],colors.rubber,par);
  }
  const grainPositions=Array.from({length:42},(_,i)=>{
    const a=i*2.399963, r=.30*Math.sqrt((i+.5)/42);
    return [Math.cos(a)*r,Math.sin(a)*r];
  });
  function sampleDish(id) {
    const home=homes[id], moving=expState.pour?.id===id?expState.pour:null;
    const par=transform(moving?moving.pos:home,[0,0,moving?moving.tilt:0]);
    const material=id==='acid'?colors.salt:colors.sand;
    if(!moving) shadow(home[0],home[2],.48);
    cyl([0,.04,0],.44,.075,colors.rim,par);
    cyl([0,.09,0],.40,.035,colors.white,par);
    rim([0,.12,0],.43,colors.rim,par);
    const total=Math.round(42*state.amounts.mass/3);
    const count=expState.sample===id?0:moving?Math.ceil(total*(1-moving.fall)):total;
    for(let i=0;i<count;i++){
      const [x,z]=grainPositions[i];
      box([x,.13+(i%3)*.018,z],[.055,.045,.055],material,[0,i*.8,0],par);
    }
  }
  function waterGlass(){
    const p=homes.paper, par=translate(p);
    shadow(p[0],p[2],.57);
    cyl([0,.04,0],.45,.07,colors.rim,par);
    const fill=.61*((extra?state.amounts.volume:100)/100);
    cyl([0,.085+fill/2,0],.40,fill,colors.water,par);
    rim([0,.085+fill,0],.40,colors.rim,par);
    add(shell,[0,.59,0],[.46,1.08,.46],colors.glass,[0,0,0],par,.5);
    rim([0,1.13,0],.46,colors.rim,par);
    box([-.30,.70,.33],[.025,.65,.014],colors.shine,[0,0,0],par);
    if(solubility && expState.sample){
      const material=expState.sample==='acid'?colors.salt:colors.sand;
      const count=expState.sample==='acid'?Math.round(42*(1-expState.dissolved)):42;
      for(let i=0;i<count;i++){
        const [x,z]=grainPositions[i], a=expState.stir*Math.PI*4;
        const swirl=Math.sin(Math.PI*expState.stir)*.22;
        box([x*.94+Math.cos(i+a)*swirl,.12+(i%3)*.025+swirl*(i%4)/4,z*.94+Math.sin(i+a)*swirl],[.048,.038,.048],material,[0,i*.7,0],par);
      }
    }
    if(diffusion && expState.dye){
      const c=expState.dye==='acid'?colors.dyeRed:colors.dyeBlue, f=expState.cloud;
      // A cloud grows from the drop point as the observation advances.
      for(let i=0;i<22*state.amounts.drops;i++){
        const a=i*2.399963, spread=(.025+.30*f)*Math.sqrt((i+1)/(22*state.amounts.drops));
        const y=.66-(i/(22*state.amounts.drops))*(.10+.43*f), size=.055+.09*f;
        sphereAt([Math.cos(a)*spread,y,Math.sin(a)*spread],[size,size*(1.1+f*.45),size],[c[0],c[1],c[2],.13+.10*(1-f)],par);
      }
    }
    if(running&&!reduceFocusMotion&&expState.stir>0&&expState.stir<1){
      for(let i=0;i<3;i++){
        const f=(expState.stir*4+i/3)%1;
        rim([0,.085+fill+.008,0],.05+.32*f,[.72,.88,.86,.45*(1-f)],par);
      }
    }
    if(running&&!reduceFocusMotion&&diffusion&&expState.dye){
      const c=expState.dye==='acid'?colors.dyeRed:colors.dyeBlue;
      for(let i=0;i<3;i++){
        const f=(motionClock*1.2+i/3)%1;
        rim([0,.085+fill+.012,0],.03+.32*f,[c[0],c[1],c[2],.45*(1-f)],par);
      }
    }
    if(expState.dyeDrop) sphereAt(expState.dyeDrop,[.045,.07,.045],expState.dye==='base'?colors.dyeBlue:colors.dyeRed);
  }
  function stirRod(){
    const p=expState.rod||homes.dropper, angle=expState.rod?expState.rodAngle:-1.12;
    const par=transform(p,[0,0,angle]);
    add(solid,[0,.68,0],[.035,1.36,.035],colors.rim,[0,0,0],par,.5);
    add(solid,[.008,.68,0],[.015,1.34,.015],colors.shine,[0,0,0],par);
  }
  function extraScene(){
    if(solubility){sampleDish('acid');sampleDish('base');stirRod();}
    else {beaker('acid');beaker('base');dropper();}
    waterGlass();
    if(expState.pour){
      const {id,fall}=expState.pour, material=id==='acid'?colors.salt:colors.sand;
      for(let i=0;i<30;i++){
        const f=Math.max(0,Math.min(1,fall*1.5-i/45));
        if(f<=0||f>=1) continue;
        const [x,z]=grainPositions[i], from=homes[id], to=homes.paper;
        box([from[0]+(to[0]-from[0])*f+x*.3,.24+Math.sin(Math.PI*f)*1.15,from[2]+(to[2]-from[2])*f+z*.3],[.05,.04,.05],material,[0,i,0]);
      }
    }
  }
  function crystalScene(){
    const metal=[.48,.56,.53,1], dark=[.24,.32,.29,1], ceramic=[.72,.75,.67,1];
    const syrup=[.88,.66,.31,.62], crystalTint=[.96,.81,.47,.95], steel=[.62,.68,.63,1];
    const C=crystalState, heat=Math.max(0,Math.min(1,(C.temperature-25)/60));
    function crystalGrain(p,size,angle=0){
      add(crystalMesh,p,[size*.52,size*1.7,size*.52],crystalTint,[angle*.12,angle,angle*.08],null,.22);
    }
    function glassVessel(p,r,h,fill,liquid){
      const par=translate(p);
      cyl([0,.035,0],r,.07,colors.rim,par);
      if(fill>0) cyl([0,.07+fill/2,0],r*.91,fill,liquid,par);
      add(shell,[0,h/2,0],[r,h,r],colors.glass,[0,0,0],par,.5);
      rim([0,h,0],r,colors.rim,par);
      for(let i=0;i<5;i++) box([r*.38,.22+i*(h-.32)/5,r*.91],[r*.35,.014,.012],colors.shine,[0,0,0],par);
      box([-r*.70,h*.55,r*.66],[.022,h*.64,.012],colors.shine,[0,0,0],par);
    }
    // Digital balance and a shallow weighing dish.
    {
      focusGroup='scale';
      const p=translate(homes.scale);
      box([0,.12,0],[1.35,.23,.92],dark,[0,0,0],p);
      box([0,.25,0],[1.3,.09,.88],ceramic,[0,0,0],p);
      cyl([0,.33,-.08],.40,.08,steel,p);
      box([0,.19,.47],[.56,.13,.025],[.16,.24,.20,1],[0,0,0],p);
      for(let i=0;i<3;i++) box([-.17+i*.17,.19,.488],[.09,.06,.012],[.64,.82,.59,1],[0,0,0],p);
      const weighed=C.phase!=='prepare'||C.prepared?.includes('scale');
      if(weighed) for(let i=0;i<18*Math.min(1,pulseFraction('scale')*2);i++){
        const a=i*2.4,r=.24*Math.sqrt(i/18);
        crystalGrain([homes.scale[0]+Math.cos(a)*r,.40+(i%3)*.018,homes.scale[2]-.08+Math.sin(a)*r],.07,a);
      }
    }
    // Graduated measuring cylinder.
    {
      focusGroup='cylinder';
      const p=translate(homes.cylinder);
      cyl([0,.05,0],.39,.10,ceramic,p);
      cyl([0,.12,0],.18,.08,colors.rim,p);
      const measured=C.phase!=='prepare'||C.prepared?.includes('cylinder');
      const waterFill=measured?.96*Math.min(1,(C.water||100)/140)*pulseFraction('cylinder'):0;
      cyl([0,.16+waterFill/2,0],.16,waterFill,colors.water,p);
      add(shell,[0,.77,0],[.19,1.28,.19],colors.glass,[0,0,0],p);
      rim([0,1.41,0],.19,colors.rim,p);
      for(let i=0;i<9;i++) box([.07,.27+i*.12,.17],[i%2?.08:.14,.012,.01],colors.rim,[0,0,0],p);
    }
    // Hot plate with vessel and thermometer.
    {
      focusGroup='hotplate';
      const p=translate(homes.hotplate);
      box([0,.12,0],[1.65,.24,1.38],dark,[0,0,0],p);
      box([0,.26,0],[1.58,.09,1.32],ceramic,[0,0,0],p);
      cyl([0,.32,-.03],.62,.07,metal,p);
      rim([0,.36,-.03],.50,heat>.2?[.84,.37,.15,1]:colors.rim,p);
      if(C.running&&!reduceFocusMotion&&C.phase==='heating'){
        for(let i=0;i<3;i++){
          const f=(C.progress*6+i/3)%1;
          rim([0,.375,-.03],.22+.37*f,[1,.53,.18,.55*(1-f)],p);
        }
      }
      sphereAt([.53,.18,.69],[.12,.12,.07],dark,p);
      sphereAt([-.53,.18,.69],[.055,.045,.035],heat>.15?[.92,.35,.13,1]:colors.rim,p);
      glassVessel([homes.hotplate[0],.36,homes.hotplate[2]-.03],.54,1.15,.70,syrup);
      if(C.phase==='prepare'||C.phase==='heating') for(let i=0;i<20*(1-(C.progress||0));i++){
        const a=i*2.4,r=.36*Math.sqrt(i/20);
        crystalGrain([homes.hotplate[0]+Math.cos(a)*r,.46,homes.hotplate[2]+Math.sin(a)*r],.045,a);
      }
    }
    {
      focusGroup='thermometer';
      const p=translate(homes.thermometer);
      add(solid,[0,1.06,0],[.045,1.75,.045],colors.rim,[0,0,-.06],p);
      add(solid,[0,1.02,.012],[.019,Math.max(.12,(C.temperature-10)/90*1.5),.019],[.78,.23,.19,1],[0,0,0],p);
      for(let i=0;i<8;i++) box([.052,.48+i*.16,.025],[.05,.012,.018],dark,[0,0,0],p);
    }
    // Magnetic stirring rod and compact drive.
    {
      focusGroup='stirrer';
      const p=translate(homes.stirrer);
      box([0,.08,0],[.92,.16,.68],ceramic,[0,0,0],p);
      cyl([0,.18,0],.25,.06,metal,p);
      add(solid,[0,.26,0],[.035,.48,.035],colors.rim,[0,C.stir&&C.phase==='heating'?C.progress*60:0,Math.PI/2],p);
    }
    // Filter stand, funnel and receiving flask.
    {
      focusGroup='filter';
      const p=translate(homes.filter);
      box([0,.05,0],[1.16,.10,.92],metal,[0,0,0],p);
      add(solid,[-.44,.88,-.25],[.045,1.65,.045],metal,[0,0,0],p);
      box([-.18,1.44,-.24],[.54,.06,.06],metal,[0,0,0],p);
      add(funnelMesh,[.08,1.20,0],[.45,.57,.45],colors.glass,[0,0,0],p);
      add(funnelMesh,[.08,1.23,0],[.36,.41,.36],[.87,.82,.68,.8],[0,0,0],p);
      rim([.08,1.49,0],.45,colors.rim,p);
      add(solid,[.08,.84,0],[.07,.25,.07],colors.rim,[0,0,0],p);
      glassVessel([homes.filter[0]+.08,.10,homes.filter[2]],.31,.60,C.filtered?.30:0,syrup);
      if(C.phase==='filtering') for(let i=0;i<5;i++){
        const y=1.36-((C.progress*7+i/5)%1)*.65;
        sphereAt([homes.filter[0]+.08,y,homes.filter[2]],[.025,.055,.025],syrup);
      }
    }
    // Cooling bath with inset water chamber.
    {
      focusGroup='bath';
      const p=translate(homes.bath);
      box([0,.10,0],[2.05,.20,1.55],metal,[0,0,0],p);
      for(const x of [-.99,.99]) box([x,.32,0],[.09,.44,1.55],steel,[0,0,0],p);
      for(const z of [-.74,.74]) box([0,.32,z],[2.0,.44,.09],steel,[0,0,0],p);
      box([0,.29,0],[1.89,.14,1.42],[.53,.76,.78,.6],[0,0,0],p);
      glassVessel([homes.bath[0],.18,homes.bath[2]],.45,.85,.47,syrup);
      if(C.running&&!reduceFocusMotion&&C.phase==='cooling')for(let i=0;i<3;i++){
        const f=(C.progress*8+i/3)%1;
        rim([0,.365,0],.48+.26*f,[.58,.87,.91,.55*(1-f)],p);
      }
    }
    // Crystallization dish and growing faceted crystals.
    {
      focusGroup='tray';
      const p=translate(homes.tray);
      cyl([0,.05,0],.87,.10,colors.rim,p);
      cyl([0,.11,0],.80,.04,C.filtered?syrup:colors.white,p);
      add(shell,[0,.22,0],[.86,.32,.86],colors.glass,[0,0,0],p);
      rim([0,.38,0],.86,colors.rim,p);
      const count=Math.min(50,Math.round(C.count||0)), size=Math.max(.015,(C.size||0)*.07);
      for(let i=0;i<count;i++){
        const a=i*2.399963,r=.65*Math.sqrt((i+.5)/50);
        crystalGrain([homes.tray[0]+Math.cos(a)*r,.15+size*.65,homes.tray[2]+Math.sin(a)*r],size,a);
        if(C.running&&!reduceFocusMotion&&C.phase==='growing'&&i%7===0){
          const glint=Math.max(0,Math.sin(motionClock*3+i*2.1))**12;
          if(glint>.12)sphereAt([homes.tray[0]+Math.cos(a)*r,.18+size*1.4,homes.tray[2]+Math.sin(a)*r],
            [.045*glint,.07*glint,.045*glint],[1,.91,.68,.85]);
        }
      }
      if(C.phase==='growing'&&C.seed&&C.progress<.12){
        const t=C.progress/.12;
        crystalGrain([homes.tray[0],.18+(1-t)*.75,homes.tray[2]],.10,0);
      }
    }
    // Seed crystal vial.
    {
      focusGroup='seed';
      const p=homes.seed;
      glassVessel(p,.23,.80,.0,colors.water);
      cyl([p[0],.82,p[2]],.25,.14,dark);
      for(let i=0;i<7;i++) crystalGrain([p[0]+Math.cos(i*2.4)*.12,.13+(i%2)*.06,p[2]+Math.sin(i*2.4)*.12],.07,i);
    }
  }
  function build() {
    opaque=[]; transparent=[];focusGroup='';
    box([0,-1.78,0],[45,.12,45],colors.floor);
    box([0,-.13,0],crystal?[10.8,.25,5.7]:[7.1,.25,4.15],colors.top);
    box([0,-.31,0],crystal?[10.86,.12,5.76]:[7.16,.12,4.20],colors.edge);
    box([0,-.25,crystal?2.89:2.11],[crystal?10.7:7.0,.025,.018],[.68,.49,.27,1]);
    for(const id of guideIds){
      const p=homes[id];if(!p)continue;
      const radius=id==='rack'||id==='bath'||id==='tray'? .88:.61;
      rim([p[0],.018,p[2]],radius,[.94,.67,.25,.72]);
    }
    if(toolPulse&&!reduceFocusMotion){
      const p=homes[toolPulse.id],f=pulseFraction(toolPulse.id);
      if(p&&f<1)for(let i=0;i<2;i++){
        const t=Math.max(0,Math.min(1,f-i*.18));
        rim([p[0],.025,p[2]],.36+t*.52,[.95,.68,.27,.7*(1-t)]);
      }
    }
    for(const x of (crystal?[-4.95,4.95]:[-3.1,3.1])) for(const z of (crystal?[-2.48,2.48]:[-1.72,1.72])) box([x,-1.03,z],[.21,1.42,.21],colors.leg);
    // Fine edge marks help show the orientation of the tabletop.
    for(let x=crystal?-5.1:-3.3;x<=(crystal?5.1:3.3);x+=.3) box([x,.003,crystal?2.68:1.94],[.012,.008,.08],colors.edge);
    if(crystal) crystalScene();
    else if(extra) {
      if(solubility){
        inGroup('acid',()=>sampleDish('acid'));inGroup('base',()=>sampleDish('base'));
        inGroup('dropper',stirRod);
      }else{
        inGroup('acid',()=>beaker('acid'));inGroup('base',()=>beaker('base'));inGroup('dropper',dropper);
      }
      inGroup('paper',waterGlass);
      if(expState.pour) for(let i=0;i<30;i++){
        const {id,fall}=expState.pour,material=id==='acid'?colors.salt:colors.sand;
        const f=Math.max(0,Math.min(1,fall*1.5-i/45));
        if(f<=0||f>=1)continue;
        const [x,z]=grainPositions[i],from=homes[id],to=homes.paper;
        box([from[0]+(to[0]-from[0])*f+x*.3,.24+Math.sin(Math.PI*f)*1.15,from[2]+(to[2]-from[2])*f+z*.3],[.05,.04,.05],material,[0,i,0]);
      }
    }
    else {
      inGroup('acid',()=>beaker('acid'));inGroup('base',()=>beaker('base'));
      inGroup('rack',rack);inGroup('paper',papers);
      if(state.dropVisible)inGroup('dropper',dropper);
    }
    focusGroup='';
    if(state.selected && homes[state.selected]){
      const p=homes[state.selected];
      const mark=[.89,.65,.29,.92];
      if(crystal){
        rim([p[0],.025,p[2]],state.selected==='bath'||state.selected==='tray'?.98:.68,mark);
      } else if(state.selected==='rack'){
        // Match the rectangular footprint of the rack.
        for(const z of [-.50,.50]) box([p[0],.024,p[2]+z],[1.78,.012,.025],mark);
        for(const x of [-.89,.89]) box([p[0]+x,.024,p[2]],[.025,.012,1.02],mark);
      } else {
        rim([p[0],.025,p[2]],state.selected==='paper'&&extra?.55:.62,mark);
        rim([p[0],.02,p[2]],state.selected==='paper'&&extra?.64:.71,[.94,.75,.39,.45]);
      }
    }
    if(state.fallingDrop){
      const c=colors[state.dropColor||'acid'];
      sphereAt(state.fallingDrop,[.046,.072,.046],c);
      const [x,y,z]=state.fallingDrop;
      for(let i=1;i<3;i++)sphereAt([x,y+i*.075,z],[.021/i,.035/i,.021/i],[c[0],c[1],c[2],.65/i]);
    }
  }
  function draw(cmd) {
    gl.bindBuffer(gl.ARRAY_BUFFER,cmd.shape.buf);
    gl.vertexAttribPointer(posLoc,3,gl.FLOAT,false,24,0); gl.vertexAttribPointer(normLoc,3,gl.FLOAT,false,24,12);
    gl.uniformMatrix4fv(loc.uModel,false,cmd.model); gl.uniformMatrix3fv(loc.uNormal,false,normalMatrix(cmd.model));
    gl.uniform4fv(loc.uColor,cmd.color); gl.uniform1f(loc.uGloss,cmd.gloss); gl.drawArrays(gl.TRIANGLES,0,cmd.shape.count);
  }
  function project(p) {
    const q=[...p,1], out=[0,0,0,0];
    for(let i=0;i<4;i++) for(let k=0;k<4;k++) out[i]+=vp[k*4+i]*q[k];
    return [(out[0]/out[3]*.5+.5)*canvas.clientWidth, (1-(out[1]/out[3]*.5+.5))*canvas.clientHeight];
  }
  function softwareRender(w,h) {
    // Rasterize the same meshes with a depth buffer when WebGL is unavailable.
    const image=ctx.createImageData(w,h), pixels=image.data, depth=new Float32Array(w*h);
    for(let i=0;i<pixels.length;i+=4){pixels[i]=201;pixels[i+1]=207;pixels[i+2]=189;pixels[i+3]=255;}
    const light=unit([-.5,1,.7]), fill=unit([.8,.4,-.7]);
    function raster(cmd, translucent) {
      const data=cmd.shape.data;
      const m=mul(vp,cmd.model), n=normalMatrix(cmd.model);
      for(let i=0;i<data.length;i+=18) {
        const pts=[]; let valid=true;
        for(let j=0;j<3;j++){
          const k=i+j*6,x=data[k],y=data[k+1],z=data[k+2];
          const cw=m[3]*x+m[7]*y+m[11]*z+m[15];
          if(cw<=.1){valid=false;break;}
          pts.push([(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/cw)*w/2,
                    (1-(m[1]*x+m[5]*y+m[9]*z+m[13])/cw)*h/2,1/cw]);
        }
        if(!valid) continue;
        const [a,b,c]=pts;
        const area=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
        if(Math.abs(area)<.00001) continue;
        const minX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))), maxX=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0])));
        const minY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))), maxY=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
        if(minX>maxX||minY>maxY) continue;
        const nx=data[i+3],ny=data[i+4],nz=data[i+5];
        const norm=unit([n[0]*nx+n[3]*ny+n[6]*nz,n[1]*nx+n[4]*ny+n[7]*nz,n[2]*nx+n[5]*ny+n[8]*nz]);
        const brightness=.48+.43*Math.max(0,dot(norm,light))+.14*Math.max(0,dot(norm,fill));
        const rgb=cmd.color.slice(0,3).map(v=>Math.round(Math.min(1,v*brightness+.025)*255));
        const alpha=cmd.color[3];
        for(let y=minY;y<=maxY;y++) for(let x=minX;x<=maxX;x++){
          const u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/area;
          const v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/area;
          const q=1-u-v;
          if(u<0||v<0||q<0) continue;
          const z=u*a[2]+v*b[2]+q*c[2], index=y*w+x;
          if(z<=depth[index]) continue;
          const p=index*4;
          if(translucent){
            for(let k=0;k<3;k++) pixels[p+k]=rgb[k]*alpha+pixels[p+k]*(1-alpha);
          } else {
            depth[index]=z; pixels[p]=rgb[0];pixels[p+1]=rgb[1];pixels[p+2]=rgb[2];
          }
        }
      }
    }
    // The floor is represented by the background in this fallback.
    opaque.slice(1).forEach(cmd=>raster(cmd,false));
    transparent.sort((a,b)=>Math.hypot(...sub(b.model.slice(12,15),eye))-Math.hypot(...sub(a.model.slice(12,15),eye))).forEach(cmd=>raster(cmd,true));
    ctx.putImageData(image,0,0);
  }
  const anchors={acid:[-1.85,1.43,-.72],base:[-.25,1.43,-.9],rack:[1.85,1.38,-.7],paper:[-.8,.18,1.12],dropper:[1.95,.25,1.12]};
  const hitBounds={
    acid:[[-2.32,0,-1.19],[-1.38,1.3,-.25]],
    base:[[-.72,0,-1.37],[.22,1.3,-.43]],
    rack:[[1.05,0,-1.15],[2.65,1.22,-.25]],
    paper:[[-1.4,0,.76],[-.22,.2,1.48]],
    dropper:[[1.30,.12,.93],[2.45,.72,1.31]]
  };
  if(extra){
    anchors.acid=[homes.acid[0],solubility?.34:1.43,homes.acid[2]];
    anchors.base=[homes.base[0],solubility?.34:1.43,homes.base[2]];
    anchors.paper=[homes.paper[0],1.27,homes.paper[2]];
    anchors.dropper=[2.7,.25,1.12];
    const bounds=(p,r,h)=>[[p[0]-r,0,p[2]-r],[p[0]+r,h,p[2]+r]];
    hitBounds.paper=bounds(homes.paper,.5,1.16);
    hitBounds.acid=bounds(homes.acid,.46,solubility?.25:1.3);
    hitBounds.base=bounds(homes.base,.46,solubility?.25:1.3);
    hitBounds.dropper=[[2.04,.1,.93],[3.2,.72,1.31]];
    delete hitBounds.rack;
  }
  if(crystal){
    for(const key of Object.keys(anchors)) delete anchors[key];
    for(const key of Object.keys(hitBounds)) delete hitBounds[key];
    const dimensions={scale:[.72,.42,.55],cylinder:[.23,1.45,.23],hotplate:[.86,1.9,.75],
      thermometer:[.16,1.9,.16],stirrer:[.50,.4,.38],filter:[.62,1.7,.52],
      bath:[1.05,1.1,.8],tray:[.9,.55,.9],seed:[.28,.95,.28]};
    for(const [id,p] of Object.entries(crystalTools)){
      const [r,h,z]=dimensions[id];
      anchors[id]=[p[0],p[1]+h+.12,p[2]];
      hitBounds[id]=[[p[0]-r,p[1],p[2]-z],[p[0]+r,p[1]+h,p[2]+z]];
    }
  }
  function render() {
    const dpr=gl?Math.min(window.devicePixelRatio||1,2):Math.min(1,720/Math.max(1,canvas.clientWidth)), w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const aspect=w/h, radius=(crystal?13.1:8.7)*Math.max(1,1.45/aspect)/state.zoom, cp=Math.cos(state.pitch);
    eye=[Math.sin(state.yaw)*radius*cp, .35+Math.sin(state.pitch)*radius, Math.cos(state.yaw)*radius*cp];
    vp=mul(perspective(42*Math.PI/180,w/h,.1,90),lookAt(eye,[0,crystal?.45:.25,0]));
    build();
    if(gl){
      gl.viewport(0,0,w,h);
      gl.clearColor(.79,.81,.74,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
      gl.uniformMatrix4fv(loc.uVP,false,vp); gl.uniform3fv(loc.uEye,eye);
      opaque.forEach(draw);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      transparent.sort((a,b)=>Math.hypot(...sub(b.model.slice(12,15),eye))-Math.hypot(...sub(a.model.slice(12,15),eye))).forEach(draw);
      gl.depthMask(true);
    } else softwareRender(w,h);
    labels.forEach(el=>{
      const p=anchors[el.dataset.object].slice();p[1]+=focusLifts[el.dataset.object]||0;
      const [x,y]=project(p);el.style.left=x+'px';el.style.top=y+'px';
    });
  }
  let focusTime=0,lastMotionDraw=0,lastRender=-Infinity;
  const reduceFocusMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function loop(now){
    motionClock=now/1000;
    if(toolPulse){
      if(motionClock*1000-toolPulse.start<850)dirty=true;
      else{toolPulse=null;dirty=true;}
    }
    const dt=Math.min(.05,Math.max(0,(now-focusTime)/1000));focusTime=now;
    for(const id of Object.keys(homes)){
      const target=!running&&state.selected===id?(crystal?.32:id==='rack'?.38:.52):0;
      const old=focusLifts[id]||0;
      const velocity=running||reduceFocusMotion?0:(focusVelocity[id]||0)+((target-old)*155-(focusVelocity[id]||0)*20)*dt;
      const next=running||reduceFocusMotion?target:old+velocity*dt;
      focusVelocity[id]=velocity;
      if(Math.abs(next-target)>.0005||Math.abs(velocity)>.002){focusLifts[id]=next;dirty=true;}
      else if(old!==target){focusLifts[id]=target;focusVelocity[id]=0;dirty=true;}
    }
    const sceneMoving=crystal&&crystalState.running&&!reduceFocusMotion;
    if(sceneMoving&&now-lastMotionDraw>(gl?40:110)){dirty=true;lastMotionDraw=now;}
    if((dirty||running)&&(gl||now-lastRender>75)){render();dirty=false;lastRender=now;}
    frame=requestAnimationFrame(loop);
  }
  frame=requestAnimationFrame(loop);
  new ResizeObserver(()=>{dirty=true;}).observe(canvas);
  let drag=null, pinch=null, orbitEnabled=false, multiGesture=false;
  const pointers=new Map(), orbitToggle=document.getElementById('orbitToggle');
  orbitToggle.onclick=()=>{
    orbitEnabled=!orbitEnabled;
    canvas.classList.toggle('orbit-enabled',orbitEnabled);
    orbitToggle.setAttribute('aria-pressed',String(orbitEnabled));
    orbitToggle.textContent=orbitEnabled?'เสร็จการหมุน':'หมุนฉาก 3D';
    document.getElementById('touchInstructions').textContent=orbitEnabled
      ?'ลากเพื่อปรับมุม บีบหรือกางสองนิ้วเพื่อซูม'
      :'เปิดโหมดหมุนเพื่อปรับมุมและซูมด้วยสองนิ้ว';
  };
  const distance=()=>{const [a,b]=[...pointers.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
  canvas.addEventListener('pointerdown',e=>{
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    canvas.setPointerCapture(e.pointerId);
    if(pointers.size>=2){
      multiGesture=true;drag=null;
      pinch={distance:Math.max(1,distance()),zoom:state.zoom};return;
    }
    multiGesture=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,type:e.pointerType};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size>=2){
      if(pinch && orbitEnabled){state.zoom=Math.max(.72,Math.min(1.65,pinch.zoom*distance()/pinch.distance));dirty=true;}
      return;
    }
    if(!drag || drag.id!==e.pointerId) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>6) drag.moved=true;
    if(drag.moved){
      state.yaw-=dx*.009;
      if(drag.type!=='touch'||orbitEnabled) state.pitch=Math.max(.18,Math.min(1.15,state.pitch+dy*.007));
      dirty=true;
    }
    drag.x=e.clientX;drag.y=e.clientY;
  });
  canvas.addEventListener('pointerup',e=>{
    if(drag&&drag.id===e.pointerId&&!drag.moved&&!multiGesture){
      const rect=canvas.getBoundingClientRect(), x=e.clientX-rect.left,y=e.clientY-rect.top;
      let best=null,dist=Infinity;
      Object.entries(hitBounds).forEach(([id,[lo,hi]])=>{
        const corners=[];
        for(const a of [lo[0],hi[0]]) for(const b of [lo[1],hi[1]]) for(const c of [lo[2],hi[2]]) corners.push(project([a,b+(focusLifts[id]||0),c]));
        const left=Math.min(...corners.map(p=>p[0]))-5,right=Math.max(...corners.map(p=>p[0]))+5;
        const top=Math.min(...corners.map(p=>p[1]))-5,bottom=Math.max(...corners.map(p=>p[1]))+5;
        if(x<left||x>right||y<top||y>bottom) return;
        const d=Math.hypot((x-(left+right)/2)/(right-left),(y-(top+bottom)/2)/(bottom-top));
        if(d<dist){best=id;dist=d;}
      });
      if(best) document.querySelector('.scene-label[data-object="'+best+'"]').click();
    }
    pointers.delete(e.pointerId);drag=null;pinch=null;
    if(!pointers.size) multiGesture=false;
  });
  canvas.addEventListener('pointercancel',e=>{
    pointers.delete(e.pointerId);drag=null;pinch=null;
    if(!pointers.size) multiGesture=false;
  });
  canvas.addEventListener('wheel',e=>{e.preventDefault();state.zoom=Math.max(.72,Math.min(1.65,state.zoom-e.deltaY*.001));dirty=true;},{passive:false});
  document.getElementById('zoomIn').onclick=()=>{state.zoom=Math.min(1.65,state.zoom+.15);dirty=true;};
  document.getElementById('zoomOut').onclick=()=>{state.zoom=Math.max(.72,state.zoom-.15);dirty=true;};
  document.getElementById('viewReset').onclick=()=>{state.yaw=.35;state.pitch=.52;state.zoom=1;dirty=true;};
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*(3-2*t);
  function tween(duration, update) {
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) duration=Math.min(duration,300);
    const token=++animation, start=performance.now();
    running=true;
    return new Promise(resolve=>{
      function step(now){
        if(token!==animation){resolve(false);return;}
        const t=Math.min(1,(now-start)/duration); update(t);
        dirty=true;
        if(t<1) requestAnimationFrame(step); else {running=false;resolve(true);}
      }
      requestAnimationFrame(step);
    });
  }
  function path(points,t){
    const k=Math.min(points.length-2,Math.floor(t*(points.length-1))), f=smooth(t*(points.length-1)-k);
    return points[k].map((v,i)=>mix(v,points[k+1][i],f));
  }
  async function test(id,drawOnly=false) {
    if(running) return false;
    const b=homes[id], home=homes.dropper, paper=homes.paper;
    const dip=[b[0],.43,b[2]], above=[b[0],1.52,b[2]], dest=[paper[0]+(id==='acid'?.08:.46),.44,paper[2]];
    const alreadyDrawn=state.dropColor===id;
    state.dropColor=null;
    if(alreadyDrawn&&!drawOnly) state.dropColor=id;
    const ok=await tween(drawOnly?1400:3600,t=>{
      if(drawOnly){
        state.drop=path([home,above,dip,home],t); state.dropRot=mix(-1.12,0,Math.sin(Math.PI*t));
        state.bulbPress=Math.max(0,1-Math.abs(t-.48)/.18);
        if(t>.45) state.dropColor=id;
      } else {
        state.drop=path(alreadyDrawn?[home,dest,dest,home]:[home,above,dip,above,dest,dest,home],t);
        state.dropRot=-1.12*Math.max(0,1-Math.sin(Math.PI*t)*2.7);
        if(!alreadyDrawn) state.dropColor=t>.28&&t<.91?id:null;
        const dropStart=alreadyDrawn?.43:.70, dropEnd=alreadyDrawn?.56:.82;
        state.bulbPress=Math.max(0,1-Math.abs(t-(alreadyDrawn?.49:.76))/.07);
        if(t>=dropStart&&t<dropEnd){const f=((t-dropStart)/(dropEnd-dropStart)*state.amounts.drops)%1;state.fallingDrop=[dest[0],mix(.42,.13,f),dest[2]];}
        else state.fallingDrop=null;
        state.wetId=id;
        state.wetProgress=t<dropEnd?0:Math.min(1,(t-dropEnd)/.14);
        if(t>=dropEnd) state.colors[id]=true;
      }
    });
    if(ok){state.drop=home.slice();state.dropRot=-1.12;state.fallingDrop=null;state.bulbPress=0;
      state.wetId=null;state.wetProgress=0;if(!drawOnly)state.dropColor=null;dirty=true;}
    return ok;
  }
  async function lift(kind){
    if(running) return false;
    return tween(1100,t=>{state[kind==='paper'?'paperLift':kind==='rack'?'rackLift':'beakerLift']=Math.sin(Math.PI*t)*.65;});
  }
  async function extraAction(action,id){
    if(!extra || running) return false;
    if(action==='pour' && solubility && !expState.sample && ['acid','base'].includes(id)){
      const home=homes[id], water=homes.paper;
      const ok=await tween(2700,t=>{
        const f=Math.max(0,Math.min(1,(t-.38)/.29));
        const pos=path([home,[home[0],1.25,home[2]],[water[0]-.22,1.52,water[2]],[water[0]-.22,1.52,water[2]],home],t);
        const tilt=Math.sin(Math.PI*Math.max(0,Math.min(1,(t-.25)/.52)))*-1.18;
        expState.pour={id,pos,tilt,fall:f};
        if(f>=1) expState.sample=id;
      });
      if(ok){expState.sample=id;expState.pour=null;dirty=true;}
      return ok;
    }
    if(action==='stir' && solubility && expState.sample){
      const water=homes.paper, home=homes.dropper, start=expState.dissolved;
      const ok=await tween(3200,t=>{
        let p;
        if(t<.2) p=path([home,[water[0],1.20,water[2]]],t/.2);
        else if(t>.8) p=path([[water[0],.22,water[2]],home],(t-.8)/.2);
        else {
          const f=(t-.2)/.6,a=f*Math.PI*6, r=.19*Math.sin(Math.PI*f);
          p=[water[0]+Math.sin(a)*r,.22,water[2]+Math.cos(a)*r];
        }
        expState.rod=p;
        expState.rodAngle=-1.12+Math.min(1,t/.2,(1-t)/.2);
        expState.stir=Math.max(0,Math.min(1,(t-.2)/.6));
        if(expState.sample==='acid') expState.dissolved=start+(1-start)*smooth(expState.stir);
      });
      if(ok){expState.rod=null;expState.stir=0;dirty=true;}
      return ok;
    }
    if(action==='dye' && diffusion && !expState.dye && ['acid','base'].includes(id)){
      const b=homes[id], home=homes.dropper, water=homes.paper;
      const ok=await tween(3500,t=>{
        const dest=[water[0],1.23,water[2]];
        state.drop=path([home,[b[0],1.4,b[2]],[b[0],.43,b[2]],[b[0],1.4,b[2]],dest,dest,home],t);
        state.dropRot=-1.12*Math.max(0,1-Math.sin(Math.PI*t)*2.7);
        state.dropColor=t>.3&&t<.9?id:null;
        state.bulbPress=Math.max(0,1-Math.abs(t-.76)/.07);
        if(t>=.7&&t<.82){expState.dye=id;expState.dyeDrop=[water[0],1.20-(t-.7)/.12*.49,water[2]];}
        else expState.dyeDrop=null;
        if(t>=.82){expState.dye=id;expState.cloud=.12;}
      });
      if(ok){state.drop=home.slice();state.dropRot=-1.12;state.dropColor=null;state.bulbPress=0;expState.dyeDrop=null;dirty=true;}
      return ok;
    }
    if(action==='wait' && diffusion && expState.dye && expState.cloud<1){
      const start=expState.cloud, end=Math.min(1,start+.30);
      return tween(1600,t=>{expState.cloud=start+(end-start)*smooth(t);});
    }
    return false;
  }
  function reset(){
    animation++;running=false;state.selected=null;state.colors={};state.drop=homes.dropper.slice();state.dropRot=-1.12;dirty=true;
    state.dropColor=null;state.fallingDrop=null;state.paperLift=0;state.rackLift=0;state.beakerLift=0;state.bulbPress=0;state.wetId=null;state.wetProgress=0;toolPulse=null;
    Object.assign(expState,{sample:null,stir:0,dissolved:0,cloud:0,pour:null,rod:null,dye:null,dyeDrop:null});
  }
  function focusMobile(id){
    if(!window.matchMedia?.('(max-width:760px), (pointer:coarse) and (max-height:540px)').matches) return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView?.({block:'center',behavior:reduced?'auto':'smooth'});
  }
  window.Lab3D={select:id=>{state.selected=id;dirty=true;},setGuide:ids=>{guideIds=ids;dirty=true;},
    pulseTool:id=>{toolPulse={id,start:performance.now()};dirty=true;},
    setAmounts:v=>{Object.assign(state.amounts,v);dirty=true;},test,lift,extraAction,reset,focusMobile,get busy(){return running;}};
  if(crystal) window.Lab3D.updateCrystal=values=>{Object.assign(crystalState,values);dirty=true;};
})();
