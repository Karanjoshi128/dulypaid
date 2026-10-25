"""Page audit: every route in light and dark at each viewport.

Per page: HTTP status, console and page errors, failed requests, horizontal
overflow, content cut off by its container or squeezed to nothing, clipped
text, <select> popup colours (the OS draws the dropdown from them), and
axe-core WCAG 2 A/AA rules. Writes report.json and a full-page screenshot per
page into OUTDIR; summarise with summary.py.

usage: python -I scripts/qa/audit_pages.py OUTDIR [light,dark] [small,phone,tablet,laptop,desktop]
"""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
from common import AXE, BASE, COOKIE, EMAIL, PAGES, VIEWPORTS  # noqa: E402

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
THEMES = (sys.argv[2] if len(sys.argv) > 2 else "light,dark").split(",")
VPS = {k: VIEWPORTS[k] for k in (sys.argv[3] if len(sys.argv) > 3 else ",".join(VIEWPORTS)).split(",")}

PROBE = r"""
() => {
  const parse = (c) => {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillStyle = c; const v = ctx.fillStyle;
    if (v.startsWith('#')) { const n = parseInt(v.slice(1), 16); return [(n>>16)&255, (n>>8)&255, n&255, 1]; }
    const m = v.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] ?? 1];
  };
  const lum = ([r,g,b]) => { const f = (x) => { x/=255; return x <= .03928 ? x/12.92 : ((x+.055)/1.055)**2.4; }; return .2126*f(r)+.7152*f(g)+.0722*f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p,q)=>q-p); return (x+.05)/(y+.05); };
  const out = { overflowX: document.documentElement.scrollWidth - innerWidth, selects: [], clipped: [], offscreen: [], cut: [], collapsed: [] };
  for (const s of document.querySelectorAll('select')) {
    if (!s.offsetParent) continue;
    const sb = parse(getComputedStyle(s).backgroundColor), sc = parse(getComputedStyle(s).color);
    const o = s.options[1] || s.options[0];
    const ob = parse(getComputedStyle(o).backgroundColor), oc = parse(getComputedStyle(o).color);
    const bg = ob[3] >= 0.99 ? ob : sb;
    out.selects.push({ id: s.id || s.getAttribute('aria-label') || s.name, selectBgAlpha: sb[3], optionBgAlpha: ob[3],
      optionContrast: +ratio(oc, bg).toFixed(2), selectContrast: +ratio(sc, sb[3] >= .99 ? sb : [255,255,255]).toFixed(2) });
  }
  // Text clipped by overflow:hidden without an ellipsis.
  for (const el of document.querySelectorAll('body *')) {
    if (!el.offsetParent || el.children.length) continue;
    const cs = getComputedStyle(el);
    // Screen-reader-only text is meant to be clipped to nothing.
    if (cs.clipPath !== 'none' || cs.clip !== 'auto' || (cs.position === 'absolute' && el.clientWidth <= 1)) continue;
    if ((cs.overflow === 'hidden' || cs.overflowX === 'hidden') && cs.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2 && el.textContent.trim()) {
      out.clipped.push((el.textContent.trim().slice(0, 40)) + ' <' + el.tagName.toLowerCase() + '>');
    }
    const r = el.getBoundingClientRect();
    if (el.closest('[aria-hidden="true"]') || el.closest('[class*="overflow-x-auto"],[class*="overflow-auto"],[class*="scrollbar-none"]')) continue;
    if (r.width && r.right > innerWidth + 1 && cs.position !== 'fixed') {
      out.offscreen.push((el.textContent.trim().slice(0, 30) || el.tagName.toLowerCase()) + ` (${Math.round(r.right)}px)`);
    }
    // Cut off by a clipping ancestor (a card with overflow hidden), even when inside the viewport.
    if (r.width && cs.position !== 'fixed') {
      let a = el.parentElement;
      while (a && getComputedStyle(a).overflowX === 'visible') a = a.parentElement;
      if (a && a !== document.body && a !== document.documentElement && /hidden|clip/.test(getComputedStyle(a).overflowX)) {
        const ar = a.getBoundingClientRect();
        const truncating = [el, ...(function* () { let q = el.parentElement; while (q && q !== a) { yield q; q = q.parentElement; } })()].some(q => getComputedStyle(q).textOverflow === 'ellipsis');
        if (!truncating && (r.right > ar.right + 2 || r.left < ar.left - 2) && ar.width > 40) {
          out.cut.push((el.textContent.trim().slice(0, 30) || el.tagName.toLowerCase()) + ` (${Math.round(r.left)}-${Math.round(r.right)} in ${Math.round(ar.left)}-${Math.round(ar.right)})`);
        }
      }
    }
    // Text squeezed to nothing, e.g. a grid column that collapsed.
    if (el.textContent.trim() && cs.display !== 'none' && cs.clip === 'auto' && r.width < 2 && el.offsetParent && getComputedStyle(el.parentElement).display !== 'none') {
      out.collapsed.push(el.textContent.trim().slice(0, 30));
    }
  }
  out.cut = [...new Set(out.cut)].slice(0, 8);
  out.collapsed = [...new Set(out.collapsed)].slice(0, 8);
  out.clipped = [...new Set(out.clipped)].slice(0, 8);
  out.offscreen = [...new Set(out.offscreen)].slice(0, 8);
  return out;
}
"""

