// Lightweight, self-contained 3D optical bench renderer.
(() => {
  const canvas=document.querySelector('#opticsCanvas');
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true});
  const fallback=gl?null:canvas.getContext('2d');
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);};
  const mul=(a,b)=>{const o=new Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;};
  const transform=(p,s,angle=0)=>{const c=Math.cos(angle),t=Math.sin(angle);return [c*s[0],0,-t*s[0],0,0,s[1],0,0,t*s[2],0,c*s[2],0,...p,1];};
  const look=(eye,at)=>{const z=norm(sub(eye,at)),x=norm(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];};
  const perspective=(aspect)=>{const f=1/Math.tan(38*Math.PI/360),n=.1,far=80;return [f/aspect,0,0,0,0,f,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0];};
  function mesh(tris){const v=[];for(const [a,b,c] of tris){const n=norm(cross(sub(b,a),sub(c,a)));for(const p of [a,b,c])v.push(...p,...n);}return new Float32Array(v);}
  function box(){const p=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];return mesh([[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]].flatMap(([a,b,c,d])=>[[p[a],p[b],p[c]],[p[a],p[c],p[d]]]));}
  function lathe(profile,n=32){const t=[];for(let j=0;j<profile.length-1;j++)for(let i=0;i<n;i++){
    const pt=(k,a)=>[profile[k][0]*Math.cos(a),profile[k][1],profile[k][0]*Math.sin(a)];
    const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
    t.push([pt(j,a),pt(j+1,a),pt(j+1,b)],[pt(j,a),pt(j+1,b),pt(j,b)]);
  }return mesh(t);}
  const shapes={box:box(),cyl:lathe([[0,-.5],[.5,-.5],[.5,.5],[0,.5]]),
    ring:lathe([[.44,-.5],[.5,-.5],[.5,.5],[.44,.5],[.44,-.5]]),
    flask:lathe([[0,0],[.32,0],[.46,.08],[.49,.24],[.43,.43],[.29,.60],[.14,.76],[.12,.94],[.15,.95],[.15,1],[.10,1],[.10,.78]]),
    knob:lathe([[0,-.5],[.46,-.5],[.5,-.3],[.5,.30],[.4,.5],[0,.5]])};
  // Rounded instrument housings are assembled from a central body and edge rails.
  let program,loc={},buffers={};
  if(gl){
    const vert='attribute vec3 p; attribute vec3 n; uniform mat4 vp; uniform mat4 model; varying vec3 N; varying vec3 P; void main(){vec4 w=model*vec4(p,1.); P=w.xyz; N=normalize(n/vec3(dot(model[0].xyz,model[0].xyz),dot(model[1].xyz,model[1].xyz),dot(model[2].xyz,model[2].xyz))*mat3(model)); gl_Position=vp*w;}';
    // Normal transform is supplied explicitly to keep nonuniform scales correct.
    const vs=vert.replace('N=normalize(n/vec3(dot(model[0].xyz,model[0].xyz),dot(model[1].xyz,model[1].xyz),dot(model[2].xyz,model[2].xyz))*mat3(model));','N=normalize(mat3(model)*(n/vec3(dot(model[0].xyz,model[0].xyz),dot(model[1].xyz,model[1].xyz),dot(model[2].xyz,model[2].xyz))));');
    const fs='precision mediump float; varying vec3 N; varying vec3 P; uniform vec4 color; uniform vec3 eye; void main(){vec3 n=normalize(N); if(!gl_FrontFacing)n=-n; vec3 l=normalize(vec3(-3.,7.,4.)); vec3 v=normalize(eye-P); float d=max(dot(n,l),0.); float h=pow(max(dot(n,normalize(l+v)),0.),40.); vec3 c=color.rgb*(.46+.43*d+.13*max(dot(n,normalize(vec3(4.,2.,-3.))),0.))+vec3(.18)*h; gl_FragColor=vec4(c,color.a);}';
    function shader(type,src){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
    program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    for(const k of ['vp','model','color','eye'])loc[k]=gl.getUniformLocation(program,k);
    loc.p=gl.getAttribLocation(program,'p');loc.n=gl.getAttribLocation(program,'n');
    for(const [k,data] of Object.entries(shapes)){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);buffers[k]=b;}
  }
  const metal=[.55,.64,.63,1], dark=[.12,.20,.21,1], body=[.79,.83,.78,1], edge=[.24,.35,.34,1],
    brass=[.68,.49,.27,1], glass=[.68,.88,.89,.23], white=[.91,.91,.82,1], screen=[.10,.26,.28,1];
  const items={instrument:[1.05,0,-.55],pipette:[-3.05,0,1.1],rack:[-1.6,0,-.75],
    flask:[-3.15,0,-1.7],cuvette:[-.4,0,1.55],timer:[3.08,0,1.55],standards:[-1.7,0,1.35]};
  const names={instrument:'เครื่องวัดการดูดกลืนแสง',pipette:'ไมโครปิเปต',rack:'ชั้นวางมาตรฐาน',
    flask:'ขวดวัดปริมาตร',cuvette:'คิวเวต',timer:'ตัวจับเวลา',standards:'ขวดสารมาตรฐาน'};
  const extents={instrument:[1.7,1.1,1.1],pipette:[.4,1.6,.55],rack:[1,.0,1.45],
    flask:[.45,1.6,.45],cuvette:[.38,1,.35],timer:[.52,.4,.35],standards:[.65,.95,.35]};
  const tag=document.createElement('div');
  tag.className='object-focus-tag';tag.setAttribute('aria-hidden','true');
  canvas.parentElement.appendChild(tag);
  let state={phase:'ready',progress:0,absorbance:0,color:[.16,.42,.83],sample:0}, yaw=.39,pitch=.59,zoom=1,selected='',dirty=true,vp,eye;
  let commands=[], group='', lifts={},liftVelocity={},guideIds=[];
  let visualTime=0,visualProgress=0;
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  function hingedPanel(hinge,offset,size,angle,color){
    const c=Math.cos(angle),s=Math.sin(angle);
    const center=[hinge[0]+offset[0],hinge[1]+offset[1]*c-offset[2]*s+(lifts[group]||0),hinge[2]+offset[1]*s+offset[2]*c];
    const rotation=[1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];
    commands.push({shape:'box',m:mul(transform(center,[1,1,1]),mul(rotation,transform([0,0,0],size))),c:color});
  }
  function add(shape,p,s,c,a=0){commands.push({shape,m:transform([p[0],p[1]+(lifts[group]||0),p[2]],s,a),c});}
  const B=(p,s,c,a=0)=>add('box',p,s,c,a);
  const C=(p,s,c)=>add('cyl',p,s,c);
  const R=(p,s,c)=>add('ring',p,s,c);
  function vial(x,z,col,level=.65,y=0){
    C([x,y+.045,z],[.32,.09,.32],metal);
    if(level>0)C([x,y+.09+level*.35,z],[.265,level*.7,.265],col);
    R([x,y+.46,z],[.32,.78,.32],glass);R([x,y+.85,z],[.33,.035,.33],metal);
  }
  function cuvette(x,y,z,col,filled=true){
    B([x,y+.04,z],[.37,.08,.37],metal);
    if(filled)B([x,y+.37,z],[.29,.59,.29],col);
    for(const dx of [-.17,.17])B([x+dx,y+.45,z],[.025,.85,.36],glass);
    for(const dz of [-.17,.17])B([x,y+.45,z+dz],[.34,.85,.025],glass);
    B([x-.13,y+.46,z+.185],[.015,.69,.012],[.85,.95,.93,.8]);
  }
  function scene(){
    commands=[];group='';
    B([0,-1.12,0],[36,.12,36],[.64,.68,.64,1]);
    B([0,-.20,0],[8.8,.35,4.9],edge);B([0,-.025,0],[8.72,.10,4.82],[.79,.77,.67,1]);
    B([0,-.28,2.45],[8.8,.045,.035],brass);
    for(const x of [-4,4])for(const z of [-2,2])B([x,-.65,z],[.2,.9,.2],edge);
    // Subtle contact plates beneath instruments.
    for(const [id,[x,,z]] of Object.entries(items)){
      const active=selected===id, wide=id==='instrument';
      C([x,.035,z],wide?[2.5,.012,1.8]:[.62,.012,.62],[.50,.54,.48,1]);
      if(guideIds.includes(id)&&!active){
        if(wide){
          for(const dz of [-1.12,1.12])B([x,.055,z+dz],[3.45,.025,.045],[.94,.68,.29,.8]);
          for(const dx of [-1.72,1.72])B([x+dx,.055,z],[.045,.025,2.24],[.94,.68,.29,.8]);
        }else R([x,.05,z],[.92,.018,.92],[.94,.68,.29,.8]);
      }
      if(active){
        const glow=[.94,.68,.29,.88], halo=[.95,.76,.40,.23];
        if(wide){
          for(const dz of [-1.12,1.12])B([x,.055,z+dz],[3.45,.025,.045],glow);
          for(const dx of [-1.72,1.72])B([x+dx,.055,z],[.045,.025,2.24],glow);
        }else{
          R([x,.055,z],[.94,.022,.94],glow);
          R([x,.047,z],[1.10,.012,1.10],halo);
        }
      }
    }
    // Spectrophotometer, sample compartment, lid, display and controls.
    group='instrument';
    const x=1.12,z=-.57;
    B([x,.14,z],[3.28,.22,2.20],dark);B([x,.47,z],[3.18,.53,2.12],body);
    B([x,.75,z],[3.10,.08,2.04],metal);
    // Machined seams, feet and fine trim around the optical housing.
    B([x,.29,z+1.064],[3.08,.025,.018],brass);
    B([x,.70,z+1.066],[3.02,.018,.016],edge);
    for(const dx of [-1.42,1.42])for(const dz of [-.90,.90]){
      C([x+dx,.055,z+dz],[.22,.09,.22],dark);
      C([x+dx,.80,z+dz],[.075,.015,.075],dark);
    }
    B([x-.65,.81,z-.22],[1.45,.10,1.45],dark);
    B([x-.65,.88,z-.22],[1.25,.06,1.25],edge);
    const loading=['load','blankLoad','standardLoad'].includes(state.phase)&&(state.running||state.progress>0);
    const p=visualProgress,cycle=state.phase==='standardLoad'?Math.min(4,Math.floor(p*5)):0;
    const local=state.phase==='standardLoad'?Math.min(1,p*5-cycle):p;
    const lid=loading?(reduced?1:Math.min(ease(p/.14),ease((1-p)/.14))):0;
    hingedPanel([x-.65,.98,z-.94],[0,0,.72],[1.46,.17,1.45],-1.25*lid,body);
    hingedPanel([x-.65,.98,z-.94],[0,.096,.72],[.82,.025,.07],-1.25*lid,brass);
    if(loading){
      const travel=reduced?1:local<.5?ease((local-.10)/.36):1-ease((local-.54)/.36);
      const sx=state.phase==='standardLoad'?-2.38+cycle*.38:-.48,sz=state.phase==='standardLoad'?-.85:1.58;
      const sy=state.phase==='standardLoad'?1.04:.10, arc=Math.sin(Math.PI*travel)*.66;
      cuvette(sx+(x-.65-sx)*travel,sy+(.88-sy)*travel+arc,sz+(z-.22-sz)*travel,
        [...state.color,.30+cycle*.12],state.phase!=='blankLoad');
    }
    B([x+.79,.825,z-.22],[1.13,.09,1.43],dark);
    B([x+.79,.88,z-.44],[.94,.035,.72],screen);
    // Screen segments and status LEDs.
    for(let i=0;i<4;i++)B([x+.43+i*.17,.904,z-.64],[.10,.008,.025],[.38,.82,.72,1]);
    for(let i=0;i<7;i++){const scan=state.running&&!reduced?Math.sin(visualTime*3-i*.7)*.5+.5:0;
      const h=.05+((i*13+Math.round(state.absorbance*20))%7)*.025+scan*.065;
      B([x+.40+i*.105,.905,z-.18-h/2],[.045,.009,h],[.32,.73,.62,1]);}
    for(let i=0;i<3;i++)C([x+.48+i*.29,.90,z+.32],[.16,.07,.16],i===0?brass:metal);
    for(let i=0;i<9;i++)B([x-1.28+i*.14,.43,z+1.07],[.055,.18,.018],edge);
    for(let i=0;i<12;i++)B([x-1.47,.40,z-.76+i*.13],[.018,.16,.045],edge);
    C([x+1.30,.44,z+1.07],[.10,.10,.08],[.28,.69,.47,1]);
    // Sample rack with individually colored calibration standards.
    group='rack';
    B([-1.62,.12,-.85],[2.0,.17,1.05],edge);
    B([-1.62,.48,-.85],[2.0,.10,1.05],metal);
    for(let i=0;i<5;i++){
      const xx=-2.38+i*.38;
      C([xx,.54,-.85],[.29,.018,.29],dark);
      vial(xx,-.85,[...state.color,.20+i*.14],.61,.48);
    }
    // Volumetric flask, graduation and stopper.
    group='flask';
    add('flask',[-3.21,.07,-1.57],[.87,1.44,.87],glass);
    C([-3.21,.25,-1.57],[.68,.32,.68],[...state.color,.43]);
    C([-3.21,1.51,-1.57],[.23,.17,.23],brass);
    // Adjustable pipette on a stand.
    group='pipette';
    B([-3.27,.10,.88],[.75,.13,1.10],metal);
    C([-3.47,.80,.88],[.07,1.35,.07],edge);
    B([-3.18,1.39,.88],[.54,.08,.14],brass);
    const prep=state.phase==='prepare'&&state.running&&!reduced?Math.sin(Math.PI*p):0;
    const px=-3+prep*(-.21),pz=.88+prep*(-2.45),py=prep*.42;
    C([px,1.02+py,pz],[.17,.77,.17],body);
    C([px,.54+py,pz],[.08,.28,.08],edge);
    C([px,.36+py,pz],[.045,.14,.045],glass);
    C([px,1.46+py-.06*Math.sin(p*Math.PI*4)*prep,pz],[.18,.13,.18],brass);
    if(prep>.8)C([px,.25+py-((p*8)%1)*.14,pz],[.035,.065,.035],[...state.color,.8]);
    // Sample cuvette and blank/reference standards.
    group='cuvette';
    B([-.48,.055,1.58],[.76,.09,.68],edge);
    if(!loading||state.phase==='standardLoad')cuvette(-.48,.10,1.58,[...state.color,.75]);
    group='standards';
    B([-1.75,.06,1.52],[1.25,.08,.70],metal);
    for(let i=0;i<3;i++)vial(-2.14+i*.40,1.52,[...state.color,.23+i*.20],.45,.10);
    // Timer with dial and tactile controls.
    group='timer';
    B([3.12,.13,1.52],[1.04,.19,.70],edge);
    B([3.12,.24,1.52],[.96,.07,.64],body);
    B([3.02,.285,1.48],[.58,.025,.35],screen);
    for(let i=0;i<3;i++)B([2.85+i*.17,.303,1.48],[.09,.01,.13],[.43,.81,.66,1]);
    C([3.48,.31,1.68],[.13,.06,.13],brass);
    group='instrument';
    if(loading){
      // A visible optical path through the open sample chamber.
      B([x-.65,1.02,z-.22],[1.18,.025,.035],[.30,.72,.98,.55]);
      C([x-1.18+((p*6)%1)*1.05,1.02,z-.22],[.075,.075,.075],[.42,.85,1,.85]);
    }
    if(state.phase==='settle'){
      const pulse=.55+.35*Math.sin(state.progress*30);
      C([3.48,.35,1.68],[.06,.025,.06],[.35,.85,.58,pulse]);
    }
  }
  function project(p){const q=[...p,1],o=[0,0,0,0];for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[r]+=vp[k*4+r]*q[k];return [(o[0]/o[3]*.5+.5)*canvas.clientWidth,(.5-o[1]/o[3]*.5)*canvas.clientHeight];}
  function draw(){
    dirty=false;const d=Math.min(devicePixelRatio||1,1.7),w=Math.max(1,Math.round(canvas.clientWidth*d)),h=Math.max(1,Math.round(canvas.clientHeight*d));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const aspect=w/h,r=10.5*Math.max(1,1.38/aspect)/zoom,cp=Math.cos(pitch);
    eye=[Math.sin(yaw)*r*cp,.25+Math.sin(pitch)*r,Math.cos(yaw)*r*cp];
    vp=mul(perspective(aspect),look(eye,[0,.25,0]));scene();
    if(selected&&items[selected]){
      const [x,,z]=items[selected],height=extents[selected][1]+(lifts[selected]||0)+.18;
      const [px,py]=project([x,height,z]);
      tag.textContent=names[selected];tag.style.display='block';
      tag.style.left=clamp(px,Math.min(85,canvas.clientWidth/2),Math.max(canvas.clientWidth-85,canvas.clientWidth/2))+'px';
      tag.style.top=clamp(py,30,canvas.clientHeight-10)+'px';
    }else tag.style.display='none';
    if(gl){gl.viewport(0,0,w,h);gl.clearColor(.79,.81,.74,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
      gl.uniformMatrix4fv(loc.vp,false,vp);gl.uniform3fv(loc.eye,eye);gl.enable(gl.DEPTH_TEST);
      const opaque=commands.filter(o=>o.c[3]>=1),alpha=commands.filter(o=>o.c[3]<1);
      alpha.sort((a,b)=>Math.hypot(...sub(b.m.slice(12,15),eye))-Math.hypot(...sub(a.m.slice(12,15),eye)));
      function render(o){gl.bindBuffer(gl.ARRAY_BUFFER,buffers[o.shape]);gl.enableVertexAttribArray(loc.p);gl.enableVertexAttribArray(loc.n);
        gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(loc.n,3,gl.FLOAT,false,24,12);
        gl.uniformMatrix4fv(loc.model,false,o.m);gl.uniform4fv(loc.color,o.c);gl.drawArrays(gl.TRIANGLES,0,shapes[o.shape].length/6);}
      gl.disable(gl.BLEND);gl.depthMask(true);opaque.forEach(render);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);alpha.forEach(render);gl.depthMask(true);
    }else if(fallback){
      // Project triangles for browsers without WebGL.
      fallback.fillStyle='#c9cdbd';fallback.fillRect(0,0,w,h);
      const tris=[];
      for(const o of commands){const data=shapes[o.shape],m=mul(vp,o.m);
        for(let i=0;i<data.length;i+=18){const pts=[];let depth=0;
          for(let j=0;j<3;j++){const k=i+j*6,x=data[k],y=data[k+1],z=data[k+2],cw=m[3]*x+m[7]*y+m[11]*z+m[15];
            if(cw<=.1)break;pts.push([(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/cw)*w/2,(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/cw)*h/2]);depth+=cw;}
          if(pts.length===3){const light=.64+.28*Math.abs(data[i+4]);tris.push({pts,depth,c:o.c.map((v,k)=>k<3?Math.round(v*light*255):v)});}
        }}
      tris.sort((a,b)=>b.depth-a.depth);
      for(const {pts,c} of tris){fallback.fillStyle='rgba('+c.join(',')+')';fallback.beginPath();fallback.moveTo(...pts[0]);fallback.lineTo(...pts[1]);fallback.lineTo(...pts[2]);fallback.closePath();fallback.fill();}
    }
  }
  let previous=0,lastDraw=0;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function loop(now){
    const dt=Math.min(.05,Math.max(0,(now-previous)/1000));previous=now;
    visualTime=now/1000;
    visualProgress=clamp(state.progress+(state.running&&!reduced?(now-(state.updatedAt||now))/1000*state.rate:0),0,1);
    if(state.running&&!reduced)dirty=true;
    for(const id of Object.keys(items)){
      const target=selected===id?(id==='instrument'?.42:.68):0;
      const old=lifts[id]||0, v=reduced?0:(liftVelocity[id]||0)+((target-old)*155-(liftVelocity[id]||0)*20)*dt;
      const next=reduced?target:old+v*dt;liftVelocity[id]=v;
      if(Math.abs(next-target)>.0005||Math.abs(v)>.002){lifts[id]=next;dirty=true;}
      else if(old!==target){lifts[id]=target;liftVelocity[id]=0;dirty=true;}
    }
    if(dirty&&now-lastDraw>(gl?30:85)){draw();lastDraw=now;}requestAnimationFrame(loop);
  }requestAnimationFrame(loop);
  new ResizeObserver(()=>dirty=true).observe(canvas);
  let pointers=new Map(),start=null,pinch=0,baseZoom=1,orbit=false;
  const dist=()=>{const [a,b]=[...pointers.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
  canvas.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);
    if(pointers.size===1)start={x:e.clientX,y:e.clientY,moved:false};else{pinch=dist();baseZoom=zoom;start=null;}});
  canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;
    const old=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size>1&&orbit){zoom=clamp(baseZoom*dist()/Math.max(1,pinch),.75,1.65);dirty=true;return;}
    if(!start)return;if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)start.moved=true;
    if(start.moved&&(e.pointerType!=='touch'||orbit)){yaw-=(e.clientX-old.x)*.008;pitch=clamp(pitch+(e.clientY-old.y)*.006,.20,1.15);dirty=true;}});
  canvas.addEventListener('pointerup',e=>{if(start&&!start.moved&&vp){const rect=canvas.getBoundingClientRect(),px=e.clientX-rect.left,py=e.clientY-rect.top;
    let best='',d=Infinity;
    for(const [id,[x,,z]] of Object.entries(items)){
      const [rx,h,rz]=extents[id],lift=lifts[id]||0,pts=[];
      for(const xx of [x-rx,x+rx])for(const yy of [lift,lift+Math.max(.4,h)])for(const zz of [z-rz,z+rz])pts.push(project([xx,yy,zz]));
      const l=Math.min(...pts.map(p=>p[0]))-7,r=Math.max(...pts.map(p=>p[0]))+7;
      const t=Math.min(...pts.map(p=>p[1]))-7,b=Math.max(...pts.map(p=>p[1]))+7;
      if(px<l||px>r||py<t||py>b)continue;
      const score=Math.hypot((px-(l+r)/2)/(r-l),(py-(t+b)/2)/(b-t));
      if(score<d){d=score;best=id;}
    }
    if(best)window.dispatchEvent(new CustomEvent('optics-select',{detail:best}));}
    pointers.delete(e.pointerId);start=null;});
  canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);start=null;});
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom-e.deltaY*.001,.75,1.65);dirty=true;},{passive:false});
  document.querySelector('#orbit').onclick=()=>{orbit=!orbit;canvas.classList.toggle('orbit-on',orbit);document.querySelector('#orbit').setAttribute('aria-pressed',String(orbit));};
  document.querySelector('#zoomPlus').onclick=()=>{zoom=clamp(zoom+.15,.75,1.65);dirty=true;};
  document.querySelector('#zoomMinus').onclick=()=>{zoom=clamp(zoom-.15,.75,1.65);dirty=true;};
  document.querySelector('#viewHome').onclick=()=>{yaw=.39;pitch=.59;zoom=1;dirty=true;};
  window.OpticsScene={update:v=>{Object.assign(state,v);state.updatedAt=performance.now();dirty=true;},
    setGuide:ids=>{guideIds=ids;dirty=true;},select:id=>{selected=id;dirty=true;}};
})();
