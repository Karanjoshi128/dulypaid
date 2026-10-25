"""Group the unique findings of an audit_pages.py report: python -I scripts/qa/summary.py OUTDIR/report.json"""
import json
import sys

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
from collections import defaultdict

rep = json.load(open(sys.argv[1], encoding="utf-8"))
uniq = defaultdict(list)
for r in rep:
    for a in r["axe"]:
        for n in a["nodes"]:
            key = (a["id"], n["t"][-90:], n["why"][:150])
            uniq[key].append(f'{r["theme"]}/{r["vp"]} {r["path"][:30]}')
    for k in ("errors", "failed", "clipped", "offscreen", "cut", "collapsed", "badSelects"):
        if r.get(k):
            uniq[(k, str(r[k])[:200], "")].append(f'{r["theme"]}/{r["vp"]} {r["path"][:30]}')
    if r["overflowX"] > 0:
        uniq[("overflowX", str(r["overflowX"]), "")].append(f'{r["theme"]}/{r["vp"]} {r["path"][:30]}')
for (rule, target, why), where in sorted(uniq.items()):
    print(f"[{rule}] {target}\n    {why}\n    on {len(where)}: {', '.join(sorted(set(where))[:4])}")
