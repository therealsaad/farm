"""Real Chromium smoke against a fresh, isolated FunFarm demo.
Never use a real account or production API. No external network requests from browser.
"""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlparse
import sys
from playwright.sync_api import sync_playwright, expect

assert sys.argv[1:] == ["--isolated-demo"], "Explicit isolated-demo flag required"
config = dict(line.split("=", 1) for line in Path(".showcase/local.env").read_text().splitlines() if line and not line.startswith("#"))
assert config["NODE_ENV"] == "test"
assert config["MONGODB_URI"] == "mongodb://127.0.0.1:27017/?replicaSet=rs0"
assert config["FUNFARM_SHOWCASE_SEED"] == "YES"
base = "http://localhost:3000"
day = (datetime.now(timezone(timedelta(hours=5, minutes=30))) + timedelta(days=1)).date().isoformat()

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    errors = []
    def context(width=1366, height=900):
        ctx = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
        ctx.route("**/*", lambda route: route.continue_() if urlparse(route.request.url).hostname in ("localhost", "127.0.0.1") else route.abort())
        return ctx
    def new_page(ctx):
        page = ctx.new_page()
        page.set_default_timeout(25000)
        page.on("pageerror", lambda error: errors.append(type(error).__name__))
        return page
    def login(page, role, dashboard):
        page.goto(base + "/auth/login")
        page.get_by_label("Email address", exact=True).fill(role + "@showcase.example.invalid")
        page.get_by_label("Password", exact=True).fill(config["SHOWCASE_" + role.upper() + "_PASSWORD"])
        page.get_by_role("button", name="Sign in", exact=True).click()
        page.wait_for_url("**/dashboard/" + dashboard)
        expect(page.locator("main")).to_be_visible()
    guest = context()
    page = new_page(guest)
    login(page, "guest", "user")
    page.goto(base + "/")
    expect(page.get_by_role("heading", level=1)).to_contain_text("Into nature.")
    form = page.get_by_role("form", name="Search FunFarm inventory")
    form.locator('[name="city"]').select_option("Nashik")
    form.locator('[name="guests"]').fill("12")
    form.locator('[name="price"]').fill("2000")
    form.get_by_role("button", name="Find a stay").click()
    page.wait_for_url("**/search?**")
    page.get_by_role("link").filter(has_text="Demo Sage Retreat").click()
    page.wait_for_url("**/farmhouse/demo-sage-retreat")
    expect(page.get_by_role("heading", name="Demo Sage Retreat", exact=True)).to_be_visible()
    page.get_by_role("button", name="Open property photo gallery").click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.get_by_role("button", name="Zoom in", exact=True).click()
    expect(page.get_by_role("button", name="Reset 150%")).to_be_visible()
    page.get_by_role("button", name="Close gallery").click()
    page.get_by_label("Date", exact=True).fill(day)
    page.get_by_label("Guests", exact=True).fill("12")
    page.get_by_role("link", name="10:00 available, reserve slot").click()
    page.wait_for_url("**/booking/demo-sage-retreat?**")
    expect(page.get_by_label("Arrival date (IST)")).to_have_value(day)
    expect(page.get_by_label("Guests", exact=True)).to_have_value("12")
    page.get_by_role("button", name="Request temporary hold").click()
    page.get_by_role("link", name="Continue to test checkout").click()
    page.wait_for_url("**/checkout/**")
    checkout = page.url
    page.get_by_role("button", name="Create test order").click()
    page.get_by_role("button", name="Simulate success").click()
    expect(page.get_by_role("heading", name="Test booking confirmed", exact=True)).to_be_visible()
    expect(page.get_by_role("heading", name="Test receipt", exact=True)).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading", name="Test receipt", exact=True)).to_be_visible()
    page.goto(base + "/dashboard/user")
    expect(page.get_by_role("heading", name="Your reservations")).to_be_visible()
    page.goto(base + "/ai-assistant?lang=mr")
    expect(page.locator("main")).to_be_visible()
    guest.close()
    for role, dashboard, heading in [("owner","admin","Make every stay count."),("admin","superadmin","The whole ecosystem.")]:
        ctx = context()
        pg = new_page(ctx)
        login(pg, role, dashboard)
        expect(pg.get_by_role("heading", name=heading, exact=True)).to_be_visible()
        expect(pg.get_by_role("heading", name="Your numbers, in focus.")).to_be_visible()
        if role == "admin":
            expect(pg.get_by_role("heading", name="Automation control centre.")).to_be_visible()
        ctx.close()
    for width in (320, 390, 768):
        mobile = context(width, 844)
        pg = new_page(mobile)
        pg.goto(base + "/")
        expect(pg.get_by_role("heading", level=1)).to_be_visible()
        expect(pg.get_by_role("link", name="Open AI concierge", exact=True)).not_to_be_visible()
        menu = pg.get_by_role("button", name="Open navigation")
        expect(menu).to_be_in_viewport()
        menu.click()
        expect(pg.get_by_role("dialog")).to_be_visible()
        pg.keyboard.press("Escape")
        expect(pg.get_by_role("dialog")).not_to_be_visible()
        mobile.close()
        print(f"Mobile navigation passed at {width}px")
    browser.close()
    assert not errors, "Uncaught browser errors detected: " + ", ".join(errors)
print("Browser smoke passed: login, filters, gallery, calendar, test checkout persistence, role dashboards, mobile navigation.")
