"""Interaction audit: open every popup on every page and check it.

For each page, finds popup triggers (aria-haspopup / data-slot triggers) and
safe dialog-opener buttons ("Add ...", "Edit", "Record payment", ...), opens
each one, and checks the overlay: fits the viewport (or scrolls inside), no
horizontal overflow inside, focus moves in, Escape closes it and focus comes
back, and axe passes inside it. Menu items that open dialogs are followed one
level. Never clicks destructive actions and never submits.

usage: python -I scripts/qa/audit_interactions.py OUTDIR [theme:viewport,...] [path regex]
"""
import json
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
import common  # noqa: E402
from common import AXE, BASE, COOKIE, EMAIL, VIEWPORTS as VPS  # noqa: E402

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
RUNS = [tuple(x.split(":")) for x in (sys.argv[2] if len(sys.argv) > 2 else "light:desktop,dark:desktop,light:phone,dark:phone").split(",")]
# Public pages with nothing to open are skipped.
PAGES = [(w, p) for w, p in common.PAGES if w != "-" or p in ("/", "/c/aanya-demo", "/login")]
PAGES = list(dict.fromkeys(PAGES))
if len(sys.argv) > 3:
    PAGES = [(w, p) for w, p in PAGES if re.search(sys.argv[3], p)]

SAFE_BUTTON = re.compile(r"^(add|new link|new program|edit|record|mark filed|mark as filed|send to brand|send again|log |open menu|search)", re.I)
SAFE_ITEM = re.compile(r"^(edit|send|nudge|record|add|rename)", re.I)
DANGER = re.compile(r"(delete|remove|archive|cancel|sign out|log out|void|duplicate|paid|unmark|undo|revoke|leave|reset|regenerate|copy|download|export|upload|light|dark|system)", re.I)
OVERLAY = '[data-slot="dialog-content"],[data-slot="sheet-content"],[data-slot="dropdown-menu-content"],[data-slot="popover-content"],[data-slot="select-content"],[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]'

MARK = r"""
([safeBtn, danger]) => {
  const safe = new RegExp(safeBtn, 'i'), bad = new RegExp(danger, 'i');
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !el.closest('[inert],[aria-hidden="true"]'); };
  const name = (el) => (el.getAttribute('aria-label') || el.innerText || el.title || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  document.querySelectorAll('[data-qa]').forEach(e => e.removeAttribute('data-qa'));
  const seen = new Set(), out = [];
  for (const el of document.querySelectorAll('button, [role="button"], [aria-haspopup]')) {
    if (!vis(el) || el.disabled) continue;
    if (el.form && el.type === 'submit') continue;  // never submit a form
    const n = name(el);
    const popup = el.hasAttribute('aria-haspopup') || /trigger$/.test(el.dataset.slot || '');
    if (/tabs-trigger|tooltip-trigger/.test(el.dataset.slot || '')) continue;
    if (!popup && !(safe.test(n) && !bad.test(n))) continue;
    if (popup && bad.test(n) && !/menu|more|options|actions/i.test(n)) continue;
    const key = (el.dataset.slot || el.getAttribute('aria-haspopup') || 'btn') + '|' + n.replace(/\d+/g, '#');
    if (seen.has(key)) continue;
    seen.add(key);
    el.setAttribute('data-qa', String(out.length));
    out.push({ i: out.length, name: n || '(unnamed ' + el.tagName.toLowerCase() + ')', kind: el.getAttribute('aria-haspopup') || el.dataset.slot || 'button' });
  }
  return out;
}
"""

