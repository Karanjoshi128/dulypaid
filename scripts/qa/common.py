"""Shared config for the QA audits: where the app runs, who signs in, which
routes exist (seeded ids resolved from the local database) and viewport sizes.

Env: QA_BASE (default http://localhost:3000), PSQL (path to psql),
QA_PG (psql connection args, default the throwaway local database).
"""
import os
import shlex
import subprocess
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parents[2]
BASE = os.environ.get("QA_BASE", "http://localhost:3000")
AXE = ROOT / "node_modules" / "axe-core" / "axe.min.js"
PSQL = os.environ.get("PSQL", "psql")
PG_ARGS = shlex.split(os.environ.get("QA_PG", "-h 127.0.0.1 -p 55432 -U postgres -d bahi_dev"))
VIEWPORTS = {"small": (360, 740), "phone": (390, 844), "tablet": (768, 1024), "laptop": (1024, 768), "desktop": (1440, 900)}
# Sign-in uses the dev-only login cookie (Supabase unconfigured; on a production
# build also UNSAFE_DEV_AUTH=1 with a localhost APP_URL).
COOKIE = "dulypaid_dev_email"
ADMIN = os.environ.get("QA_ADMIN_EMAIL", "joshikaran.work@gmail.com")
EMAIL = {"new": "qa.fresh@example.com", "validate": "qa.validate@example.com", "demo": "demo@example.com", "admin": ADMIN}

if not AXE.exists():
    sys.exit(f"axe-core not found at {AXE}; run pnpm install")


def sql(q):
    return subprocess.run([PSQL, *PG_ARGS, "-tAc", q], capture_output=True, text=True).stdout.strip()


def one(q):
    return sql(q).splitlines()[0].strip()


W = "join app.\"Workspace\" w on w.id=x.\"workspaceId\" where w.handle='aanya-demo'"
D1 = one(f"select x.id from app.\"Deal\" x {W} and x.title='Diwali glow edit'")
D2 = one(f"select x.id from app.\"Deal\" x {W} and x.title='30-day strength challenge'")
I1 = one(f"select x.id from app.\"Invoice\" x {W} and x.number='AK/26-27/001'")
I3 = one(f"select x.id from app.\"Invoice\" x {W} and x.number='AK/26-27/003'")
B1 = one(f"select x.id from app.\"Brand\" x {W} and x.name='Glowkind'")

PAGES = [
    # (who, path) who: "-" signed out, "new" fresh user, "demo" demo creator, "admin"
    ("-", "/"), ("-", "/login"), ("-", "/privacy"), ("-", "/terms"), ("-", "/refunds"), ("-", "/contact"),
    ("-", "/c/aanya-demo"), ("-", "/this-page-does-not-exist"),
    ("new", "/onboarding"),
    ("demo", "/dashboard"), ("demo", "/deals"), ("demo", "/deals?view=board"), ("demo", "/deals?status=OVERDUE"),
    ("demo", "/deals/new"), ("demo", f"/deals/{D1}"), ("demo", f"/deals/{D1}/edit"), ("demo", f"/deals/{D2}"),
    ("demo", "/brands"), ("demo", f"/brands/{B1}"), ("demo", "/calendar"),
    ("demo", "/invoices"), ("demo", "/invoices/new"), ("demo", f"/invoices/new?deal={D2}"), ("demo", f"/invoices/{I1}"), ("demo", f"/invoices/{I3}"),
    ("demo", "/payments"), ("demo", "/tax"), ("demo", "/tax?tab=gst"), ("demo", "/tax?tab=tds"), ("demo", "/tax?tab=advance"),
    ("demo", "/expenses"), ("demo", "/reports"),
    ("demo", "/affiliates"), ("demo", "/affiliates?tab=earnings"), ("demo", "/affiliates?tab=programs"),
    ("demo", "/media-kit"), ("demo", "/reminders"), ("demo", "/reminders?tab=all"),
    ("demo", "/settings/profile"), ("demo", "/settings/business"), ("demo", "/settings/invoicing"), ("demo", "/settings/defaults"),
    ("demo", "/settings/notifications"), ("demo", "/settings/team"), ("demo", "/settings/billing"), ("demo", "/settings/data"),
    ("admin", "/admin"),
]