AXE_RUN = """
async () => {
  const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] }, resultTypes: ['violations'] });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length,
    nodes: v.nodes.slice(0, 4).map(n => ({ t: n.target.join(' '), why: (n.failureSummary || '').split('\\n').slice(1, 2).join(' ').slice(0, 160) })) }));
}
"""

report = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    for theme in THEMES:
        for vp_name, (w, h) in VPS.items():
            contexts = {}
            for who, path in PAGES:
                if who not in contexts:
                    c = browser.new_context(viewport={"width": w, "height": h}, color_scheme=theme, device_scale_factor=1)
                    if who != "-":
                        c.add_cookies([{"name": COOKIE, "value": EMAIL[who], "url": BASE}])
                    contexts[who] = c
                page = contexts[who].new_page()
                errors, failed = [], []
                page.on("console", lambda m, e=errors: e.append(m.text[:200]) if m.type == "error" else None)
                page.on("pageerror", lambda ex, e=errors: e.append("pageerror: " + str(ex)[:200]))
                page.on("response", lambda r, f=failed: f.append(f"{r.status} {r.url[-60:]}") if r.status >= 400 else None)
                try:
                    resp = page.goto(BASE + path, wait_until="networkidle", timeout=60000)
                    status = resp.status if resp else 0
                except Exception as ex:  # noqa: BLE001
                    status, errors = 0, [f"goto failed: {ex}"]
                page.wait_for_timeout(300)
                probe = page.evaluate(PROBE)
                page.add_script_tag(path=str(AXE))
                axe = page.evaluate(AXE_RUN)
                name = f"{theme}-{vp_name}-" + (path.strip("/").replace("/", "_").replace("?", "_").replace("=", "-") or "home")[:60]
                page.screenshot(path=str(OUT / f"{name}.png"), full_page=True)
                expected404 = path == "/this-page-does-not-exist"
                rec = {
                    "theme": theme, "vp": vp_name, "path": path, "status": status, "url": page.url.replace(BASE, ""),
                    "errors": [] if expected404 else errors[:5], "failed": [] if expected404 else failed[:5],
                    "overflowX": probe["overflowX"], "clipped": probe["clipped"], "offscreen": probe["offscreen"], "cut": probe["cut"], "collapsed": probe["collapsed"],
                    "badSelects": [s for s in probe["selects"] if s["selectBgAlpha"] < 0.99 or s["optionBgAlpha"] < 0.99 or s["optionContrast"] < 4.5 or s["selectContrast"] < 4.5],
                    "selects": len(probe["selects"]), "axe": axe, "shot": name,
                }
                report.append(rec)
                problems = []
                if status not in (200,) and not expected404: problems.append(f"status {status}")
                if rec["errors"]: problems.append(f"{len(rec['errors'])} console errors")
                if rec["failed"]: problems.append(f"failed requests {rec['failed'][:2]}")
                if probe["overflowX"] > 0: problems.append(f"overflowX {probe['overflowX']}")
                if rec["badSelects"]: problems.append(f"bad selects {rec['badSelects']}")
                if probe["clipped"]: problems.append(f"clipped {probe['clipped'][:3]}")
                if probe["offscreen"]: problems.append(f"offscreen {probe['offscreen'][:3]}")
                if probe["cut"]: problems.append(f"cut {probe['cut'][:3]}")
                if probe["collapsed"]: problems.append(f"collapsed {probe['collapsed'][:3]}")
                if axe: problems.append("axe " + ", ".join(f"{a['id']}×{a['n']}" for a in axe))
                print(f"{theme:5} {vp_name:7} {path[:44]:44} {'OK' if not problems else ' | '.join(problems)}", flush=True)
                page.close()
            for c in contexts.values():
                c.close()
    browser.close()

(OUT / "report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
print("pages:", len(report), "with problems:", sum(1 for r in report if r["errors"] or r["failed"] or r["overflowX"] > 0 or r["badSelects"] or r["clipped"] or r["offscreen"] or r.get("cut") or r.get("collapsed") or r["axe"]))
