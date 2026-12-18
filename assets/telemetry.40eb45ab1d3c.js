
/* V67 N002 — local-only diagnostics. No analytics, credentials, or remote calls. */
(function(){
  'use strict';
  const p=performance, marks=Object.create(null), details=Object.create(null);
  const timers=Object.create(null), imageSamples=[], audioSamples=[], errors=[];
  let draw=0,triangles=0,frame=null,playFrame=null,frames=0,hiddenCount=0;
  let inputPending=true,movementPending=true,physicsPending=true;
  const round=n=>Number.isFinite(n)?Math.round(n*1000)/1000:null;
  function mark(name,extra){
    if(Object.hasOwn(marks,name))return false;
    marks[name]=round(p.now());
    if(extra!==undefined)details[name]=extra;
    try{p.mark('neon67:'+name)}catch(_){}
    return true;
  }
  function time(category,ms){
    if(!Number.isFinite(ms)||ms<0)return;
    const a=timers[category]||(timers[category]={count:0,totalMs:0,maxMs:0});
    a.count++;a.totalMs+=ms;a.maxMs=Math.max(a.maxMs,ms);
  }
  function pathName(name){
    if(typeof name!=='string')return null;
    if(name.startsWith('data:'))return '[embedded data]';
    if(name.startsWith('blob:'))return '[local blob]';
    try{const u=new URL(name,document.baseURI);return u.origin===location.origin?u.pathname.split('/').pop()||'index.html':'[external resource]'}catch(_){return '[unknown resource]'}
  }
  function resource(e){
    return {name:pathName(e.name),kind:e.initiatorType||e.entryType,
      startMs:round(e.startTime),responseStartMs:round(e.responseStart),endMs:round(e.responseEnd),
      durationMs:round(e.duration),transferBytes:Number.isFinite(e.transferSize)?e.transferSize:null,
      encodedBodyBytes:Number.isFinite(e.encodedBodySize)?e.encodedBodySize:null,
      decodedBodyBytes:Number.isFinite(e.decodedBodySize)?e.decodedBodySize:null,
      workerStartMs:round(e.workerStart),deliveryType:e.deliveryType||null,
      protocol:e.nextHopProtocol||null};
  }
  try{p.setResourceTimingBufferSize(2048)}catch(_){}
  let resourceOverflow=false;
  try{p.addEventListener('resourcetimingbufferfull',()=>{resourceOverflow=true})}catch(_){}
  const longTasks={supported:false,count:0,totalMs:0,maxMs:0};
  try{
    if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
      longTasks.supported=true;
      const observer=new PerformanceObserver(list=>{for(const t of list.getEntries()){longTasks.count++;longTasks.totalMs+=t.duration;longTasks.maxMs=Math.max(longTasks.maxMs,t.duration)}});
      observer.observe({type:'longtask',buffered:true});
    }
  }catch(_){}
  function problem(where,message){
    if(errors.length<30)errors.push({atMs:round(p.now()),where,message:String(message).replace(/(?:https?:\/\/|file:\/\/)[^\s]+/g,'[url]').slice(0,200)});
  }
  function beginFrame(){draw=triangles=0}
  function drawCall(n){draw++;triangles+=Number.isFinite(n)?Math.max(0,Math.floor(n)):0}
  function frameSubmitted(mode,width,height,spawnValidation){
    frames++;frame={mode,width,height,drawCalls:draw,submittedTriangles:triangles};
    mark('firstFrameSubmitted',frame);
    if(mode==='play'){
      playFrame={...frame};
      mark('firstPlayableFrameSubmitted',playFrame);
      if(physicsPending&&spawnValidation){
        physicsPending=false;mark('physicsSpawnChecked',spawnValidation);
        if(spawnValidation.valid)mark('controlsReadyFrameSubmitted',{...playFrame,spawnValidated:true});
        else problem('spawn-validation','Initial play position failed collision/support check.');
      }
      // This is a CPU submission / availability milestone, not proof pixels reached the screen.
    }
  }
  function acceptInput(kind,amount){
    if(!inputPending||!Number.isFinite(amount)||amount<=0)return;
    inputPending=false;mark('firstGameplayInputProcessed',{kind,amount:round(amount)});
  }
  function moved(distance){
    if(!movementPending||!Number.isFinite(distance)||distance<=.001)return;
    movementPending=false;mark('firstInputDrivenDisplacement',{meters:round(distance)});
  }
  function image(url,start,onload,uploadMs){
    if(imageSamples.length<64)imageSamples.push({name:pathName(url),requestStartMs:round(start),onloadMs:round(onload),requestToLoadMs:round(onload-start),uploadCallbackCpuMs:round(uploadMs)});
    time('imageOnloadUploadCallbackCpu',uploadMs);
  }
  function audio(url,ms){if(audioSamples.length<64)audioSamples.push({name:pathName(url),decodeMs:round(ms)});time('audioDecode',ms)}
  function snapshot(){
    const nav=p.getEntriesByType('navigation')[0];
    const resources=p.getEntriesByType('resource').map(resource);
    const all=nav?[resource(nav),...resources]:resources;
    const at=marks.controlsReadyFrameSubmitted;
    const critical=at===undefined?null:all.filter(r=>r.startMs<=at&&r.endMs>0&&r.endMs<=at);
    const overlapping=at===undefined?null:all.filter(r=>r.startMs<=at&&(r.endMs===0||r.endMs>at));
    function sum(rows,key){if(!rows)return null;return rows.reduce((a,r)=>a+(Number.isFinite(r[key])?r[key]:0),0)}
    const totals=rows=>rows===null?null:{requests:rows.length,transferBytes:sum(rows,'transferBytes'),encodedBodyBytes:sum(rows,'encodedBodyBytes'),decodedBodyBytes:sum(rows,'decodedBodyBytes'),zeroTransferEntries:rows.filter(r=>r.transferBytes===0).length};
    return {schema:1,version:67,clock:'performance.now() relative to navigation time origin (milliseconds)',
      marks:{...marks},details:JSON.parse(JSON.stringify(details)),timers:Object.fromEntries(Object.entries(timers).map(([k,v])=>[k,{count:v.count,totalMs:round(v.totalMs),maxMs:round(v.maxMs)}])),
      navigation:nav?resource(nav):null,resources,resourceOverflow,throughControlsReady:totals(critical),overlappingControlsReady:overlapping,totalResources:totals(all),
      readyToFirstProcessedInputMs:at!==undefined&&marks.firstGameplayInputProcessed!==undefined?round(marks.firstGameplayInputProcessed-at):null,
      startupFromNavigationMs:at??null,requestToControlsReadyMs:at!==undefined&&marks.deployRequested!==undefined?round(at-marks.deployRequested):null,
      firstPaint:p.getEntriesByType('paint').map(e=>({name:e.name,atMs:round(e.startTime)})),
      imageSamples:imageSamples.slice(),audioSamples:audioSamples.slice(),longTasks:{...longTasks,totalMs:round(longTasks.totalMs),maxMs:round(longTasks.maxMs)},
      graphics:{framesSubmitted:frames,lastFrame:frame,lastPlayFrame:playFrame},hiddenCount,errors:errors.slice(),
      environment:{protocol:location.protocol,secureContext:!!window.isSecureContext,viewport:[innerWidth,innerHeight],devicePixelRatio:devicePixelRatio||1,hardwareConcurrency:navigator.hardwareConcurrency||null,deviceMemoryGiB:navigator.deviceMemory||null,userAgent:navigator.userAgent||null,connectionType:navigator.connection?.effectiveType||null,serviceWorkerControlled:!!navigator.serviceWorker?.controller},
      caveats:['V66 still uses an explicit DEPLOY/RESUME gesture; navigation-to-ready includes player waiting.','Ready is the first successful play render submission with validated initial collision support, not actual GPU display presentation or a 4-second pass.','Input processing and first displacement are separate from submitted render; browser physical display latency is not measured.','Image callback time includes CPU texture upload calls/mipmap setup and possible lazy decode; no pure image decode or GPU-upload time is inferred.','Resource Timing transfer bytes include protocol overhead reported by browser; zero may mean cache/local/unsupported. In file:// mode transfer values are not network measures.','Timers cover synchronous shader compile/link API calls, not driver GPU time.','Long tasks and GPU timing are capability dependent; a missing metric is not zero.']};
  }
  function download(data,filename='NEON_SIEGE_V67_PHONE_TEST.json'){
    const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenCount++},{passive:true});
  window.addEventListener('error',e=>problem('window',e.message||'resource error'));
  window.addEventListener('unhandledrejection',e=>problem('unhandledrejection',e.reason));
  window.neonTelemetry67={mark,time,problem,beginFrame,drawCall,frameSubmitted,acceptInput,moved,image,audio,snapshot,download,get needsSpawnCheck(){return physicsPending},get needsInput(){return inputPending},get needsMovement(){return movementPending}};
  mark('htmlBootstrap');
})();

