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
    # Real UI / database fallback at portrait recording dimensions.
    portrait = context(540, 960)
    shot = new_page(portrait)
    login(shot, "guest", "user")
    shot.goto(base + "/ai-assistant?lang=en")
    expect(shot.get_by_role("heading", name="Find your next getaway")).to_be_visible()
    shot.get_by_label("Exact city").fill("Nashik")
    shot.get_by_label("Guests", exact=True).fill("12")
    shot.get_by_label("Hourly budget (₹)").fill("2000")
    shot.get_by_label("Property type").select_option("farmhouse")
    shot.get_by_role("checkbox", name="Pool", exact=True).check()
    shot.get_by_role("button", name="Find matching properties").click()
    expect(shot.get_by_role("heading", name="Demo Sage Retreat")).to_be_visible()
    expect(shot.get_by_text("Synthetic sandbox listing", exact=True)).to_be_visible()
    shot.get_by_label("Hourly budget (₹)").fill("1000")
    shot.get_by_role("button", name="Find matching properties").click()
    expect(shot.get_by_text("No matches on this page.", exact=False)).to_be_visible()
    expect(shot.get_by_role("heading", name="Demo Sage Retreat")).not_to_be_visible()
    # Real component lifecycle with an explicitly simulated browser speech adapter.
    # No real mic, local language pack or speech accuracy claim.
    shot.add_init_script("""(() => {
        window.__testVoice = { sample: '', starts: 0, local: true };
        class TestRecognition {
            constructor() { this.processLocally = false; }
            start() {
                window.__testVoice.starts++;
                window.__testVoice.local = this.processLocally;
                this.onstart?.();
                const result = Object.assign([{transcript: window.__testVoice.sample}], {isFinal:true});
                this.onresult?.({results:[result]});
            }
            stop() { this.onend?.(); }
            abort() {}
        }
        Object.defineProperty(window, 'SpeechRecognition', {value:TestRecognition, configurable:true});
    })()""")
    shot.goto(base + "/ai-assistant?lang=en")
    shot.get_by_text("Voice diagnostics · local session", exact=True).click()
    shot.get_by_role("checkbox", name="Practice-only transcript check (no chat submission)").check()
    shot.get_by_role("checkbox", name="Send final transcript automatically").check()
    chat_posts = []
    shot.on("request", lambda req: chat_posts.append(req.url) if req.method == "POST" and "/concierge/chat" in req.url else None)
    phrases = {
        "en": "Find a farmhouse in Nashik for twelve guests with a pool.",
        "hi": "नाशिक में बारह लोगों के लिए पूल वाला फार्महाउस चाहिए।",
        "mr": "नाशिकमध्ये बारा पाहुण्यांसाठी पूल असलेले फार्महाऊस पाहिजे.",
        "hinglish": "Nashik mein baarah logon ke liye pool wala farmhouse chahiye.",
    }
    voice = shot.get_by_role("region", name="Voice concierge", exact=True)
    for language, phrase in phrases.items():
        shot.get_by_label("Speech input language").select_option(language)
        expect(shot.get_by_text(phrase, exact=True)).to_be_visible()
        shot.evaluate("(phrase) => window.__testVoice.sample = phrase", phrase)
        voice.get_by_role("button", name="Start microphone", exact=True).first.click()
        expect(voice.locator(".ff-fern")).to_have_attribute("data-state", "listening")
        voice.get_by_role("button", name="Finish recording", exact=True).first.click()
        expect(shot.get_by_text("Word error rate: 0%", exact=False)).to_be_visible()
        expect(shot.locator(".ff-fern")).to_have_attribute("data-state", "idle")
    assert shot.evaluate("window.__testVoice.starts") == 4
    assert shot.evaluate("window.__testVoice.local") is True
    assert not chat_posts, "Practice-only mode must not send a chat request"
    print("Portrait structured search and four simulated speech lifecycle checks passed")
    shot.goto(base + "/")
    launch = shot.get_by_role("button", name="Launch 3D model")
    launch.click()
    model = shot.get_by_role("img", name="Rotatable conceptual three-dimensional retreat with house, pool and trees")
    expect(model).to_be_visible()
    polygons = model.locator("polygon")
    original = polygons.evaluate_all("(nodes) => nodes.map(n => n.getAttribute('points'))")
    assert len(original) > 10
    rotation = shot.get_by_role("slider", name="Rotation", exact=False)
    rotation.focus()
    rotation.press("End")
    expect(rotation).to_have_value("180")
    assert polygons.evaluate_all("(nodes) => nodes.map(n => n.getAttribute('points'))") != original
    shot.get_by_role("button", name="Reset view").click()
    expect(rotation).to_have_value("35")
    assert polygons.evaluate_all("(nodes) => nodes.map(n => n.getAttribute('points'))") == original
    shot.get_by_role("button", name="Close model").click()
    expect(model).not_to_be_visible()
    print("Portrait interactive 3D geometry and reset passed")
    portrait.close()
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
