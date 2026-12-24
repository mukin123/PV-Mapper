/* Лог на грешки: записва неуловени грешки, отхвърлени обещания и console.error в localStorage (последните 100),
   за да може при проблем да се копира или изтегли от ⚙ Настройки → Лог на грешки. Нищо не се праща на сървър. */
(function(){
  var KEY="pvplaner.errlog",MAX=100,busy=false;
  function load(){try{var a=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(a)?a:[]}catch(_){return[]}}
  function save(a){try{localStorage.setItem(KEY,JSON.stringify(a))}catch(_){try{localStorage.setItem(KEY,JSON.stringify(a.slice(-20)))}catch(__){}}}
  function str(x){
    if(x==null)return String(x);
    if(x instanceof Error)return x.message||String(x);
    if(typeof x==="string")return x;
    try{return JSON.stringify(x)}catch(_){return String(x)}
  }
  function add(type,msg,stack,where){
    if(busy)return;busy=true;
    try{
      var a=load(),m=String(msg||"").slice(0,600),last=a[a.length-1];
      if(last&&last.type===type&&last.msg===m){last.n=(last.n||1)+1;last.t=new Date().toISOString()}
      else a.push({t:new Date().toISOString(),type:type,msg:m,stack:String(stack||"").slice(0,1500),where:where||"",page:location.pathname,n:1});
      if(a.length>MAX)a=a.slice(-MAX);
      save(a);
    }catch(_){}
    busy=false;
  }
  window.addEventListener("error",function(e){
    if(!e.message&&e.target&&e.target!==window)return; /* неуспешно зареждане на ресурс (карти и др.) не е грешка в кода */
    add("error",e.message,e.error&&e.error.stack,(e.filename||"")+":"+(e.lineno||0)+":"+(e.colno||0));
  });
  window.addEventListener("unhandledrejection",function(e){
    var r=e.reason;add("promise",str(r),r&&r.stack);
  });
  var ce=console.error;
  console.error=function(){
    try{add("console",Array.prototype.map.call(arguments,str).join(" "))}catch(_){}
    return ce.apply(console,arguments);
  };
  function text(){
    var a=load(),h="PV Планер – лог на грешки\n"+new Date().toISOString()+"\n"+navigator.userAgent+"\n"+location.href+"\nЗаписи: "+a.length+"\n\n";
    return h+a.map(function(x){return"["+x.t+"] "+x.type+(x.n>1?" ×"+x.n:"")+": "+x.msg+(x.where?"\n  при "+x.where:"")+(x.stack?"\n"+x.stack.replace(/^/gm,"  "):"")}).join("\n\n");
  }
  window.pvErrLog={get:load,text:text,add:add,clear:function(){try{localStorage.removeItem(KEY)}catch(_){}}};
})();
