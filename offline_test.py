from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

# Exercise the exact file in the downloadable ZIP, with all networking disabled.
with ZipFile("Pricing-Strategy-Studio.zip") as z:
    assert z.testzip() is None
    page_file = Path(z.extract("Pricing-Strategy-Studio.html", "extracted")).resolve()
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    for width in [360, 1280]:
        page = browser.new_page(offline=True, viewport={"width":width,"height":900})
        page.on("pageerror", lambda e: print("Page error:", e))
        page.on("console", lambda msg: print(msg.text[:400]) if msg.type=="error" else None)
        page.goto(page_file.as_uri())
        expect(page.locator("#studio-loading")).to_be_hidden(timeout=15000)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        expect(page.locator(".hero")).to_have_text("4%")
        expect(page.locator("#needed")).to_have_text("40")
        expect(page.locator(".price-strip button")).to_have_count(5)
        page.locator(".price-strip button").first.press("Enter")
        expect(page.locator(".hero")).to_have_text("5%")
        expect(page.locator(".outcome-now")).to_have_text(page.locator(".delta").inner_text())
        page.locator("[name=proposed]").fill("25")
        expect(page.locator(".hero")).to_have_text("4%")
        expect(page.locator(".readout")).to_contain_text("0.5 points above break-even")
        expect(page.locator(".demand")).to_be_visible()
        page.locator("[name=expected]").fill("")
        expect(page.locator(".demand")).to_have_count(0)
        expect(page.locator("#trials")).to_be_hidden()
        expect(page.locator(".guideGap")).to_be_hidden()
        expect(page.locator(".selected")).to_be_visible()
        page.locator("[name=expected]").fill("4.5")
        expect(page.locator(".demand")).to_be_visible()
        surface = page.locator(".surface")
        surface.hover()
        expect(page.locator(".cursor")).to_be_visible()
        expect(page.locator("[name=proposed]")).to_have_value("25")
        price = surface.bounding_box()["width"] * .75
        surface.click(position={"x":price, "y":30})
        assert abs(float(page.locator("[name=proposed]").input_value())-32.50)<.15
        expect(page.locator(".hero")).not_to_have_text("4%")
        page.locator("[name=proposed]").fill("25")
        expect(page.locator(".hero")).to_have_text("4%")
        page.locator("#save").click()
        expect(page.locator(".record")).to_have_count(1)
        page.locator("[name=proposed]").fill("40")
        expect(page.locator(".hero")).to_have_text("2.5%")
        page.locator("#save").click()
        expect(page.locator(".record")).to_have_count(2)
        page.reload()
        expect(page.locator(".hero")).to_have_text("2.5%")
        page.locator(".record .load").last.click()
        expect(page.locator(".hero")).to_have_text("4%")
        with page.expect_download() as download:
            page.locator("#csv").click()
        assert "25" in download.value.path().read_text()
        page.locator("[name=visitors]").fill("1,250")
        expect(page.locator("#needed")).to_have_text("50")
        page.locator("[name=proposed]").fill("0")
        expect(page.locator("#answer")).to_contain_text("Enter a proposed price")
        expect(page.locator("#save")).to_be_disabled()
        page.close()
    browser.close()
