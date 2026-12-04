#!/usr/bin/env python3
"""Build the public StamPON index.html from the private artifact source.
usage: make_public.py PRIVATE.html OUT.html   (then apply extras: python3 tools/extras.py OUT.html)"""
import json,sys,os
src,out=sys.argv[1:3]
P=json.load(open(os.path.join(os.path.dirname(__file__),"public_parts.json"),encoding="utf-8"))
L=open(src,encoding="utf-8").read().split("\n")
def idx(s,start=0):
    r=[i for i,l in enumerate(L) if s in l and i>=start];assert r,s;return r[0]
assert L.count(P["head_anchor"])==1;i=L.index(P["head_anchor"]);L[i:i]=P["head_tags"]
k=idx('id="scrim2"');D='<button class="btn" id="done2">\u9589\u3058\u308b</button>';assert L[k].count(D)==1;L[k]=L[k].replace(D,D+P["rst_btn"])
assert L.count(P["rst_next"])==1;L.insert(L.index(P["rst_next"]),P["rst_handler"])
e=[i for i,l in enumerate(L) if l.startswith('$("exp").onclick')];assert len(e)==1;L[e[0]]=P["exp_line"]
s=idx('(async function(){');t=idx('})();',s);L[s:t+1]=P["init_block"]
open(out,"w",encoding="utf-8").write("\n".join(L));print("ok",out)
