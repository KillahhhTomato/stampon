#!/usr/bin/env python3
"""Generate public/about/index.html (JA) and public/about/en/index.html (EN).
CSS is kept in tools/about.css (extracted from the first approved draft)."""
import os,re
R=os.path.join(os.path.dirname(__file__),"..")
CSS=open(os.path.join(os.path.dirname(__file__),"about.css"),encoding="utf-8").read()
CARDS=open(os.path.join(os.path.dirname(__file__),"about_cards.html"),encoding="utf-8").read()

def L(ja,en): return {"ja":ja,"en":en}
C={
"title":L("StamPON! 紹介ページ","About StamPON!"),
"desc":L("StamPON! は、毎日の小さな「できた!」にスタンプを押していく、スタンプカレンダーです。","StamPON! is a stamp calendar for collecting your small daily wins."),
"draft":L("確認用の下書きです(画面は見本データ)","Draft for review (screens use sample data)"),
"nav_about":L("StamPON!について","About"),"nav_how":L("使い方","How to"),"nav_app":L("アプリを開く ↗","Open the app ↗"),
"eyebrow":"YOUR FEEL-GOOD CALENDAR",
"h1":L("今日も<br>よくできました。","You did<br>good today."),
"hero_p":L("よく眠れた。お散歩した。自分を労わった。<br>毎日の小さな「できた!」を集める、<br>大人のためのスタンプカレンダー。","Slept well. Took a walk. Looked after myself.<br>A stamp calendar for collecting<br>your small daily wins."),
"cta":L("さっそく、ポン!","Start with a PON!"),
"hero_alt":L("スタンプが並んだ10月のカレンダー","A calendar for October filled with stamps"),
"c_h":L("いいこと集めて、にんまり。","Collect the good. Smile."),
"c_p":L("特別なことじゃなくてもいい。<br>日々の小さな出来事を、スタンプひとつで記録。<br>少しずつ彩られていくカレンダーを、眺めて楽しむ。","It doesn't have to be special.<br>Record the little moments of your day with one stamp.<br>Then enjoy watching the calendar fill with color."),
"c_q":L("全部埋めなくても大丈夫。<br>自分のペースで、自分に花丸を。","You don't have to fill every box.<br>Go at your own pace, and give yourself a gold star."),
"t_h":L("タップして、ポン!","Tap. PON!"),
"t_p":L("毎日の記録は、ほんの数タップ。<br>月間ビューで集める楽しみ。<br>週間ビューで、日々の記録やメモを振り返る楽しみ。","Logging takes just a few taps.<br>Collect your stamps in the month view.<br>Look back at your days and notes in the week view."),
"t_alt":L("1週間の表示。カテゴリごとにスタンプが並ぶ","The week view, with stamps lined up by category"),
"k_h":L("十人十色のスタンプ帳。","A stamp book for everyone."),
"k_p":L("記録したいことを最大8つまで。<br>好きな色、好きな形、好きなスタンプ。<br>何をどう記録するかは、あなた次第。","Track up to 8 things.<br>Your favorite colors, shapes and stamps.<br>What you track, and how, is up to you."),
"k_c":[L("水分補給","Water"),L("日々の体調","Daily condition"),L("読書","Reading"),L("セルフケア","Self-care")],
"k_n":L("スタンプの種類は、これからも少しずつ増やしていきます。<br>StamPON!が、使ってくれる人にとってもっと楽しくなるように、ゆっくりと育てていく予定です。","More stamps are on the way, a few at a time.<br>I'll keep growing StamPON! slowly, to make it more fun for the people who use it."),
"m_h":L("ひとことメモも、そっと。","A quiet note, too."),
"m_p":L("日付をタップすると、その日のメモが書けます。<br>メモのあるスタンプには、小さな点がつきます。<br>あとから眺めると、ちょっとした日記になります。","Tap a date to write a note for that day.<br>Stamps with a note get a small dot.<br>Looking back later, it becomes a little diary."),
"m_alt":L("日付をタップして開くメモの画面","The note screen that opens when you tap a date"),
"s_h":L("手帳が大好きな私から、あなたへ。","From a planner lover, to you."),
"s_p1":L("紙の手帳にシールを貼ったりスタンプを押したりして、毎日の小さな出来事を記録する。<br>そんな大好きな習慣を、もっと手軽に楽しみたくて<br>自分のために作ったのがStamPON!です。","I love decorating a paper planner with stickers and stamps to mark the small things in my day.<br>I wanted to enjoy that habit more easily,<br>so I made StamPON! for myself."),
"s_p2":L("同じ楽しみを感じてくれる人に、<br>この小さな喜びをシェアできたら嬉しいです。","If you feel the same joy,<br>I'd be happy to share it with you."),
"s_close":L("今日もよくできました。","You did good today."),
"totop":L("↑ ページの先頭へ","↑ Back to top"),
"s_btn":L("StamPON!をはじめる","Start StamPON!"),
"h_h":L("はじめかた","Getting started"),"h_sub":L("むずかしい設定はありません。開いたら、すぐ押せます。","No setup. Open it and start stamping."),
"first_h":L("はじめる前に、2つだけ","Before you start: just two things"),
"first_sub":L("記録を失わないための準備です。1分で終わります。","A quick setup so you never lose your records. It takes about a minute."),
"first":[
 (L("ホーム画面に追加する","Add it to your Home Screen"),L("iPhone は、Safari の共有ボタンから「ホーム画面に追加」。Android は、Chrome のメニューから「ホーム画面に追加」(または「アプリをインストール」)。アプリのように1タップで開けます。ブラウザで開くだけだと、しばらく使わないときやブラウザのデータを消したときに、記録が消えることがあります。","On iPhone, tap Share in Safari and choose “Add to Home Screen”. On Android, use the Chrome menu and choose “Add to Home screen” (or “Install app”). It then opens in one tap, like an app. If you only open it in a browser, your records can disappear after a long time unused or when browser data is cleared.")),
 (L("クラウド同期をオンにする","Turn on cloud sync"),L("右上の歯車から設定を開き、「クラウド同期」の「同期をはじめる(コードを作る)」を押します。アカウント登録は不要です。ほかの端末では、同じコードを入れるだけで、同じ記録が使えます。機種変更のときも安心です。","Open Settings (the gear at the top right) and tap “Start syncing (create a code)” under Cloud sync. No account needed. On another device, just enter the same code to see the same records. It also makes switching phones painless.")),
],
"first_warn":L("同期コードは、記録を取り戻すための鍵です。スクリーンショットやメモアプリに、必ず控えておいてください。コードをなくすと、記録は復元できません(運営者にも復元できません)。同期を使わない場合は、設定の「データを書き出す」で、ときどきバックアップを取ってください。","Your sync code is the key to getting your records back. Please save it in a screenshot or a notes app. If you lose the code, your records can't be recovered (not even by the operator). If you don't use sync, back up now and then with “Export data” in Settings."),
"steps":[
 (L("今日のマスの丸をタップ","Tap a circle in today's cell"),L("最初は「睡眠」「薬」「GUTヘルス」「エクササイズ」「セルフケア」「自分時間」「よくできました」の7つ。丸をひとつ押すと、スタンプがポンと押されます。同じ丸をもう一度押すと、スタンプの種類や濃さが変わります。その日の様子に合わせて選べます。","You start with seven categories: Sleep, Meds, Gut health, Exercise, Self-Care, Me time and Good job. Tap a circle and a stamp goes PON. Tap the same circle again to change the stamp type or shade, to match how your day went."),"steps",L("今日のマスの丸を押すと、スタンプが押されていく様子","How stamps appear as you tap a circle in today's cell"),True),
 (L("押し間違えたら、元に戻す","Made a mistake? Undo"),L("右上の矢印(↩)で、直前の操作を取り消せます。気軽に押してみてください。","The arrow (↩) at the top right undoes your last action. Feel free to tap around."),"undo",L("右上の「元に戻す」ボタンに赤い丸がついた画面","The Undo button at the top right, circled in red"),False),
 (L("カテゴリを自分好みに","Make the categories yours"),L("右上の歯車から、名前・色・スタンプの形を変えられます。記録したいことに合わせて、最大8つまで。","Open the gear at the top right to change names, colors and stamp shapes. Up to 8, to fit what you want to track."),"catrow",L("カテゴリの名前や色を変える設定","Settings for a category's name and color"),True),
 (L("ほかの端末でも使う","Use it on other devices"),L("設定の「クラウド同期」でコードを作ると、iPhone・iPad・PCで記録をそろえられます。データは暗号化されて保存され、運営者にも中身は見えません。コードは合鍵と同じなので、なくさないよう控えてください。","Create a code under “Cloud sync” in settings to keep your iPhone, iPad and computer in sync. Your data is encrypted before it leaves your device, so no one else (not even StamPON!) can read it. The code works like a key: keep it somewhere safe."),"bottom",L("設定画面のクラウド同期","Cloud sync in settings"),False),
 (L("ホーム画面に置く","Put it on your Home Screen"),L("iPhone は Safari の共有ボタンから「ホーム画面に追加」。Android は Chrome のメニューから追加できます。","On iPhone, open Share in Safari and choose “Add to Home Screen”. On Android, use the Chrome menu."),"settings",L("設定画面","The settings screen"),False),
],
"f_h":L("よくある質問","FAQ"),
"faq":[
 (L("アカウント登録は必要ですか?","Do I need an account?"),L("いりません。開いてすぐ使えます。","No. Just open it and start.")),
 (L("記録はどこに保存されますか?","Where are my records stored?"),L("ふだんは、お使いの端末のブラウザの中に保存されます。クラウド同期をオンにした場合だけ、暗号化したデータをサーバーに預けます。中身は運営者にも読めません。","Normally, in your device's browser. Only if you turn on cloud sync is encrypted data stored on a server. Even the operator cannot read it.")),
 (L("機種変更やブラウザの削除で記録は消えますか?","Will I lose my records if I change phones or clear the browser?"),L("クラウド同期をオフにしていると、消えます。同期をオンにするか、設定の「データを書き出す」でときどきバックアップを取っておくと安心です。","If cloud sync is off, yes. Turn sync on, or use “Export data” in settings to back up now and then.")),
 (L("以前のアドレスで使っていました。記録を移せますか?","I used the old address. Can I move my records?"),L("移せます。旧ページの案内から、ボタンひとつで引っ越せます。","Yes. Use the button in the notice on the old page.")),
 (L("無料ですか?","Is it free?"),L("評価版として無料で公開しています。気に入っていただけたら、応援の方法を今後ご案内する予定です。","It's free as an evaluation version. If you like it, ways to support it will be announced later.")),
],
"pv_h":L("プライバシーとご注意","Privacy & notes"),
"pv":[
 L("記録(スタンプやメモ)は、ふだんはお使いの端末のブラウザの中だけに保存されます。","Your records (stamps and notes) are normally stored only in your device's browser."),
 L("クラウド同期をオンにすると、記録を端末の中で暗号化してから預かります。暗号を解く鍵は同期コードから作られ、サーバーには保存されません。運営者も中身を読めません。同期コードをなくすと、記録は復元できません。","If you turn on cloud sync, your records are encrypted on your device before they are stored. The key is derived from your sync code and is never stored on the server, so I can't read your data. If you lose the sync code, the records can't be recovered."),
 L("利用状況を知るため、ランダムに作った端末IDで、1日1回「使われた」ことだけを数えています。名前・メールアドレス・位置情報などは集めていません。","To understand usage, I count only that the app was used once a day, with a randomly generated device ID. No names, email addresses or locations are collected."),
 L("毎日のお知らせ(通知)をオンにした場合だけ、通知を届けるための情報(お使いの端末の通知先アドレス、希望の時間、タイムゾーン、今日アプリを開いた日付)をサーバーに保存します。記録(スタンプやメモ)の中身は送りません。通知の文面は「今日のスタンプタイム」だけです。オフにすると、これらの情報は削除されます。","Only if you turn on the daily nudge (notification), the server stores what it needs to deliver it: your device's notification address, your chosen time, your time zone, and the date you last opened the app. The content of your records (stamps and notes) is never sent. The notification only says “Today’s stamp time”. If you turn it off, this information is deleted."),
 L("「AI分析」は、選んだ期間の記録を文章にして、コピーできるようにする機能です。文章は端末の中で作り、サーバーには送りません。それをChatGPTやClaudeなどに貼り付けるかどうかは、あなたが決めます。貼り付けた後の扱いは、そのAIサービスのルールによります。メモなど、渡したくない項目は選んで外せます。(いまは日本語版のみです)","“AI analysis” turns the records of a period you choose into text you can copy. The text is made on your device and is not sent to our server. Whether to paste it into ChatGPT, Claude or another AI service is up to you, and what happens after that follows that service's rules. You can leave out items such as notes. (Japanese only for now.)"),
 L("このページのフォームに書いた内容と連絡先は、ご意見への対応と返信のためだけに使い、第三者には渡しません。連続送信を防ぐため、送信元の情報(IPアドレスを短い値に変換したもの)を一時的に一緒に保存し、1日後に削除します。","What you write in the form here, and your contact details, are used only to respond and reply, and are not shared with third parties. To prevent spam, some sender information (the IP address, converted into a short value) is stored temporarily with it and deleted after one day."),
 L("文字のデザイン(Google Fonts)を読み込むため、アクセス情報がGoogleに送られることがあります。広告は表示しません。","To load typefaces (Google Fonts), access information may be sent to Google. No ads are shown."),
 L("StamPON! は日々の記録のための道具で、医療上の助言や診断をするものではありません。薬やお酒、体調についてのご判断は、医師や薬剤師などの専門家にご相談ください。","StamPON! is a tool for keeping daily records. It does not give medical advice or diagnoses. For decisions about medication, alcohol or your health, please consult a doctor, pharmacist or other professional."),
],
"q_eyebrow":"CONTACT",
"q_h":L("ご意見・不具合のご連絡","Feedback & bug reports"),
"q_sub":L("不具合の報告も、ご要望も、ひとことの感想も歓迎です。<br>個別のお返事はお約束できませんが、すべて読んでいます。","Bug reports, requests and quick thoughts are all welcome.<br>I can't promise a personal reply, but I read everything."),
"q_kind":L("種類","Type"),"q_kinds":[("bug",L("不具合","Bug")),("request",L("ご要望","Request")),("thanks",L("感想","Thoughts")),("other",L("その他","Other"))],
"q_body":L("内容","Message"),
"q_ph":L("不具合の場合は、お使いの機種(例:iPhone 15)、どの画面で、何をしたら、どうなったかを書いていただけると助かります。","For a bug, it helps to include your device (e.g. iPhone 15), which screen you were on, what you did, and what happened."),
"q_contact":L("連絡先(返信がほしい場合のみ)","Contact (only if you'd like a reply)"),"q_cph":L("メールアドレスなど","Email address, etc."),
"q_note":L("書いていただいた連絡先は、返信のためだけに使います。","Your contact details are used only to reply."),
"q_send":L("送信する","Send"),
"q_mail":L("メールでのご連絡:","Or email:"),
"q_js":{"empty":L("内容を書いてください。","Please write a message."),"sending":L("送信しています…","Sending…"),"ok":L("送信しました。ありがとうございます。","Sent. Thank you!"),"rate":L("短い間に送信が続いたため、しばらくしてからお試しください。","Too many messages in a short time. Please try again later."),"long":L("内容が長すぎます。3000字以内にしてください。","Too long. Please keep it under 3000 characters."),"ng":L("送信できませんでした。時間をおいて、もう一度お試しください。","Couldn't send. Please try again in a while."),"net":L("送信できませんでした。通信状況を確認して、もう一度お試しください。","Couldn't send. Check your connection and try again.")},
"foot":L("© StamPON! ・ 評価版","© StamPON! ・ Evaluation version"),"foot_c":L("ご意見・不具合のご連絡","Feedback & bug reports"),
}
def g(k,lg):
    v=C[k];return v[lg] if isinstance(v,dict) else v
