#!/usr/bin/env python3
"""Generate public/guide.html (JA/EN). usage: make_guide.py"""
import os
D={
"ja":dict(title="StamPON 使い方ガイド",back="← カレンダーに戻る",
 lead="StamPON は、毎日のできたことに「スタンプ」を押していく、シールカレンダーです。アカウントも登録も不要。記録はあなたの端末の中だけに保存されます。",
 secs=[
 ("コンセプト","hero","1日に押せるスタンプは、カテゴリごとに1つ。睡眠、運動、薬、気分など、自分の続けたいことをカテゴリにして、できた日にスタンプを押します。月のカレンダーを眺めると、スタンプが並ぶのが楽しみになります。"),
 ("はじめかた（3ステップ）","steps","1. 今日のマスの丸をタップ。\n2. もう一度タップするとスタンプの種類（濃さ）が変わります。\n3. 押し間違えたら、右上の「元に戻す」(↩)で取り消せます。\n\n最初は「睡眠」「エクササイズ」「よくできました」の3つが用意されています。"),
 ("メモを残す","memo","日付の数字をタップすると、その日のメモ欄が開きます。スタンプごとに一言メモを書けます。メモのあるスタンプには小さな点がつきます。"),
 ("週表示","week","月のタイトル（「2026年 12月」の部分）をタップすると、1週間の表示に切り替わります。カテゴリごとの様子と、その週のメモを一覧できます。もう一度タップすると月表示に戻ります。"),
 ("ふりかえり","recap","月のタイトル横のチェックマークから、ひと月のふりかえりが見られます。押した日数や、よく押したスタンプをまとめて確認できます。"),
 ("設定とカテゴリ","settings","右上の歯車で設定を開きます。カテゴリの追加・名前・色・スタンプの形の変更、並べ替え、表示のオン/オフができます。"),
 ("カテゴリごとの設定","catrow","カテゴリの行では、名前、色、スタンプの種類、リマインダーを変更できます。リマインダーを使いたいカテゴリだけ設定しましょう。"),
 ("ホーム画面に追加","","iPhone: Safari で開き、共有ボタン →「ホーム画面に追加」。\nAndroid: Chrome のメニュー →「ホーム画面に追加」またはインストール。\n\nホーム画面のアプリはブラウザとは別の保存場所を使うため、ホーム画面から使い始める場合は、最初にホーム画面のアプリで記録を始めるのがおすすめです。"),
 ("記録とバックアップ","settings3","記録はこの端末のこのブラウザ内に保存されます。ブラウザのデータを消したり、機種変更をすると失われます。設定の一番下の「データを書き出す」で、ときどきバックアップを取ってください。書き出したデータは「読み込む」で戻せます。"),
 ("旧アドレスからのお引越し","","以前 github.io のアドレスで使っていた方は、旧ページ上部の「記録を引っ越す」ボタンを押すと、記録が stampon.app に移ります。確認画面が出て、移す前の状態は自動でバックアップされます。うまくいかない場合は、旧ページの設定から「データを書き出す」→ 新しいページの設定で「読み込む」でも移せます。"),
 ("応援について","","StamPON は評価版です。気に入っていただけたら、応援の方法を今後ご案内する予定です。ご意見・ご感想もお待ちしています。"),
 ]),
"en":dict(title="StamPON Guide",back="← Back to calendar",
 lead="StamPON is a sticker calendar: press a stamp each day for the things you did. No account or sign-up. Your records stay on your own device.",
 secs=[
 ("The idea","hero","You press one stamp per category per day. Make categories for what you want to keep up—sleep, exercise, meds, mood—and stamp the days you did it. Watching the month fill up is the fun part."),
 ("Getting started (3 steps)","steps","1. Tap a circle in today's cell.\n2. Tap again to change the stamp type (shade).\n3. Made a mistake? Use Undo (↩) at the top right.\n\nYou start with three categories: Sleep, Exercise and Well done."),
 ("Add a note","memo","Tap a date number to open that day's notes. You can write a short note for each stamp; stamps with notes get a small dot."),
 ("Week view","week","Tap the month title (e.g. “Dec 2026”) to switch to a one-week view with each category and the week's notes. Tap again to go back."),
 ("Recap","recap","Use the check icon beside the month title to see the month's recap: days stamped and your most used stamps."),
 ("Settings & categories","settings","Open settings with the gear at the top right. Add categories, change names, colors and stamp shapes, reorder, or hide them."),
 ("Per-category options","catrow","Each category row lets you change its name, color, stamp type and reminder. Set reminders only for the categories you need."),
 ("Add to Home Screen","","iPhone: open in Safari, tap Share → Add to Home Screen.\nAndroid: Chrome menu → Add to Home screen / Install.\n\nA Home Screen app stores data separately from the browser, so pick one place to start recording."),
 ("Data & backup","settings3","Records are stored in this browser on this device. Clearing browser data or changing phones loses them. Use “Export data” at the bottom of settings to back up now and then, and “Import” to restore."),
 ("Moving from the old address","","If you used the old github.io address, press “Move my records” at the top of the old page to bring your records to stampon.app. A confirmation appears and your previous state is backed up automatically. If it doesn't work, use Export in the old page's settings, then Import in the new one."),
 ("Support","","StamPON is an evaluation version. If you like it, ways to support it will be announced later. Feedback is very welcome."),
 ])}
