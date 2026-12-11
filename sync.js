/* Синхронизация на настройките между устройствата.
   Ключовете от KEYS (настройки, ★ по подразбиране, шаблони и стойности за батерии) се пазят и на сървъра (/api/prefs).
   При отваряне: изтегля по-новото от сървъра. При промяна тук: изпраща я (след 1,5 s). Ако няма връзка – опитва пак при следващо отваряне.
   Състояние в pvplaner.sync: {ключ:{t:време на сървъра, d:1 = има неизпратена промяна}}. */
(function(){
  var API="https://pv-planer.netlify.app/api/prefs",SK="pvplaner.sync",
      KEYS=["pvplaner.settings","pvplaner.defaults","pvplaner.btpl","pvplaner.breg"];
  var LS;try{LS=window.localStorage;LS.getItem(SK)}catch(e){return}
  var P=Storage.prototype,oSet=P.setItem,oRem=P.removeItem,oGet=P.getItem,busy=false,timer=null,sending=false;
  function st(){try{return JSON.parse(oGet.call(LS,SK)||"{}")||{}}catch(e){return{}}}
  function put(s){try{oSet.call(LS,SK,JSON.stringify(s))}catch(e){}}
  function dirty(k){var s=st();s[k]=Object.assign({},s[k],{d:1});put(s);clearTimeout(timer);timer=setTimeout(push,1500)}
  P.setItem=function(k,v){oSet.call(this,k,v);if(this===LS&&!busy&&KEYS.indexOf(k)>=0)dirty(k)};
  P.removeItem=function(k){oRem.call(this,k);if(this===LS&&!busy&&KEYS.indexOf(k)>=0)dirty(k)};
  function push(){
    if(sending){clearTimeout(timer);timer=setTimeout(push,1500);return}
    var s=st(),items={},sent={},n=0;
    KEYS.forEach(function(k){if(s[k]&&s[k].d){var v=oGet.call(LS,k);items[k]={v:v};sent[k]=v;n++}});
    if(!n)return;sending=true;
    fetch(API,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:items})})
      .then(function(r){return r.ok?r.json():null}).then(function(j){
        if(!j||!j.items)return;var s=st();
        Object.keys(j.items).forEach(function(k){var e=s[k]||{};e.t=j.items[k];if(oGet.call(LS,k)===sent[k])delete e.d;s[k]=e});
        put(s);
      }).catch(function(){}).then(function(){sending=false});
  }
  function pull(){
    return fetch(API+"?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(j){
      if(!j||!j.items)return;var srv=j.items,s=st(),changed=[],up=false;
      KEYS.forEach(function(k){
        var x=srv[k],e=s[k]||{},lv=oGet.call(LS,k);
        if(e.d){up=true;return}                                   // промяна оттук, още неизпратена – тя печели
        if(x&&x.t>(e.t||0)){                                      // по-ново на сървъра
          if(x.v!==lv){busy=true;try{if(x.v===null)oRem.call(LS,k);else oSet.call(LS,k,x.v)}catch(_){}busy=false;changed.push(k)}
          e.t=x.t;s[k]=e;
        }else if(!x&&!e.t&&lv!==null){e.d=1;s[k]=e;up=true}       // първо устройство: качва каквото има
      });
      put(s);if(up)push();
      if(changed.length)try{window.dispatchEvent(new CustomEvent("pvprefs",{detail:changed}))}catch(_){}
    }).catch(function(){});
  }
  window.pvPrefsSync={pull:pull,push:push,keys:KEYS};
  pull();
  document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")pull();else{var s=st();if(KEYS.some(function(k){return s[k]&&s[k].d})){clearTimeout(timer);push()}}});
})();
