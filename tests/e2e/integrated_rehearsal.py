"""Actual Ollama, Chromium, MongoDB, Express and n8n in one disposable CI run.
No mocked model, browser speech or webhook responses. No external payments.
"""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlparse
import os
import re
import sys
import time
from playwright.sync_api import sync_playwright, expect

assert os.environ.get("CI") == "true" and sys.argv[1:] == ["--fresh-ci"]
config = dict(line.split("=", 1) for line in Path(".showcase/local.env").read_text().splitlines() if line and not line.startswith("#"))
assert config["NODE_ENV"] == "test"
assert config["MONGODB_URI"] == "mongodb://127.0.0.1:27017/?replicaSet=rs0"
assert config["FUNFARM_SHOWCASE_SEED"] == "YES"
assert config["FUNFARM_OLLAMA_MODEL"] == "qwen2.5:3b"
assert config["FUNFARM_CONCIERGE_PLANNER"] == "structured"
BASE = "http://localhost:3000"
API = BASE + "/api/funfarm"
DAY = (datetime.now(timezone(timedelta(hours=5, minutes=30))) + timedelta(days=1)).date().isoformat()

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    errors = []
    def login(role, dashboard):
        ctx = browser.new_context(viewport={"width": 540, "height": 960}, reduced_motion="reduce")
        ctx.route("**/*", lambda route: route.continue_() if urlparse(route.request.url).hostname in ("localhost", "127.0.0.1") else route.abort())
        pg = ctx.new_page()
        pg.set_default_timeout(30000)
        pg.on("pageerror", lambda e: errors.append(type(e).__name__))
        pg.goto(BASE + "/auth/login")
        pg.get_by_label("Email address", exact=True).fill(role + "@showcase.example.invalid")
        pg.get_by_label("Password", exact=True).fill(config["SHOWCASE_" + role.upper() + "_PASSWORD"])
        pg.get_by_role("button", name="Sign in", exact=True).click()
        pg.wait_for_url("**/dashboard/" + dashboard)
        return ctx, pg
    def get(ctx, path):
        r = ctx.request.get(API + path, timeout=10000)
        assert r.ok, "API failed: " + path.split("?")[0]
        return r.json()
    guest, page = login("guest", "user")
    assert get(guest, "/reservations")["reservations"] == [], "Fresh fixture required"
    caps = get(guest, "/concierge/capabilities")
    assert caps["model"] is True and caps["planner"] == "structured"
    preference = guest.request.patch(API + "/business/preferences", data={"revision":0,"city":"Nashik","followUp":False,"marketing":True}, headers={"Origin":BASE}, timeout=10000)
    assert preference.ok and preference.json()["preferences"]["revision"] == 1
    # Exercise the real shared Qwen planner through the synthetic channel preview.
    result = guest.request.post(API + "/business/concierge/remember", data={"city":"Nashik","guests":8,"language":"en"}, headers={"Origin":BASE}, timeout=110000)
    assert result.ok, "Local WhatsApp preview failed"
    preview = result.json()["preview"]
    assert preview["delivery"] == "disabled" and preview["source"] == "model_validated"
    assert [p["slug"] for p in preview["properties"]] == ["demo-sage-retreat"]
    assert not preview["availabilityChecked"]
    history = get(guest, "/business/concierge/history")["history"]
    assert len(history["entries"]) == 1 and history["entries"][0]["matchCount"] == 1
    assert guest.request.delete(API + "/business/concierge/history", headers={"Origin":BASE}, timeout=10000).ok
    assert get(guest, "/business/concierge/history")["history"]["entries"] == []
    print("PASS actual Qwen preview, explicit history save and deletion")
    page.goto(BASE + "/ai-assistant?lang=en")
    page.get_by_label("Your message", exact=True).fill("Find a farmhouse in Nashik with a pool for 12 guests, maximum 2000 rupees per hour.")
    page.get_by_role("button", name="Send", exact=True).click()
    expect(page.get_by_role("heading", name="Demo Sage Retreat", exact=True)).to_be_visible(timeout=100000)
    expect(page.get_by_text("AI interpreted filters · review before booking", exact=True)).to_be_visible()
    page.get_by_role("button", name="Review in exact inventory search").click()
    exact = page.locator("#exact-inventory-search")
    expect(exact.get_by_label("Exact city")).to_have_value("Nashik")
    expect(exact.get_by_label("Guests", exact=True)).to_have_value("12")
    expect(exact.get_by_label("Hourly budget (₹)")).to_have_value("2000")
    expect(exact.get_by_label("Property type")).to_have_value("farmhouse")
    expect(exact.get_by_role("checkbox", name="Pool", exact=True)).to_be_checked()
    assert get(guest, "/reservations")["reservations"] == [], "AI search must not create reservations"
    print("PASS actual Qwen browser recommendation and editable filter handoff")
    exact.get_by_label("Hourly budget (₹)").fill("1000")
    exact.get_by_role("button", name="Find matching properties").click()
    expect(page.get_by_text("No matches on this page.", exact=False)).to_be_visible()
    exact.get_by_label("Hourly budget (₹)").fill("2000")
    exact.get_by_role("button", name="Find matching properties").click()
    page.get_by_role("link", name="View listing and reserve", exact=True).click()
    page.wait_for_url("**/farmhouse/demo-sage-retreat")
    page.get_by_role("button", name="Open property photo gallery").click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.get_by_role("button", name="Close gallery").click()
    page.get_by_label("Date", exact=True).fill(DAY)
    page.get_by_label("Guests", exact=True).fill("12")
    page.get_by_role("link", name="10:00 available, reserve slot").click()
    page.wait_for_url("**/booking/demo-sage-retreat?**")
    expect(page.get_by_label("Arrival date (IST)")).to_have_value(DAY)
    expect(page.get_by_label("Guests", exact=True)).to_have_value("12")
    page.get_by_role("button", name="Request temporary hold").click()
    page.get_by_role("link", name="Continue to test checkout").click()
    page.wait_for_url("**/checkout/**")
    checkout = urlparse(page.url).path
    reservation = checkout.split("/")[-1]
    assert re.fullmatch(r"[a-f0-9]{24}", reservation)
    page.get_by_role("button", name="Create test order").click()
    page.get_by_role("button", name="Simulate success").click()
    expect(page.get_by_role("heading", name="Test booking confirmed", exact=True)).to_be_visible()
    expect(page.get_by_role("heading", name="Test receipt", exact=True)).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading", name="Test receipt", exact=True)).to_be_visible()
    data = get(guest, "/test/payments/checkout/" + reservation)["checkout"]
    assert data["reservation"]["status"] == "confirmed"
    assert data["receipt"]["reservationId"] == reservation and data["receipt"]["amountPaise"] == 720000
    assert data["receipt"]["mode"] == "test"
    print("PASS actual browser hold, simulated payment and persisted Rs 7200 test receipt")
    # Poll the committed inbox; do not call the tick endpoint or simulate delivery.
    deadline = time.monotonic() + 190
    receipts = []
    while time.monotonic() < deadline:
        items = get(guest, "/workflows/inbox")["items"]
        receipts = [x for x in items if x["kind"] == "test_receipt" and x.get("reservationId") == reservation]
        if receipts:
            break
        time.sleep(4)
    assert len(receipts) == 1 and receipts[0]["amountPaise"] == 720000
    event_id = receipts[0]["eventId"]
    page.goto(BASE + "/dashboard/user")
    expect(page.get_by_role("heading", name="Automated test receipt", exact=True)).to_have_count(1)
    link = page.get_by_role("link", name="View current test checkout / receipt", exact=True)
    expect(link).to_have_attribute("href", checkout)
    link.click()
    expect(page.get_by_role("heading", name="Test receipt", exact=True)).to_be_visible()
    deadline = time.monotonic() + 90
    while time.monotonic() < deadline:
        current = get(guest, "/business/preferences")["preferences"]
        if current["marketingDraft"]:
            break
        time.sleep(3)
    assert current["marketingDraft"]["source"] == "rule_based", "Real n8n must create the consented draft first"
    refined = guest.request.post(API + "/business/ai/campaign", data={"revision":1}, headers={"Origin":BASE}, timeout=110000)
    assert refined.ok, "Local marketing template selection failed"
    draft = refined.json()["preferences"]["marketingDraft"]
    assert draft["source"] == "model_selected" and draft["status"] == "draft"
    assert draft["inventorySignal"]["matchCount"] == 1
    revoked = guest.request.patch(API + "/business/preferences", data={"revision":1,"city":"Nashik","followUp":False,"marketing":False}, headers={"Origin":BASE}, timeout=10000)
    assert revoked.ok and revoked.json()["preferences"]["marketingDraft"] is None
    assert guest.request.post(API + "/business/ai/campaign", data={"revision":1}, headers={"Origin":BASE}, timeout=10000).status == 409
    print("PASS actual n8n draft, Qwen template selection and consent revocation")
    print("PASS actual n8n scheduled receipt matches the browser booking")
    owner, op = login("owner", "admin")
    expect(op.get_by_role("heading", name="New test booking recorded", exact=True)).to_be_visible()
    owner_items = get(owner, "/workflows/inbox")["items"]
    assert len([x for x in owner_items if x["eventId"] == event_id and x["kind"] == "owner_booking_notice" and x.get("reservationId") == reservation]) == 1
    assert not any(x["kind"] == "test_receipt" for x in owner_items)
    owner_control = get(owner, "/business/control")["control"]
    assert owner_control["scope"] == "owner" and "crm" not in owner_control and "escalations" not in owner_control
    assert owner.request.get(API + "/business/concierge/history").status == 403
    admin, ap = login("admin", "superadmin")
    expect(ap.get_by_role("heading", name="AI Business Control Centre", exact=True)).to_be_visible()
    control = get(admin, "/business/control")["control"]
    assert control["scope"] == "platform" and "workflow" in control and "crm" in control
    assert control["metrics"]["forecast"] is None
    assert guest.request.get(API + "/business/control").status == 403
    expect(ap.get_by_role("heading", name="Automation control centre.", exact=True)).to_be_visible()
    # Delivery record is persisted before the tick finishes; wait for matching ack.
    deadline = time.monotonic() + 60
    while time.monotonic() < deadline:
        monitor = get(admin, "/dashboard/automation")["monitor"]
        if monitor["counts"]["delivered"] >= 1 and monitor["scheduler"]["state"] == "completed":
            break
        time.sleep(2)
    assert monitor["counts"]["delivered"] >= 1 and monitor["scheduler"]["state"] == "completed"
    assert guest.request.get(API + "/dashboard/automation").status == 403
    assert len([x for x in get(guest, "/workflows/inbox")["items"] if x["eventId"] == event_id and x["kind"] == "test_receipt"]) == 1
    assert guest.request.post(API + "/business/ai/analysis", data={"task":"review","id":"mixed"}, headers={"Origin":BASE}, timeout=10000).status == 403
    classification = admin.request.post(API + "/business/ai/analysis", data={"task":"review","id":"mixed"}, headers={"Origin":BASE}, timeout=110000)
    assert classification.ok, "Business AI classification failed"
    analysis = classification.json()["analysis"]
    assert analysis["choice"] == "mixed" and analysis["requiresHumanReview"] and analysis["delivery"] == "disabled"
    expect(ap.get_by_role("heading", name="Runtime reliability", exact=True)).to_be_visible()
    runtime = get(admin, "/dashboard/runtime")["runtime"]
    assert runtime["databaseReady"] and runtime["model"]["completed"] >= 3
    assert runtime["configured"]["localModel"] is True
    assert guest.request.get(API + "/dashboard/runtime").status == 403
    print("PASS real Qwen fictional review classification and operator isolation")
    print("PASS owner notification, admin scheduler acknowledgment and role isolation")
    assert not errors, "Uncaught browser error types: " + ", ".join(errors)
    browser.close()
print("INTEGRATED REHEARSAL PASS — actual local-model inference, browser checkout and scheduled automation; synthetic data only. Physical speech and video not verified.")
