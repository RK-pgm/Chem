// Educational Beer–Lambert model for a fictional food-dye solution.
(() => {
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const response=nm=>.08+.92*Math.exp(-.5*((nm-630)/46)**2);
  const ideal=(c,wl,path)=>.032*c*response(wl)*path;
  const instrument=(c,wl,path,settings,index=0)=>{
    const raw=ideal(c,wl,path);
    // Deterministic offsets make repeated runs comparable.
    const noise=.003*Math.sin(index*2.31+1);
    const drift=settings.drift*.0015;
    const bubbles=settings.bubbles?.075*Math.exp(-(settings.settle||10)/45):0;
    return clamp(raw+drift+bubbles+noise,0,2.6);
  };
  function fit(points){
    const n=points.length, mx=points.reduce((s,p)=>s+p.c,0)/n,my=points.reduce((s,p)=>s+p.a,0)/n;
    const xx=points.reduce((s,p)=>s+(p.c-mx)**2,0);
    const slope=points.reduce((s,p)=>s+(p.c-mx)*(p.a-my),0)/xx, intercept=my-slope*mx;
    const ss=points.reduce((s,p)=>s+(p.a-my)**2,0);
    const err=points.reduce((s,p)=>s+(p.a-(slope*p.c+intercept))**2,0);
    return {slope,intercept,r2:ss>0?1-err/ss:0};
  }
  function calculate(c){
    const blank=instrument(0,c.wavelength,c.path,{drift:0,bubbles:false},0);
    const std=[0,5,10,15,20].map((v,i)=>({c:v,a:instrument(v,c.wavelength,c.path,{drift:0,bubbles:false},i)-blank}));
    const line=fit(std), diluted=c.concentration/c.dilution;
    const raw=instrument(diluted,c.wavelength,c.path,{drift:c.drift,bubbles:c.bubbles,settle:c.settle},7)-blank;
    const estimate=Math.max(0,(raw-line.intercept)/line.slope)*c.dilution;
    const error=(estimate-c.concentration)/c.concentration*100;
    let verdict='อยู่ในช่วงสอบเทียบ';
    if(raw>=2.45||diluted>20)verdict='เกินช่วงสอบเทียบ';
    else if(diluted<2)verdict='สัญญาณต่ำ';
    else if((c.bubbles&&c.settle<120)||c.drift>=15)verdict='ควรตรวจสอบคุณภาพ';
    else if(response(c.wavelength)<.35)verdict='ความไวต่ำ';
    return {blank,std,line,diluted,raw,estimate,error,verdict,transmission:100*10**(-raw)};
  }
  const api={response,ideal,fit,calculate};
  globalThis.SpectralModel=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})();
