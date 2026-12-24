var Sig=(function(){
var timer=null,pending=[],log=[],turn=0;
function ema(v,n){var k=2/(n+1),r=[v[0]];for(var i=1;i<v.length;i++)r.push(v[i]*k+r[i-1]*(1-k));return r}
function rsi(c,n){var g=0,l=0,i,d;for(i=1;i<c.length;i++){d=c[i]-c[i-1];if(i<=n){g+=Math.max(d,0)/n;l+=Math.max(-d,0)/n}else{g=(g*(n-1)+Math.max(d,0))/n;l=(l*(n-1)+Math.max(-d,0))/n}}return l?100-100/(1+g/l):100}
// same seven checks as the PC app (strict mode)
function read(c){
 if(localStorage.fast==="1")return quick(c);
 var n=c.length,L=n-1,a=ema(c,9),b=ema(c,21),d=ema(c,50),x=ema(c,12),y=ema(c,26),mc=c.map(function(_,i){return x[i]-y[i]}),sg=ema(mc,9),h=mc[L]-sg[L],hp=mc[L-1]-sg[L-1],r=rsi(c,14),p=c[L];
 var t=c.slice(-20),mean=t.reduce(function(s,v){return s+v})/20,sd=Math.sqrt(t.reduce(function(s,v){return s+(v-mean)*(v-mean)},0)/20),pb=sd?(p-mean+2*sd)/(4*sd):.5,path=0;
 for(var i=n-20;i<n;i++)path+=Math.abs(c[i]-c[i-1]);
 var er=path?Math.abs(p-c[n-21])/path:0;
 var up=[a[L]>b[L]&&b[L]>d[L],b[L]>b[n-4]&&d[L]>=d[n-4]&&p>b[L],h>0&&h>hp,r>=50&&r<=68,pb>.5&&pb<.92,er>=.3,p>c[n-2]&&c[n-2]>c[n-3]];
 var dn=[a[L]<b[L]&&b[L]<d[L],b[L]<b[n-4]&&d[L]<=d[n-4]&&p<b[L],h<0&&h<hp,r<=50&&r>=32,pb<.5&&pb>.08,er>=.3,p<c[n-2]&&c[n-2]<c[n-3]];
 function ok(g,s){var k=g.filter(Boolean).length,u=0,sx=0,sy=0,sxy=0,sxx=0;
  for(var i=n-5;i<n;i++)if(s*(c[i]-c[i-1])>0)u++;
  for(i=0;i<15;i++){var v=c[n-15+i];sx+=i;sy+=v;sxy+=i*v;sxx+=i*i}
  return (k===7||(k===6&&g[0]&&g[1]&&g[2]&&g[5]))&&u>=3&&s*(p-c[n-6])>0&&s*(p-c[n-16])>0&&s*(15*sxy-sx*sy)>0}
 var f=c.filter(function(_,i){return (L-i)%5===0}),f9=ema(f,9),f21=ema(f,21),m5=f9[f9.length-1]-f21[f21.length-1];
 return ok(up,1)&&m5>0?"BUY":ok(dn,-1)&&m5<0?"SELL":"WAIT"
}
function quick(c){var n=c.length,L=n-1,a=ema(c,9),b=ema(c,21),x=ema(c,12),y=ema(c,26),mc=c.map(function(_,i){return x[i]-y[i]}),h=mc[L]-ema(mc,9)[L];
 function votes(s){var u=0,i,sx=0,sy=0,sxy=0,sxx=0;for(i=n-5;i<n;i++)if(s*(c[i]-c[i-1])>0)u++;for(i=0;i<15;i++){var v=c[n-15+i];sx+=i;sy+=v;sxy+=i*v;sxx+=i*i}
  return (s*(c[L]-c[n-6])>0&&u>=3)+(s*(c[L]-c[n-16])>0&&s*(15*sxy-sx*sy)>0)+(s*(a[L]-b[L])>0)+(s*h>0)}
 var up=votes(1),dn=votes(-1);return up>=3&&up>dn?"BUY":dn>=3&&dn>up?"SELL":"WAIT"}
function say(t){t=new Date().toTimeString().slice(0,5)+"  "+t;log.unshift(t);log.length=Math.min(log.length,30);if(document.getElementById("log"))document.getElementById("log").innerText=log.join("\n")}
function alertMe(t){t="Olymp Trade"+" | "+t;say(t);try{webkit.messageHandlers.alert.postMessage(t)}catch(e){}
 if(localStorage.tg&&localStorage.chat)fetch("https://api.telegram.org/bot"+localStorage.tg+"/sendMessage",{method:"POST",body:new URLSearchParams({chat_id:localStorage.chat,text:t})}).catch(function(){say("Telegram alert not sent")})}
// confirm=undefined: look for new signals; otherwise re-check the signals due for entry
function record(s,d,e){var h=JSON.parse(localStorage.trades||"[]");h.unshift({t:new Date(e).toLocaleString(),s:s+" "+d+" ("+"Olymp Trade"+")",r:"",p:s,d:d,e:e});localStorage.trades=JSON.stringify(h.slice(0,2000))}
// marks Won or Lost from the one-minute candle that started at the entry time; a draw is Lost
function settle(s,v){var h=JSON.parse(localStorage.trades||"[]");h.forEach(function(x){if(x.p!==s||x.r)return;var k=v.find(function(q){return Date.parse(q.datetime.replace(" ","T")+"Z")===x.e});if(k)x.r=(x.d==="BUY"?+k.close>+k.open:+k.close<+k.open)?"Won":"Lost"});localStorage.trades=JSON.stringify(h)}
async function scan(confirm){
 var pairs=localStorage.pairs.split(",").map(function(s){return s.trim().toUpperCase()}).filter(Boolean),due=confirm||[];
 if(confirm)pairs=due.map(function(d){return d.s});
 try{
  // several keys: use them in turn, move to the next if one is refused or out of credits
  var keys=(localStorage.tdkey||"").split(/[\s,;]+/).filter(Boolean),j={status:"error",message:"Enter your Twelve Data key first."};
  for(var t=0;t<keys.length;t++){var n=turn++%keys.length;
   j=await (await fetch("https://api.twelvedata.com/time_series?interval=1min&outputsize=121&timezone=UTC&symbol="+encodeURIComponent(pairs.join(","))+"&apikey="+encodeURIComponent(keys[n]))).json();
   if(j.status!=="error")break;
   say("Key "+(n+1)+" failed: "+String(j.message).slice(0,80))}
  if(j.status==="error")throw Error(j.message);
  var now=new Date().toISOString().slice(0,16).replace("T"," "),entry=(Math.floor(Date.now()/60000)+1)*60000,next=new Date(entry).toTimeString().slice(0,5);
  pairs.forEach(function(s){var q=pairs.length>1?j[s]:j,was=due.find(function(d){return d.s===s});
   var v=q&&q.values&&q.values.filter(function(x){return x.datetime.slice(0,16)<now}).reverse();
   if(v)settle(s,v);
   var fresh=v&&v.length>60&&Date.now()-Date.parse(v[v.length-1].datetime.replace(" ","T")+"Z")<180000;
   var dir=fresh?read(v.map(function(x){return +x.close})):"WAIT";
   if(was){pending=pending.filter(function(d){return d!==was});if(dir===was.d)record(s,was.d,Math.floor(Date.now()/60000)*60000);alertMe((dir===was.d?"ENTER NOW: ":"CANCELLED, do not trade: ")+s+" "+was.d)}
   else if(!confirm&&dir!=="WAIT"&&!pending.some(function(d){return d.s===s})){
    var sig={s:s,d:dir,e:entry};pending.push(sig);if(entry-Date.now()<10000){pending=pending.filter(function(d){return d!==sig});say("Skipped "+s+": prices arrived too late");return}
    sig.t=setTimeout(function(){pending=pending.filter(function(d){return d!==sig});if(Date.now()-entry>1000)return alertMe("MISSED, do not trade: "+s+" "+sig.d);record(s,sig.d,entry);alertMe("ENTER NOW: "+s+" "+sig.d)},entry-Date.now());alertMe("GET READY: "+s+" "+dir+". Enter at exactly "+next+".")}});
  say("Checked "+pairs.length+" pair(s)")
 }catch(e){due.forEach(function(d){pending=pending.filter(function(x){return x!==d});alertMe("CANCELLED, could not re-check: "+d.s)});say(e.message)}
}
function loop(){timer=setTimeout(function(){scan();loop()},(90000-Date.now()%60000)%60000||60000)}
// countdown to each entry, with a beep at 3, 2 and 1
var audio=null,beeped="";
function beep(){if(!audio)return;var o=audio.createOscillator();o.connect(audio.destination);o.frequency.value=880;o.start();o.stop(audio.currentTime+.12)}
setInterval(function(){var el=document.getElementById("cd");if(!el)return;var now=Date.now();
 el.innerText=pending.map(function(d){var left=Math.ceil((d.e-now)/1000);if(left<=0)return"";if(left<=3&&beeped!==d.e+":"+left){beeped=d.e+":"+left;beep()}return d.s+" "+d.d+" in "+left+"s"}).filter(Boolean).join("\n")},100);
return {view:function(m){
 var f=[["tdkey","Twelve Data keys (separate with commas)"],["pairs","Pairs, e.g. EUR/USD,GBP/USD"],["tg","Telegram bot token (optional)"],["chat","Telegram chat ID (optional)"]];
 var old=localStorage.getItem("key");if(!localStorage.tdkey&&old)localStorage.tdkey=old;
 if(!localStorage.pairs)localStorage.pairs="EUR/USD,GBP/USD,USD/JPY";
 var inputs=f.map(function(x){return'<input id="s_'+x[0]+'" placeholder="'+x[1]+'"'+(x[0]==="tdkey"||x[0]==="tg"?' type="password"':'')+'>'}).join("");
 m.innerHTML='<select id="fast"><option value="0">Strict signals</option><option value="1">Fast signals, checked every minute (lower quality)</option></select><button class="go" id="run"></button><div class="row"><a href="https://olymptrade.com">Olymp Trade</a></div><details'+(localStorage.tdkey?'':' open')+'><summary>Settings (keys and pairs)</summary>'+inputs+'</details><div id="cd" style="text-align:center;font-size:30px;font-weight:700"></div><div class="card" id="log"></div><p><small>Keep Nector open for alerts. Education only, not financial advice.</small></p>';
 f.forEach(function(x){var i=document.getElementById("s_"+x[0]);i.value=localStorage[x[0]]||"";i.onchange=function(){localStorage[x[0]]=i.value.trim()}});
 if(localStorage.fast==="2")localStorage.fast="0";
 ["fast"].forEach(function(k){var e=document.getElementById(k);e.value=localStorage[k]||e.value;e.onchange=function(){localStorage[k]=e.value}});
 var b=document.getElementById("run");function label(){b.textContent=timer?"Stop scanning":"Start scanning"}label();
 b.onclick=function(){var A=window.AudioContext||window.webkitAudioContext;if(A){audio=audio||new A();audio.resume()}if(timer){clearTimeout(timer);timer=null;pending.forEach(function(d){clearTimeout(d.t)});pending=[]}else{if(!localStorage.tdkey)return say("Enter your Twelve Data key first.");loop();say("Scanning starts within a minute")}label()};
 document.getElementById("log").innerText=log.join("\n")}}
})();
