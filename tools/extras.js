/* ===== StamPON public extras: welcome, coach, guide link, migration receiver ===== */
(function(){
var W=function(ja,en){return L()=="en"?en:ja};
function toast(t){var e=document.getElementById("toast");if(!e){e=document.createElement("div");e.id="toast";document.body.appendChild(e)}e.textContent=t;e.style.display="block";clearTimeout(e._t);e._t=setTimeout(function(){e.style.display="none"},3600)}
window.stToast=toast;
/* guide link in settings */
function updGuide(){var a=document.getElementById("guideLink"),d=document.getElementById("done2");if(!d)return;
  if(!a){a=document.createElement("a");a.id="guideLink";a.className="btn alt guidelink";a.href="guide.html";d.parentNode.insertBefore(a,d)}
  a.textContent=W("使い方・よくある質問","Guide & FAQ")}
var _os=openSet;openSet=function(){_os.apply(this,arguments);updGuide()};
/* ---------- welcome ---------- */
function stepVisual(kind){var c={id:"w1",name:"",color:"#e65f9a",kind:kind,show:true},h="";
  function one(v){var r={};r[c.id]={v:v,m:""};return slot(c,r).replace("<button","<span").replace("</button>","</span>")}
  return {c:c,one:one}}
function welHTML(){
  var h=stepVisual("hanamaru"),p=stepVisual("pillow");p.c.color="#4a8fe0";p.c.kind="pillow";
  var e=function(){return slot(h.c,{}).replace("<button","<span").replace("</button>","</span>")};
  var rowA='<div class="coll">'+e()+'<span style="align-self:center;color:var(--sub)">&rarr;</span>'+h.one(1)+'</div>';
  var rowB='<div class="coll">'+[1,2,3,4].map(function(v){var r={};r[p.c.id]={v:v,m:""};return slot(p.c,r).replace("<button","<span").replace("</button>","</span>")}).join("")+'</div>';
  var rowC='<div class="coll"><span style="font-size:20px;font-weight:900;line-height:34px;width:34px;text-align:center">12</span></div>';
  return '<div class="wcard"><div class="wlang"><button data-l="ja"'+(L()=="ja"?' class="on"':'')+'>日本語</button><button data-l="en"'+(L()=="en"?' class="on"':'')+'>English</button></div>'
   +'<img class="wlogo" src="icon-192.png" alt="">'
   +'<h1>StamPON</h1>'
   +'<p class="wtag">'+W("毎日の小さな「できた」を、<br>スタンプで残そう。","Stamp your small daily wins,<br>one day at a time.")+'</p>'
   +'<ol class="wsteps">'
   +'<li><b>1</b><div>'+W("マスの丸をタップすると、スタンプが押せます。","Tap a circle in a day to stamp it.")+'</div>'+rowA+'</li>'
   +'<li><b>2</b><div>'+W("もう一度タップすると、濃さや種類が変わります。","Tap again to change the shade or the stamp.")+'</div>'+rowB+'</li>'
   +'<li><b>3</b><div>'+W("日付の数字をタップすると、メモも残せます。","Tap the date number to add a note.")+'</div>'+rowC+'</li></ol>'
   +'<p class="wnote">'+W("まずは「睡眠・運動・よくできました」の3つで始めます。カテゴリは、右上の歯車(設定)でいつでも追加・変更できます。","You start with three categories: Sleep, Exercise and Well done. Add or change categories anytime from the gear (settings) at the top right.")+'</p>'
   +'<button class="btn" id="welGo">'+W("はじめる","Get started")+'</button>'
   +'<a class="wguide" href="guide.html">'+W("くわしい使い方を見る","See the full guide")+'</a>'
   +'<p class="wfoot">'+W("記録は、この端末のブラウザの中だけに保存されます。<br>設定の「データを書き出す」で、バックアップが取れます。","Your records stay in this device's browser only.<br>Use “Export data” in settings to back up.")+'</p></div>'}
function starterCats(){var en=L()=="en";return [
 {id:"mood",name:en?"Sleep":"睡眠",color:"#4a8fe0",kind:"pillow",show:true},
 {id:"ex",name:en?"Exercise":"エクササイズ",color:"#ee8a3c",kind:"sport",show:true},
 {id:"well",name:en?"Well done":"よくできました",color:"#e65f9a",kind:"hanamaru",show:true}]}
window.starterCats=starterCats;
function openWelcome(){var w=document.getElementById("wel");if(!w){w=document.createElement("div");w.id="wel";document.body.appendChild(w);
  w.addEventListener("click",function(e){var l=e.target.closest("[data-l]");if(l){S.lang=l.dataset.l;w.innerHTML=welHTML();return}
    if(e.target.closest("#welGo")){S.cats=starterCats();S.firstRun=Date.now();save();w.classList.remove("open");applyLang();render();coachShow()}})}
  w.innerHTML=welHTML();w.classList.add("open");w.scrollTop=0}
/* ---------- coach ---------- */
function hasStamp(){for(var k in S.days){for(var i in S.days[k]){var o=S.days[k][i];if(o&&o.v>0)return true}}return false}
function coachShow(){if(S.coachDone||hasStamp())return;var b=document.getElementById("coach");if(!b){b=document.createElement("div");b.id="coach";document.getElementById("bk").parentNode.insertBefore(b,document.getElementById("bk"))}
  b.innerHTML='<span>'+W("今日のマスの丸をタップして、最初のスタンプを押してみましょう。","Tap a circle in today's cell to place your first stamp.")+'</span><button aria-label="Close">×</button>';b.style.display="flex";
  b.querySelector("button").onclick=function(){S.coachDone=true;save();b.style.display="none";try{fit()}catch(e){}};try{fit()}catch(e){}}
var _r=render;render=function(){_r.apply(this,arguments);var b=document.getElementById("coach");if(b&&b.style.display!="none"&&hasStamp()){S.coachDone=true;save();b.style.display="none";try{fit()}catch(e){}}};
/* ---------- migration receiver ---------- */
function b64u(s){s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";var b=atob(s),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
function decodeP(p){var t=p.slice(0,2),bytes=b64u(p.slice(2));
  if(t=="g."){var r=new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")));return r.text().then(JSON.parse)}
  return Promise.resolve(JSON.parse(new TextDecoder().decode(bytes)))}
function stampDays(d){var n=0;for(var k in d.days){var r=d.days[k];for(var i in r){if(r[i]&&(r[i].v>0||r[i].m)){n++;break}}}return n}
function cleanHash(){try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}}
function handleHash(){var h=location.hash,m=h.match(/^#migrate=(.+)$/);
  if(/^#import/.test(h)){cleanHash();openSet();var b=document.getElementById("imp");if(b)b.click();toast(W("書き出したテキストを貼り付けて、読み込んでください","Paste the exported text and import it"));return}
  if(!m)return;
  decodeP(m[1]).then(function(d){if(!d||!d.cats||!d.days)throw 0;
    var nOld=stampDays(d),nCur=stampDays(S);
    askConfirm(W("旧版の記録を引っ越しますか?","Move your records from the old version?"),
      W("旧版の記録(スタンプを押した日: "+nOld+"日)をここに読み込みます。","Load your records from the old version (days with stamps: "+nOld+").")+(nCur?W(" いま、ここにある記録("+nCur+"日分)は置き換わります。直前の状態は、自動バックアップから戻せます。"," The records here ("+nCur+" days) will be replaced; the current state is kept in the automatic backups."):""),
      W("引っ越す","Move"),function(){document.getElementById("cfNo").removeEventListener("click",onNo);snapNow(W("お引越し前","Before moving"));S=d;norm();save();cleanHash();applyLang();render();toast(W("お引越しが完了しました","Move complete"))});
    var onNo=function(){document.getElementById("cfNo").removeEventListener("click",onNo);cleanHash();if(typeof FRESH!=="undefined"&&FRESH&&!hasStamp())openWelcome()};
    document.getElementById("cfNo").addEventListener("click",onNo);
  }).catch(function(){cleanHash();askConfirm(W("読み込めませんでした","Could not read the data"),W("旧ページの「書き出し」で記録のテキストをコピーし、こちらの設定の「データを読み込む」に貼り付けてください。","Copy your data with “Export” on the old page, then paste it with “Import” in settings here."),"OK",function(){})})}
/* start */
if(typeof FIRST!=="undefined"&&FIRST){openWelcome()}else if(/^#(migrate=|import)/.test(location.hash)){handleHash()}else{coachShow()}
})();
