var $=function(i){return document.getElementById(i)},S=localStorage,user=null;
function get(k,d){try{return JSON.parse(S[k])}catch(e){return d}}
function put(k,v){S[k]=JSON.stringify(v)}
async function hash(p,salt){var e=new TextEncoder(),k=await crypto.subtle.importKey("raw",e.encode(p),"PBKDF2",false,["deriveBits"]);
 var b=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:e.encode(salt),iterations:100000},k,256);return Array.from(new Uint8Array(b)).join()}
function colour(c){S.acc=c;document.documentElement.style.setProperty("--acc",c)}
function login(){
 var a=get("account");
 $("m").innerHTML='<div id="lamp" class="off"><svg viewBox="0 0 220 210" width="220" height="210"><path class="glow" d="M62 78 L158 78 L200 200 L20 200 Z" fill="var(--acc)"/><path d="M110 80 V192 M75 196 H145" stroke="#555" stroke-width="7" stroke-linecap="round"/><circle class="bulb" cx="110" cy="84" r="13" fill="var(--acc)"/><path d="M80 22 H140 L164 80 H56 Z" fill="var(--acc)"/><g class="cord"><g class="tug"><path d="M142 80 V142" stroke="#ddd" stroke-width="2"/><circle cx="142" cy="149" r="8" fill="var(--acc)"/></g></g></svg><br><small>Pull the cord</small></div><div class="card" hidden><h1>Welcome</h1><input id="em" type="email" placeholder="Email"><input id="pw" type="password" placeholder="Password (8+ characters)"><button class="go" id="in">'+(a?"Sign in":"Create account")+'</button><div id="er"></div></div>Light colour<div id="dots"></div>';
 ["#f4a524","#22d3ee","#22c55e","#e8e8e8","#ec4899"].forEach(function(c){var d=document.createElement("span");d.className="dot";d.style.background=c;d.onclick=function(){colour(c)};$("dots").appendChild(d)});
 $("lamp").onclick=function(){var l=$("lamp"),c=$("m").querySelector(".card");c.hidden=!c.hidden;l.classList.toggle("off",c.hidden);l.classList.remove("pull");void l.offsetWidth;l.classList.add("pull")};
 $("in").onclick=async function(){var e=$("em").value.trim().toLowerCase(),p=$("pw").value;
  if(!e.includes("@")||p.length<8)return $("er").textContent="Enter an email and a password of 8 or more characters.";
  if(!a){var salt=String(crypto.getRandomValues(new Uint32Array(4)));put("account",{e:e,s:salt,h:await hash(p,salt)})}
  else if(a.e!==e||a.h!==await hash(p,a.s))return $("er").textContent="Wrong email or password.";
  user=e;menu();show("Signals")}
}
var tabs=["Signals","Practical","History","Chat","Profile"];
function menu(){$("nav").innerHTML="";tabs.forEach(function(t){var b=document.createElement("button");b.textContent=t;b.onclick=function(){show(t)};$("nav").appendChild(b)})}
function show(t){
 [].forEach.call($("nav").children,function(b){b.className=b.textContent===t?"on":""});
 var m=$("m");
 if(t==="Signals")Sig.view(m);
 if(t==="Practical"){var done=get("checks",{});m.innerHTML=PR.map(function(p){return '<details class="card"><summary>'+p.t+' ('+p.level+')</summary><p>'+p.goal+'</p><ol>'+p.steps.map(function(s){return"<li>"+s+"</li>"}).join("")+'</ol>'+p.checks.map(function(c,i){var k=p.id+"."+i;return'<label><input type="checkbox" style="width:auto" data-k="'+k+'"'+(done[k]?" checked":"")+'> '+c+'</label><br>'}).join("")+'</details>'}).join("");
  m.onchange=function(e){var k=e.target.dataset.k;if(k){done[k]=e.target.checked;put("checks",done)}}}
 if(t==="History")history_(m);
 if(t==="Chat")chat(m);
 if(t==="Profile"){m.innerHTML='<div class="card">'+user.replace(/</g,"&lt;")+'</div><button id="out">Sign out</button>';$("out").onclick=function(){location.reload()}}
}
function history_(m){var h=get("trades",[]),w=h.filter(function(x){return x.r==="Won"}).length,l=h.filter(function(x){return x.r==="Lost"}).length;
 m.innerHTML="<p>Won "+w+" · Lost "+l+(w+l?" · "+Math.round(100*w/(w+l))+"% won":"")+"</p>"+h.map(function(x,i){return'<div class="card">'+x.t+"<br>"+x.s+" <b>"+x.r+'</b><br><button data-i="'+i+'" data-r="Won">Won</button><button data-i="'+i+'" data-r="Lost">Lost</button></div>'}).join("");
 m.onclick=function(e){var d=e.target.dataset;if(d.r){h[d.i].r=d.r;put("trades",h);history_(m)}}}
var talk=[];
function chat(m){
 m.innerHTML='<input id="wu" placeholder="Worker URL"><input id="wk" type="password" placeholder="Worker key (APP_SECRET)"><div id="c"></div><input id="q" placeholder="Ask Nector"><button class="go" id="send">Send</button>';
 ["wu","wk"].forEach(function(k){$(k).value=S[k]||"";$(k).onchange=function(){S[k]=$(k).value.trim()}});
 function draw(){$("c").innerText=talk.map(function(x){return(x.role==="user"?"You: ":"Nector: ")+x.content}).join("\n\n")}
 draw();
 $("send").onclick=async function(){var q=$("q").value.trim();if(!q)return;talk.push({role:"user",content:q});$("q").value="";draw();
  try{var a=JSON.parse(await webkit.messageHandlers.chat.postMessage({url:S.wu,key:S.wk,body:JSON.stringify({messages:talk.slice(-10)})}));if(!a.reply)throw Error(a.error);talk.push({role:"assistant",content:a.reply})}
  catch(e){talk.pop();alert(e.message||e);$("q").value=q}
  if($("c"))draw()}}
login();
