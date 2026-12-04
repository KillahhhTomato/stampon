/* ===== old page (github.io): move-to-StamPON banner ===== */
(function(){
var TARGET="https://stampon.app/",MAXLEN=100000;
function en(){try{return L()=="en"}catch(e){return !/^ja/i.test(navigator.language||"")}}
function W(ja,e){return en()?e:ja}
var css=document.createElement("style");css.textContent="#mvbar{position:relative;z-index:30;background:#fff4cf;border-bottom:2px solid #e3b23c;color:#2a2e48;padding:10px 12px;font-size:13px;line-height:1.55}#mvbar b{font-weight:900}#mvbar .mvr{display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap}#mvbar button{border:0;border-radius:999px;font:inherit;font-weight:700;padding:9px 16px;cursor:pointer}#mvgo{background:#2a2e48;color:#fff}#mvx{background:transparent;color:#2a2e48;text-decoration:underline;padding:9px 6px}#mvmsg{font-size:12px;color:#7a5a00}";
document.head.appendChild(css);
var bar=document.createElement("div");bar.id="mvbar";
function draw(){bar.innerHTML="<b>"+W("StamPON は新しいアドレスに引っ越しました。","StamPON has moved to a new address.")+"</b><br>"+W("これまでの記録を新しい場所に移すには、下のボタンを押してください。記録はこのページに残るので、移したあとも消えません。","Press the button below to bring your records to the new place. Your records also stay on this page.")+'<div class="mvr"><button id="mvgo">'+W("記録を引っ越す","Move my records")+'</button><button id="mvx">'+W("あとで","Later")+'</button><span id="mvmsg"></span></div>'}
function b64u(bytes){var s="";for(var i=0;i<bytes.length;i++)s+=String.fromCharCode(bytes[i]);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
function payload(json){var raw=new TextEncoder().encode(json);
  if(window.CompressionStream){return new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer().then(function(b){return "g."+b64u(new Uint8Array(b))})}
  return Promise.resolve("j."+b64u(raw))}
function go(){var msg=document.getElementById("mvmsg"),json;
  try{json=JSON.stringify(S)}catch(e){json=localStorage.getItem("sticker-calendar-v2")||"{}"}
  payload(json).then(function(p){var url=TARGET+"#migrate="+p;
    if(url.length<=MAXLEN){location.href=url;return}
    var t="";try{t=exportText()}catch(e){t=json}
    var ok=function(){msg.textContent=W("記録が大きいため、コピーしました。移動先で貼り付けてください。","Your data is large, so it was copied. Paste it at the new site.");setTimeout(function(){location.href=TARGET+"#import"},2200)};
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(ok,ok)}else ok()
  }).catch(function(){msg.textContent=W("うまくいきませんでした。設定の「データを書き出す」から移してください。","Something went wrong. Please use “Export data” in settings.")})}
if(!sessionStorage.getItem("mvx")){draw();document.body.insertBefore(bar,document.body.firstChild);
  document.getElementById("mvgo").onclick=go;
  document.getElementById("mvx").onclick=function(){try{sessionStorage.setItem("mvx","1")}catch(e){}bar.style.display="none"}}
})();
