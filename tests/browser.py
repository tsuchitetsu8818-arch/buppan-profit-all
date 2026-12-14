"""Run from project root with python3 tests/browser.py [preview directory]."""
import sys, threading, unittest, shutil
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

folder=Path(sys.argv.pop()) if len(sys.argv)>1 else None
class Browser(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
        threading.Thread(target=cls.server.serve_forever,daemon=True).start()
        cls.pw=sync_playwright().start()
        cls.browser=cls.pw.chromium.launch(executable_path=shutil.which('chromium'))
    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.server.shutdown()
        cls.server.server_close()
    def setUp(self):
        self.p=p=self.browser.new_page()
        self.errors=[]
        p.on('pageerror',lambda e:self.errors.append(str(e)))
        p.goto(f'http://127.0.0.1:{self.server.server_port}/')
        p.wait_for_selector('#out',state='attached',timeout=3000)
    def tearDown(self):
        self.p.close()
        self.assertFalse(self.errors)
    def sample(self):
        p=self.p
        for key,value in dict(out=750,incoming=500,unit=100,sale=30000,bid=15000,custom=27,goal=8000).items():
            p.fill('#'+key,str(value))
        p.locator('#settings summary').click()
        p.evaluate('window.scrollTo(0,0)')
    def test_example(self):
        self.sample()
        p=self.p
        self.assertEqual(p.inner_text('#profit'),'+¥7,897')
        self.assertEqual(p.inner_text('#margin'),'26.3%')
        self.assertEqual(p.locator('article strong,.row strong').all_text_contents(),
                         ['¥16,700','¥15,300','¥13,900','¥22,100','¥14,800','¥14,900'])
        p.fill('#bid','30000')
        self.assertEqual(p.locator('.hero').get_attribute('data-sign'),'minus')
        p.fill('#bid','-1')
        self.assertEqual(p.inner_text('#profit'),'—')
    def test_missing(self):
        p=self.p
        p.fill('#sale','30000')
        self.assertEqual(p.inner_text('article:nth-child(2) strong'),'—')
        p.fill('#out','750')
        self.assertIn('18,750',p.inner_text('article:nth-child(2)'))
        self.assertEqual(p.inner_text('article:nth-child(2) strong'),'—')
    def test_markets(self):
        p=self.p
        self.sample()
        for key in ['yahoo','jba','div','reva','eco']:
            p.click('[data-market='+key+']')
            if p.is_visible('#incoming'): p.fill('#incoming','0')
            p.fill('#bid','15000')
            self.assertNotEqual(p.inner_text('#profit'),'—')
            self.assertEqual(p.locator('.budget').count(),6)
            self.assertIn('17,045',p.inner_text('article:nth-child(2)'))
    def test_restore(self):
        p=self.p
        self.sample()
        p.click('[data-market=jba]')
        p.select_option('#variant','campaign')
        p.fill('#incoming','0')
        p.click('#compact')
        p.reload()
        self.assertEqual(p.input_value('#variant'),'campaign')
        self.assertEqual(p.input_value('#out'),'750')
        self.assertEqual(p.inner_text('#compact'),'通常表示')
        p.click('#temporary')
        p.select_option('#tax','free')
        p.click('#next')
        self.assertEqual(p.input_value('#tax'),'excluded')
    def test_migration(self):
        p=self.p
        p.evaluate("""localStorage.setItem('nagomi-auction-v1',JSON.stringify({out:750,eco:{incoming:753}}))""")
        p.reload()
        p.fill('#sale','30000')
        p.fill('#bid','15000')
        self.assertEqual(p.inner_text('#profit'),'+¥7,897')
    def test_layout(self):
        p=self.p
        self.sample()
        for name,width in [('desktop',1152),('mobile',390),('compact',360),('narrow',320)]:
            p.set_viewport_size(dict(width=width,height=900))
            if name=='compact': p.click('#compact')
            p.evaluate('window.scrollTo(0,0)')
            self.assertTrue(p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            if folder and name!='narrow':
                folder.mkdir(parents=True,exist_ok=True)
                p.screenshot(path=str(folder/(name+'.png')),full_page=True)
    def test_large_and_compact(self):
        p=self.p
        self.sample()
        p.click('#compact')
        p.set_viewport_size(dict(width=320,height=740))
        p.fill('#sale','100000000')
        p.fill('#bid','99999999')
        p.fill('#goal','1')
        for market in ['eco','jba','reva','div','yahoo']:
            p.click('[data-market='+market+']')
            if p.is_visible('#incoming'): p.fill('#incoming','0')
            self.assertTrue(p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            self.assertTrue(p.evaluate("""[...document.querySelectorAll('.row strong')].every(e=>
                e.getBoundingClientRect().left>=e.closest('.row').firstElementChild.getBoundingClientRect().right)"""))
            self.assertEqual(p.locator('.budget').count(),6)
    def test_plan_gap(self):
        p=self.p
        p.click('[data-market=jba]')
        p.select_option('#variant','campaign')
        for k,v in dict(out=0,selling=0,incoming=0,sale=112200).items():
            p.fill('#'+k,str(v))
        self.assertIn('97,142',p.inner_text('#zero'))
        self.assertIn('100,000',p.inner_text('#zero'))
    def test_conversion(self):
        p=self.p
        p.locator('details').last.locator('summary').click()
        p.fill('#ex','1001')
        p.fill('#inc','1100')
        self.assertEqual(p.inner_text('#incResult'),'税込 ¥1,102')
        self.assertEqual(p.inner_text('#exResult'),'税抜概算 ¥1,000')
    def test_offline(self):
        p=self.p
        self.sample()
        p.wait_for_function('!!navigator.serviceWorker.controller',timeout=5000)
        p.context.set_offline(True)
        p.reload()
        p.fill('#sale','30000')
        p.fill('#bid','15000')
        self.assertEqual(p.inner_text('#profit'),'+¥7,897')
        self.assertTrue(p.evaluate("getComputedStyle(document.body).backgroundColor==='rgb(13, 13, 13)'"))
if __name__=='__main__': unittest.main()