def html_paras(t):
    return "".join("<p>%s</p>"%p.replace("\n","<br>") for p in t.split("\n\n"))
body=""
for lg,d in D.items():
    s='<div class="L" data-l="%s"><h1>%s</h1><p class="lead">%s</p>'%(lg,d["title"],d["lead"])
    for i,(h,img,t) in enumerate(d["secs"],1):
        s+='<section><h2><span>%d</span>%s</h2>'%(i,h)
        if img: s+='<img loading="lazy" src="guide/%s_%s.webp" alt="%s"%s>'%(img,lg,h,' class="wide"' if img in("steps",) else "")
        s+=html_paras(t)+'</section>'
    s+='<a class="back" href="./">%s</a></div>'%d["back"]
    body+=s
page='''<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>StamPON Guide</title>
<link rel="icon" href="icon-192.png"><style>
body{margin:0;background:#eef0f6;color:#2a2e48;font:16px/1.7 -apple-system,"Hiragino Sans","Noto Sans JP",sans-serif}
main{max-width:560px;margin:0 auto;padding:16px 16px 48px}
.tg{display:flex;justify-content:flex-end;gap:6px;margin-bottom:8px}.tg button{border:0;border-radius:999px;padding:7px 14px;font:inherit;font-size:13px;font-weight:700;background:#fff;color:#2a2e48;cursor:pointer}.tg button.on{background:#2a2e48;color:#fff}
h1{font-size:26px;margin:8px 0}.lead{font-size:15px}
section{background:#fff;border-radius:18px;padding:16px;margin:16px 0;box-shadow:0 1px 3px rgba(0,0,0,.06)}
h2{font-size:18px;margin:0 0 10px;display:flex;gap:10px;align-items:center}h2 span{background:#2a2e48;color:#fff;border-radius:50%;width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;font-size:14px;flex:none}
section img{display:block;width:100%;max-width:300px;margin:0 auto 12px;border-radius:14px;border:1px solid #dfe3ee}section img.wide{max-width:100%}
p{margin:0 0 10px;font-size:15px}.back{display:block;text-align:center;margin:24px 0;color:#2a2e48;font-weight:700}
.L{display:none}html[data-l=ja] .L[data-l=ja],html[data-l=en] .L[data-l=en]{display:block}
</style></head><body><main><div class="tg"><button data-g="ja">日本語</button><button data-g="en">English</button></div>'''+body+'''</main><script>
(function(){var h=document.documentElement,l;try{l=localStorage.getItem("guide-lang")}catch(e){}
if(!l){try{var s=JSON.parse(localStorage.getItem("sticker-calendar-v2")||"{}");l=s.lang}catch(e){}}
if(l!=="en"&&l!=="ja")l=/^ja/i.test(navigator.language||"")?"ja":"en";
function set(x){h.setAttribute("data-l",x);h.lang=x;document.title=x=="ja"?"StamPON 使い方ガイド":"StamPON Guide";document.querySelectorAll(".tg button").forEach(function(b){b.className=b.dataset.g==x?"on":""});try{localStorage.setItem("guide-lang",x)}catch(e){}}
document.querySelectorAll(".tg button").forEach(function(b){b.onclick=function(){set(b.dataset.g)}});set(l)})();
</script></body></html>'''
open(os.path.join(os.path.dirname(__file__),"..","public","guide.html"),"w",encoding="utf-8").write(page);print("guide ok",len(page))
