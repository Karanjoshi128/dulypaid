"""Validation audit: submit each form empty or invalid and check the user is told why.

Per flow: what feedback appeared (toast, inline error, aria-invalid, native
validation), whether it's on screen, axe on the page with the feedback showing,
and that no row was created in the database.

usage: python -I scripts/qa/audit_validation.py OUTDIR [theme:viewport,...]
"""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
import common  # noqa: E402
from common import AXE, BASE, COOKIE, EMAIL, VIEWPORTS as VPS, W  # noqa: E402

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
RUNS = [tuple(x.split(":")) for x in (sys.argv[2] if len(sys.argv) > 2 else "light:desktop,dark:phone").split(",")]

COUNTS = {
    "deals": f'select count(*) from app."Deal" x {W}',
    "brands": f'select count(*) from app."Brand" x {W}',
    "invoices": f'select count(*) from app."Invoice" x {W}',
    "expenses": f'select count(*) from app."Expense" x {W}',
    "payments": f'select count(*) from app."Payment" x {W}',
    "links": f'select count(*) from app."AffiliateLink" x {W}',
    "socials": f'select count(*) from app."SocialProfile" x {W}',
    "inquiries": f'select count(*) from app."Inquiry" x {W}',
    "workspaces": 'select count(*) from app."Workspace"',
}


def counts():
    out = {}
    for k, q in COUNTS.items():
        try:
            out[k] = common.one(q)
        except Exception:  # noqa: BLE001  (table name differs: skip it)
            out[k] = "?"
    return out


def press(find):
    """Click the submit control, unless the form already blocks it by disabling it."""
    def run(page):
        btn = find(page)
        btn.wait_for(state="visible", timeout=5000)
        if btn.is_disabled():
            return "disabled"
        btn.click(timeout=5000)
    return run


page_submit = press(lambda page: page.locator("form button[type=submit]:visible").first)
in_dialog_submit = press(lambda page: page.locator('[data-slot="dialog-content"]').last.locator('[data-slot="dialog-footer"] button').last)
issue_submit = press(lambda page: page.get_by_role("button", name="Issue", exact=True).first)


def fill(sel, val):
    return lambda page: page.locator(sel).first.fill(val)


def click_text(name):
    return lambda page: page.get_by_role("button", name=name).first.click(timeout=5000)


FLOWS = [
    # (name, who, path, steps-before-submit, submit)
    ("login empty", "-", "/login", [], page_submit),
    ("login bad email", "-", "/login", [fill("input[type=email]", "not-an-email")], page_submit),
    ("onboarding empty", "validate", "/onboarding", [], page_submit),
    ("onboarding bad handle", "validate", "/onboarding", [fill("#name", "Q"), fill("#handle", "a b!")], page_submit),
    ("deal empty", "demo", "/deals/new", [], page_submit),
    ("invoice empty", "demo", "/invoices/new", [], issue_submit),
    ("brand empty", "demo", "/brands", [click_text("Add brand")], in_dialog_submit),
    ("expense empty", "demo", "/expenses", [click_text("Add expense")], in_dialog_submit),
    ("payment no amount", "demo", "/payments", [click_text("Record payment"), fill("#pamt", ""), fill("#ptds", "")], in_dialog_submit),
    ("affiliate link empty", "demo", "/affiliates", [click_text("New link")], in_dialog_submit),
    ("social empty", "demo", "/media-kit", [click_text("Add profile")], in_dialog_submit),
    ("business bad GSTIN", "demo", "/settings/business", [fill("#bg", "123")], lambda page: None),
    ("inquiry empty", "-", "/c/aanya-demo", [], page_submit),
]

FEEDBACK = r"""
() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; };
  const out = { toasts: [], inline: [], invalid: [], native: [] };
  for (const t of document.querySelectorAll('[data-sonner-toast]')) out.toasts.push({ text: t.innerText.trim().replace(/\s+/g, ' ').slice(0, 90), onScreen: onScreen(t), type: t.dataset.type });
  for (const e of document.querySelectorAll('.text-late-ink, [role=alert]')) if (vis(e) && e.innerText.trim()) out.inline.push({ text: e.innerText.trim().slice(0, 70), onScreen: onScreen(e) });
  for (const e of document.querySelectorAll('[aria-invalid=true]')) if (vis(e)) out.invalid.push(e.id || e.name || e.type);
  for (const e of document.querySelectorAll('input, select, textarea')) if (vis(e) && e.willValidate && !e.checkValidity() && !e.form?.noValidate) out.native.push((e.id || e.name) + ': ' + e.validationMessage.slice(0, 50));
  return out;
}
"""

AXE_RUN = """
async () => {
  const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] }, resultTypes: ['violations'] });
  return r.violations.map(v => ({ id: v.id, n: v.nodes.length, nodes: v.nodes.slice(0, 3).map(n => n.target.join(' ').slice(-60) + ' :: ' + (n.failureSummary || '').split('\\n').slice(1, 2).join(' ').slice(0, 110)) }));
}
"""

report = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    for theme, vp in RUNS:
        w, h = VPS[vp]
        for name, who, path, steps, submit in FLOWS:
            c = browser.new_context(viewport={"width": w, "height": h}, color_scheme=theme)
            if who != "-":
                c.add_cookies([{"name": COOKIE, "value": EMAIL[who], "url": BASE}])
            page = c.new_page()
            errors = []
            page.on("pageerror", lambda ex, e=errors: e.append("pageerror: " + str(ex)[:160]))
            page.goto(BASE + path, wait_until="networkidle", timeout=60000)
            page.wait_for_timeout(300)
            before = counts()
            problems = []
            blocked = False
            try:
                for s in steps:
                    s(page)
                    page.wait_for_timeout(400)
                blocked = submit(page) == "disabled"
            except Exception as ex:  # noqa: BLE001
                problems.append(f"step failed: {str(ex)[:120]}")
            page.wait_for_timeout(1600)
            fb = page.evaluate(FEEDBACK)
            after = counts()
            created = {k: (before[k], after[k]) for k in before if before[k] != after[k]}
            if created:
                problems.append(f"rows created {created}")
            if blocked:
                fb["native"].append("(submit disabled until the form is valid)")
            told = fb["toasts"] or fb["inline"] or fb["native"] or fb["invalid"]
            if not told:
                problems.append("no feedback shown")
            for t in fb["toasts"]:
                if not t["onScreen"]:
                    problems.append(f"feedback off-screen: {t['text'][:40]}")
            page.add_script_tag(path=str(AXE))
            for a in page.evaluate(AXE_RUN):
                problems.append(f"axe {a['id']}x{a['n']} {a['nodes'][:2]}")
            if errors:
                problems.append(f"errors {errors[:2]}")
            shot = f"{theme}-{vp}-{name.replace(' ', '-')}"
            page.screenshot(path=str(OUT / f"{shot}.png"))
            report.append({"theme": theme, "vp": vp, "flow": name, "feedback": fb, "problems": problems, "shot": shot})
            said = "; ".join([t["text"] for t in fb["toasts"]] + [t["text"] for t in fb["inline"]] + fb["native"])[:150]
            print(f"{theme:5} {vp:7} {name:22} {'OK' if not problems else ' | '.join(problems)}\n      feedback: {said or fb['invalid']}", flush=True)
            c.close()
    browser.close()

(OUT / "report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
print("flows:", len(report), "with problems:", sum(1 for r in report if r["problems"]))
