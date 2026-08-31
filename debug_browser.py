# pyrefly: ignore [missing-import]
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    
    # Catch console messages
    page.on("console", lambda msg: print(f"CONSOLE [{msg.type}]: {msg.text}"))
    page.on("pageerror", lambda err: print(f"PAGE ERROR: {err}"))
    
    print("Navigating to index.html...")
    # Make sure we load from the file URI just like the user
    page.goto("file:///Users/abdulbaque/Documents/Anti-gravity projects/my-daily-life/index.html", wait_until="networkidle")
    
    browser.close()
