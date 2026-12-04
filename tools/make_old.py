#!/usr/bin/env python3
"""Add the move-to-StamPON banner to the old github.io page. usage: make_old.py IN.html OUT.html"""
import sys,os
src,out=sys.argv[1:3];d=os.path.dirname(__file__)
t=open(src,encoding="utf-8").read();js=open(os.path.join(d,"old_banner.js"),encoding="utf-8").read()
assert "mvbar" not in t
i=t.rindex("</script>");t=t[:i]+js+"\n"+t[i:]
open(out,"w",encoding="utf-8").write(t);print("old ok",out)
