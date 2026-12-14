"""Verify a Pages subpath upgrade from the original Git release to the ZIP."""
import functools
import shutil
import subprocess
import tempfile
import threading
import zipfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

with tempfile.TemporaryDirectory() as root, sync_playwright() as pw:
    site = Path(root) / 'buppan-profit-all'
    site.mkdir()
    for name in ['sw.js','index.html','manifest.webmanifest','icon-192.png','icon-512.png']:
        (site/name).write_bytes(subprocess.check_output(['git','show','634ee8b:'+name]))
    server = ThreadingHTTPServer(('127.0.0.1',0), functools.partial(Handler,directory=root))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/{site.name}/')
    # The old app only auto-registers on HTTPS.
    page.evaluate("""async()=>{await navigator.serviceWorker.register('./sw.js')
      localStorage.setItem('nagomi-auction-v1',JSON.stringify({out:750,eco:{incoming:753}}))
    }""")
    page.wait_for_function('!!navigator.serviceWorker.controller')
    assert page.evaluate("caches.has('nagomi-auction-v1')")
    with zipfile.ZipFile('nagomi-auction-pwa.zip') as package:
        for name in package.namelist():
            if not name.endswith('/'):
                assert package.read(name)==Path(name).read_bytes(), name
        package.extractall(site)
    page.evaluate('async()=>{await (await navigator.serviceWorker.ready).update()}')
    page.wait_for_function("async()=>!(await caches.has('nagomi-auction-v1'))")
    page.reload()
    page.wait_for_selector('#targets article')
    page.context.set_offline(True)
    page.reload()
    page.fill('#sale','30000')
    page.fill('#bid','15000')
    assert page.inner_text('#profit')=='+¥7,897'
    assert page.evaluate("localStorage.getItem('nagomi-auction-v1')") is not None
    browser.close()
    server.shutdown()
    print('PASS: v1 to v2 on Pages path, offline reload, retained settings')