def build(lg):
    p="" if lg=="ja" else "en/"
    app="../" if lg=="ja" else "../../"
    other_href="en/" if lg=="ja" else "../"
    other_label="English" if lg=="ja" else "日本語"
    img=lambda n:"img/%s_%s.webp"%(n,lg)
    cards=CARDS
    for ja,(c) in zip(["水分補給","日々の体調","読書","セルフケア"],C["k_c"]):
        cards=cards.replace(">"+ja+"<",">"+c[lg]+"<")
    steps=""
    for i,(h,t,im,alt,strip) in enumerate(C["steps"],1):
        cls=' class="strip"' if strip else ''
        steps+='<div class="step"><div class="tx"><span class="num">%d</span><h3>%s</h3><p>%s</p></div><img%s src="%s" alt="%s" width="%s" height="%s" loading="lazy"></div>\n'%(i,h[lg],t[lg],cls,img(im),alt[lg],"444" if im=="steps" else ("716" if im=="catrow" else "390"),"284" if im=="steps" else ("384" if im=="catrow" else "844"))
    first="".join('<div class="fcard"><span class="num">%d</span><h3>%s</h3><p>%s</p></div>'%(i,h[lg],t[lg]) for i,(h,t) in enumerate(C["first"],1))
    first='<div class="first"><h3 class="fh">%s</h3><p class="fsub">%s</p><div class="fgrid">%s</div><p class="fwarn"><b>%s</b> %s</p></div>'%(C["first_h"][lg],C["first_sub"][lg],first,"⚠ " + ("ご注意" if lg=="ja" else "Important"),C["first_warn"][lg])
    pv="".join("<li>%s</li>"%x[lg] for x in C["pv"])
    faq="".join('<details><summary>%s</summary><p>%s</p></details>\n'%(q[lg],a[lg]) for q,a in C["faq"])
    kinds="".join('<label class="chip"><input type="radio" name="kind" value="%s"%s><span>%s</span></label>\n'%(v,' checked' if v=="bug" else '',l[lg]) for v,l in C["q_kinds"])
    js={k:v[lg] for k,v in C["q_js"].items()}
    import json
    html='''<!DOCTYPE html>
<html lang="%(lg)s">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<meta property="og:type" content="website"><meta property="og:site_name" content="StamPON!"><meta property="og:title" content="StamPON!"><meta property="og:description" content="%(desc)s"><meta property="og:image" content="https://stampon.app/og/og_%(lg)s.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:url" content="https://stampon.app/%(ogpath)s"><meta property="og:locale" content="%(oglc)s">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="StamPON!"><meta name="twitter:description" content="%(desc)s"><meta name="twitter:image" content="https://stampon.app/og/og_%(lg)s.png">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>%(title)s</title>
<meta name="description" content="%(desc)s">
<link rel="alternate" hreflang="ja" href="https://stampon.app/about/"><link rel="alternate" hreflang="en" href="https://stampon.app/about/en/">
<link rel="icon" href="%(app)sicon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700;900&display=swap">
<style>
%(css)s
</style>
</head>
<body>
<header><div class="wrap"><a class="logo" href="#top">Stam<b>PON!</b></a><nav><a class="hide" href="#concept">%(nav_about)s</a><a href="#tutorial">%(nav_how)s</a><a href="%(appq)s">%(nav_app)s</a><a class="lang" href="%(oh)s" hreflang="%(olg)s" lang="%(olg)s">%(ol)s</a></nav></div></header>

<section id="top"><div class="wrap">
<div><p class="eyebrow">YOUR FEEL-GOOD CALENDAR</p><h1>%(h1)s</h1>
<p>%(hero_p)s</p>
<a class="btn" href="%(appq)s">%(cta)s</a></div>
<img class="shot" src="%(hero)s" alt="%(hero_alt)s" width="390" height="844">
</div></section>

<section id="concept"><div class="wrap">
<div class="dots" aria-hidden="true"><i style="background:#8a6fd1"></i><i style="background:#d9a93f"></i><i style="background:#86bde6"></i><i style="background:#f1816f"></i><i style="background:#5fa882"></i><i style="background:#dd5f95"></i><i style="background:#a4cf5a"></i></div>
<h2>%(c_h)s</h2>
<p>%(c_p)s</p>
<p class="quiet">%(c_q)s</p>
</div></section>

<section class="split" id="tap"><div class="wrap">
<div><p class="eyebrow">TAP &amp; STAMP</p><h2>%(t_h)s</h2>
<p>%(t_p)s</p></div>
<img src="%(week)s" alt="%(t_alt)s" width="390" height="844" loading="lazy">
</div></section>

<section id="custom"><div class="wrap">
<h2>%(k_h)s</h2>
<p>%(k_p)s</p>
%(cards)s
<p class="more">%(k_n)s</p>
</div></section>

<section class="split alt rev" id="memo"><div class="wrap">
<div><p class="eyebrow">MEMO</p><h2>%(m_h)s</h2>
<p>%(m_p)s</p></div>
<img src="%(memo)s" alt="%(m_alt)s" width="390" height="844" loading="lazy">
</div></section>

<section id="story"><div class="wrap">
<p class="eyebrow">OUR STORY</p>
<h2>%(s_h)s</h2>
<p>%(s_p1)s</p>
<p>%(s_p2)s</p>
<a class="btn" href="%(appq)s">%(s_btn)s</a>
</div></section>

<section id="tutorial"><div class="wrap">
<p class="eyebrow" style="text-align:center">HOW TO</p>
<h2>%(h_h)s</h2><p class="sub">%(h_sub)s</p>
%(first)s
%(steps)s</div></section>

<section id="faq"><div class="wrap">
<h2>%(f_h)s</h2>
%(faq)s</div></section>

<section id="contact"><div class="wrap">
<p class="eyebrow" style="text-align:center">CONTACT</p>
<h2>%(q_h)s</h2>
<p class="sub">%(q_sub)s</p>
<form id="fbForm" novalidate>
<fieldset><legend>%(q_kind)s</legend>
%(kinds)s</fieldset>
<div><label class="l" for="fbText">%(q_body)s</label><textarea id="fbText" maxlength="3000" placeholder="%(q_ph)s"></textarea></div>
<div><label class="l" for="fbContact">%(q_contact)s</label><input type="text" id="fbContact" maxlength="200" autocomplete="off" placeholder="%(q_cph)s"><small>%(q_note)s</small></div>
<div class="hp" aria-hidden="true"><label>Website<input type="text" id="fbWeb" tabindex="-1" autocomplete="off"></label></div>
<button class="btn" id="fbSend" type="submit">%(q_send)s</button>
<div id="fbMsg" role="status" aria-live="polite"></div>
</form>
<p class="mail">%(q_mail)s<a href="mailto:contact@stampon.app">contact@stampon.app</a></p>
</div></section>
<section id="privacy"><div class="wrap">
<h2>%(pv_h)s</h2>
<ul class="plist">%(pv)s</ul></div></section>
<section id="end"><div class="wrap"><img src="%(hana)s" alt="" width="96" height="96"><p>%(s_close)s</p>
<a class="btn" href="%(appq)s">%(s_btn)s</a>
<a class="totop" href="#top">%(totop)s</a></div></section>
<footer>%(foot)s ・ <a href="#contact">%(foot_c)s</a></footer>
<script>
(function(){var M=%(js)s;var f=document.getElementById("fbForm"),m=document.getElementById("fbMsg"),b=document.getElementById("fbSend");
function say(t,c){m.textContent=t;m.className=c||""}
f.addEventListener("submit",function(e){e.preventDefault();
var kind=(f.querySelector("input[name=kind]:checked")||{}).value,msg=document.getElementById("fbText").value.trim();
if(msg.length<2){say(M.empty,"ng");return}
b.disabled=true;say(M.sending,"");
fetch("/api/feedback",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({kind:kind,msg:msg,contact:document.getElementById("fbContact").value,website:document.getElementById("fbWeb").value,lang:document.documentElement.lang||"ja"})})
.then(function(r){return r.json().catch(function(){return{}}).then(function(j){return{ok:r.ok,s:r.status,j:j}})})
.then(function(x){if(x.ok){say(M.ok,"ok");f.reset();setTimeout(function(){b.disabled=false},3000)}
else if(x.s==429){say(M.rate,"ng");b.disabled=false}
else if(x.s==413){say(M.long,"ng");b.disabled=false}
else{say(M.ng,"ng");b.disabled=false}})
.catch(function(){say(M.net,"ng");b.disabled=false})});
})();
</script>
</body></html>
'''%dict(first=first,ogpath="about/" if lg=="ja" else "about/en/",oglc="ja_JP" if lg=="ja" else "en_US",lg=lg,app=app,appq=app+"?from=about",css=CSS,title=g("title",lg),desc=g("desc",lg),nav_about=g("nav_about",lg),nav_how=g("nav_how",lg),nav_app=g("nav_app",lg),oh=other_href,olg="en" if lg=="ja" else "ja",ol=other_label,h1=g("h1",lg),hero_p=g("hero_p",lg),cta=g("cta",lg),hero=img("hero"),hero_alt=g("hero_alt",lg),c_h=g("c_h",lg),c_p=g("c_p",lg),c_q=g("c_q",lg),t_h=g("t_h",lg),t_p=g("t_p",lg),week=img("week"),t_alt=g("t_alt",lg),k_h=g("k_h",lg),k_p=g("k_p",lg),cards=cards,k_n=g("k_n",lg),m_h=g("m_h",lg),m_p=g("m_p",lg),memo=img("memo"),m_alt=g("m_alt",lg),s_h=g("s_h",lg),s_p1=g("s_p1",lg),s_p2=g("s_p2",lg),s_close=g("s_close",lg),hana=("img/hanamaru.png" if lg=="ja" else "../img/hanamaru.png"),s_btn=g("s_btn",lg),totop=g("totop",lg),h_h=g("h_h",lg),h_sub=g("h_sub",lg),steps=steps,f_h=g("f_h",lg),faq=faq,pv=pv,pv_h=g("pv_h",lg),q_h=g("q_h",lg),q_sub=g("q_sub",lg),q_kind=g("q_kind",lg),kinds=kinds,q_body=g("q_body",lg),q_ph=g("q_ph",lg),q_contact=g("q_contact",lg),q_cph=g("q_cph",lg),q_note=g("q_note",lg),q_send=g("q_send",lg),q_mail=g("q_mail",lg),foot=g("foot",lg),foot_c=g("foot_c",lg),js=json.dumps(js,ensure_ascii=False))
    out=os.path.join(R,"public","about",p,"index.html")
    os.makedirs(os.path.dirname(out),exist_ok=True)
    open(out,"w",encoding="utf-8").write(html);print("about",lg,len(html))
for lg in ("ja","en"): build(lg)