INSPECT = r"""
(sel) => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
  const all = [...document.querySelectorAll(sel)].filter(vis);
  // Outermost overlays only.
  const tops = all.filter(el => !all.some(o => o !== el && o.contains(el)));
  document.querySelectorAll('[data-qa-overlay]').forEach(e => e.removeAttribute('data-qa-overlay'));
  return tops.map((el, k) => {
    el.setAttribute('data-qa-overlay', String(k));
    const r = el.getBoundingClientRect();
    const scrollsY = (n) => { const cs = getComputedStyle(n); return /(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1; };
    let scrolls = scrollsY(el) || [...el.querySelectorAll('*')].some(scrollsY);
    const wide = [];
    for (const d of el.querySelectorAll('*')) {
      const dr = d.getBoundingClientRect();
      if (dr.width && dr.right > r.right + 1 && !d.closest('[class*="overflow-x-auto"],[class*="overflow-auto"],[data-slot="scroll-area-viewport"]') && getComputedStyle(d).position !== 'fixed') {
        wide.push(((d.innerText || '').trim().slice(0, 30) || d.tagName.toLowerCase()) + ` +${Math.round(dr.right - r.right)}px`);
      }
    }
    // Any visible text cut off without an ellipsis.
    const clipped = [];
    for (const d of el.querySelectorAll('*')) {
      if (d.children.length || !(d.textContent || '').trim()) continue;
      const cs = getComputedStyle(d);
      if (d.clientWidth <= 1 || cs.clip !== 'auto' || cs.clipPath !== 'none') continue;  // screen-reader-only text
      if ((cs.overflow === 'hidden' || cs.overflowX === 'hidden') && cs.textOverflow !== 'ellipsis' && d.scrollWidth > d.clientWidth + 2) clipped.push(d.textContent.trim().slice(0, 30));
    }
    return {
      role: el.getAttribute('role') || el.dataset.slot, title: (el.querySelector('h2,h1,[data-slot$="title"]')?.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 50),
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], vw: innerWidth, vh: innerHeight,
      offscreen: r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || (r.bottom > innerHeight + 1 && !scrolls),
      focusInside: el.contains(document.activeElement),
      wide: [...new Set(wide)].slice(0, 4), clipped: [...new Set(clipped)].slice(0, 4),
      items: [...el.querySelectorAll('[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"]')].filter(vis).map(m => (m.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)),
      labelless: [...el.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(vis).filter(f => f.getBoundingClientRect().width > 1 && getComputedStyle(f).clipPath === 'none' && !f.closest('[aria-hidden="true"]')).filter(f => !(f.labels && f.labels.length) && !f.getAttribute('aria-label') && !f.getAttribute('aria-labelledby')).map(f => f.name || f.id || f.type),
    };
  });
}
"""

AXE_RUN = """
async () => {
  const r = await axe.run({ include: [['[data-qa-overlay]']] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] }, resultTypes: ['violations'] });
  return r.violations.map(v => ({ id: v.id, n: v.nodes.length, nodes: v.nodes.slice(0, 3).map(n => n.target.join(' ').slice(-70) + ' :: ' + (n.failureSummary || '').split('\\n').slice(1, 2).join(' ').slice(0, 120)) }));
}
"""


def overlays(page):
    return page.evaluate(INSPECT, OVERLAY)


def close_all(page):
    for _ in range(3):
        if not overlays(page):
            return True
        page.keyboard.press("Escape")
        page.wait_for_timeout(350)
    return not overlays(page)


report = []


def check(page, label, ctx, shot_name, problems, popup=True):
    """Inspect what is open now, run axe inside it, screenshot."""
    page.wait_for_timeout(450)  # entry transitions
    ov = overlays(page)
    if not ov:
        # Only a popup trigger must open something; a plain "Add" may add a row inline.
        if popup:
            problems.append("nothing opened")
        return ov
    if not page.evaluate("() => typeof window.axe !== 'undefined'"):
        page.add_script_tag(path=str(AXE))
    axe = page.evaluate(AXE_RUN)
    for o in ov:
        if o["offscreen"]: problems.append(f"overlay off-screen {o['rect']} in {o['vw']}x{o['vh']}")
        if o["wide"]: problems.append(f"wider than overlay {o['wide']}")
        if o["clipped"]: problems.append(f"clipped {o['clipped']}")
        if o["labelless"]: problems.append(f"unlabelled fields {o['labelless']}")
        if o["role"] in ("dialog", "alertdialog", "dialog-content", "sheet-content", "menu", "dropdown-menu-content") and not o["focusInside"]:
            problems.append(f"focus not moved into {o['role']}")
    for a in axe:
        problems.append(f"axe {a['id']}x{a['n']} {a['nodes'][:2]}")
    page.screenshot(path=str(OUT / f"{shot_name}.png"))
    return ov


