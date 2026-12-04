#!/usr/bin/env python3
"""Apply public-only extras (welcome screen, coach banner, guide link, migration receiver).
usage: extras.py IN.html OUT.html"""
import sys,os
d=os.path.dirname(__file__);src,out=sys.argv[1:3]
t=open(src,encoding="utf-8").read()
css=open(os.path.join(d,"extras.css"),encoding="utf-8").read();js=open(os.path.join(d,"extras.js"),encoding="utf-8").read()
def rep(o,n):
    global t
    assert t.count(o)==1,(o[:60],t.count(o));t=t.replace(o,n)
rep('var KEY="sticker-calendar-v2", S=','var FRESH=(function(){try{return !localStorage.getItem("sticker-calendar-v2")&&!localStorage.getItem("sticker-calendar-v1")}catch(e){return false}})();\nvar FIRST=FRESH&&!/#migrate=|#import/.test(location.hash);\nvar KEY="sticker-calendar-v2", S=')
rep('\nnorm();\nvar DOC=null, tm=null;','\nif(FRESH){S.cats=[{id:"mood",name:"睡眠",color:"#4a8fe0",kind:"pillow",show:true},{id:"ex",name:"エクササイズ",color:"#ee8a3c",kind:"sport",show:true},{id:"well",name:"よくできました",color:"#e65f9a",kind:"hanamaru",show:true}]}\nnorm();\nvar DOC=null, tm=null;')
rep('</style>',css+'</style>')
i=t.rindex('</script>');t=t[:i]+js+'\n'+t[i:]
open(out,"w",encoding="utf-8").write(t);print("extras ok",out)
