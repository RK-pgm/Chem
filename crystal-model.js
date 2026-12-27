// Illustrative sucrose/water model. Masses are in grams, time in minutes.
(() => {
  const table=[[0,179],[20,204],[40,238],[60,287],[80,362],[100,487]];
  const rates={slow:.8,medium:2.5,fast:7};
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function solubility(t){
    t=clamp(t,0,100);
    for(let i=1;i<table.length;i++){
      if(t<=table[i][0]){
        const [a,x]=table[i-1],[b,y]=table[i];
        return x+(y-x)*(t-a)/(b-a);
      }
    }
    return table[table.length-1][1];
  }
  function plan(c){
    const hotCapacity=solubility(c.hot)*c.water/100;
    const dissolved=Math.min(c.sugar,hotCapacity);
    const coldCapacity=solubility(c.target)*c.water/100;
    const excess=Math.max(0,dissolved-coldCapacity);
    const ratio=dissolved/coldCapacity;
    const lag=c.seed?0:clamp(14/Math.max(.01,ratio-1),8,90);
    const tau=(c.seed?28:48)/(1+Math.max(0,ratio-1)*1.8)/(c.stir?1.15:1);
    const nuclei=clamp((c.seed?8:4)+(c.rate==='fast'?26:c.rate==='medium'?12:3)+(c.stir?4:0),2,50);
    return {
      dissolved,coldCapacity,excess,ratio,lag,tau,nuclei,
      residue:Math.max(0,c.sugar-dissolved),
      durations:{
        heating:Math.max(4,(c.hot-25)/4+3),filtering:4,
        cooling:Math.max(2,(c.hot-c.target)/rates[c.rate]),growing:c.grow
      }
    };
  }
  function snapshot(c,phase,f=0){
    const p=plan(c); f=clamp(f,0,1);
    const heat=phase==='heating'?f:phase==='prepare'?0:1;
    const cooling=phase==='cooling'?f:['cooled','growing','complete'].includes(phase)?1:0;
    const growing=phase==='growing'?f:phase==='complete'?1:0;
    const temperature=25+(c.hot-25)*heat-(c.hot-c.target)*cooling;
    const growthTime=c.grow*growing;
    const growthFraction=phase==='growing'||phase==='complete'
      ?1-Math.exp(-Math.max(0,growthTime-p.lag)/p.tau):0;
    const mass=p.excess*growthFraction;
    const size=mass>.05?Math.cbrt(mass/p.nuclei):0;
    const dissolved=heat<1?Math.min(c.sugar,solubility(temperature)*c.water/100):p.dissolved-mass;
    const filtered=['filtered','cooling','cooled','growing','complete'].includes(phase)||(phase==='filtering'&&f>.65);
    let kind='ยังไม่เริ่ม';
    if(phase==='complete'){
      if(p.excess<.5) kind='ไม่เกิดผลึก';
      else if(mass<.5) kind='ยังเกิดผลึกน้อยมาก';
      else if(c.rate==='fast'||size<1.1) kind='ผลึกขนาดเล็ก';
      else kind='ผลึกค่อนข้างใหญ่';
    }
    return {temperature,dissolved:Math.max(0,dissolved),mass,size,nuclei:p.nuclei,filtered,
      count:mass>.05?Math.max(1,Math.round(p.nuclei*Math.min(1,growthFraction*3))):0,
      excess:p.excess,ratio:p.ratio,residue:p.residue,kind};
  }
  const api={solubility,plan,snapshot,table};
  globalThis.CrystalModel=api;
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
})();