with sync_playwright() as p:
    browser = p.chromium.launch()
    for theme, vp in RUNS:
        w, h = VPS[vp]
        ctxs = {}
        for who, path in PAGES:
            if who not in ctxs:
                c = browser.new_context(viewport={"width": w, "height": h}, color_scheme=theme, device_scale_factor=1)
                if who != "-":
                    c.add_cookies([{"name": COOKIE, "value": EMAIL[who], "url": BASE}])
                ctxs[who] = c
            page = ctxs[who].new_page()
            errors = []
            page.on("console", lambda m, e=errors: e.append(m.text[:160]) if m.type == "error" and "Failed to load resource" not in m.text else None)
            page.on("pageerror", lambda ex, e=errors: e.append("pageerror: " + str(ex)[:160]))
            page.goto(BASE + path, wait_until="networkidle", timeout=60000)
            page.wait_for_timeout(300)
            triggers = page.evaluate(MARK, [SAFE_BUTTON.pattern, DANGER.pattern])
            slug = (path.strip("/").replace("/", "_").replace("?", "_").replace("=", "-") or "home")[:40]
            for t in triggers:
                problems = []
                url_before = page.url
                loc = page.locator(f'[data-qa="{t["i"]}"]')
                if not loc.count():
                    page.goto(BASE + path, wait_until="networkidle"); page.wait_for_timeout(300)
                    page.evaluate(MARK, [SAFE_BUTTON.pattern, DANGER.pattern])
                    loc = page.locator(f'[data-qa="{t["i"]}"]')
                    if not loc.count():
                        continue
                try:
                    loc.first.scroll_into_view_if_needed(timeout=3000)
                    loc.first.click(timeout=4000)
                except Exception as ex:  # noqa: BLE001
                    problems.append(f"click failed: {str(ex)[:80]}")
                page.wait_for_timeout(250)
                if page.url != url_before:
                    # It was a navigation, not a popup: not this audit's concern.
                    page.goto(BASE + path, wait_until="networkidle"); page.wait_for_timeout(300)
                    page.evaluate(MARK, [SAFE_BUTTON.pattern, DANGER.pattern])
                    continue
                name = f"{theme}-{vp}-{slug}-{t['i']:02d}"
                ov = check(page, t["name"], None, name, problems, popup=t["kind"] != "button") if not problems else []
                items = ov[0]["items"] if ov else []
                # Escape closes it, and focus goes back to the trigger.
                page.keyboard.press("Escape"); page.wait_for_timeout(400)
                if overlays(page):
                    problems.append("Escape did not close it")
                    close_all(page)
                elif ov and ov[0]["role"] not in ("listbox",):
                    back = page.evaluate("() => { const a = document.activeElement; return !!a && (a.hasAttribute('data-qa') || !!a.closest('[data-qa]')); }")
                    if not back:
                        problems.append("focus not returned to trigger")
                report.append({"theme": theme, "vp": vp, "path": path, "trigger": t["name"], "kind": t["kind"],
                               "title": ov[0]["title"] if ov else "", "problems": problems, "shot": name})
                print(f"{theme:5} {vp:7} {path[:32]:32} [{t['name'][:28]}] {ov[0]['title'][:24] if ov else ''!r}: {'OK' if not problems else ' | '.join(problems)}", flush=True)

                # Follow menu items that open dialogs, one level deep.
                for it in [x for x in items if SAFE_ITEM.search(x) and not DANGER.search(x)][:3]:
                    sub = []
                    try:
                        page.locator(f'[data-qa="{t["i"]}"]').first.click(timeout=4000)
                        page.wait_for_timeout(350)
                        page.get_by_role("menuitem", name=it, exact=True).first.click(timeout=4000)
                    except Exception as ex:  # noqa: BLE001
                        sub.append(f"menu item click failed: {str(ex)[:80]}")
                    page.wait_for_timeout(600)
                    if page.url != url_before:
                        page.goto(BASE + path, wait_until="networkidle"); page.wait_for_timeout(300)
                        page.evaluate(MARK, [SAFE_BUTTON.pattern, DANGER.pattern])
                        continue
                    sname = f"{name}-{re.sub(r'[^a-z]+', '-', it.lower())[:20]}"
                    sov = check(page, it, None, sname, sub) if not sub else []
                    page.keyboard.press("Escape"); page.wait_for_timeout(400)
                    if overlays(page):
                        sub.append("Escape did not close it"); close_all(page)
                    report.append({"theme": theme, "vp": vp, "path": path, "trigger": f"{t['name']} > {it}", "kind": "menuitem",
                                   "title": sov[0]["title"] if sov else "", "problems": sub, "shot": sname})
                    print(f"{theme:5} {vp:7} {path[:32]:32} [{t['name'][:14]} > {it[:20]}] {sov[0]['title'][:24] if sov else ''!r}: {'OK' if not sub else ' | '.join(sub)}", flush=True)
            if errors:
                report.append({"theme": theme, "vp": vp, "path": path, "trigger": "(page)", "kind": "console", "title": "", "problems": errors[:4], "shot": ""})
                print(f"{theme:5} {vp:7} {path[:32]:32} console: {errors[:2]}", flush=True)
            page.close()
        for c in ctxs.values():
            c.close()
    browser.close()

(OUT / "report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
bad = [r for r in report if r["problems"]]
print("interactions:", len(report), "with problems:", len(bad))
