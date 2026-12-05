"""Exercise login and provider projection on a temporary loopback host."""
import http.client
import importlib.util
import json
import os
import sys
import tempfile
import threading
import unittest
from datetime import datetime, timezone
from pathlib import Path

scripts = Path(__file__).resolve().parents[1] / 'scripts'
sys.path.insert(0, str(scripts))
spec = importlib.util.spec_from_file_location('owner_server', scripts / 'owner-server.py')
owner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(owner)


class OwnerFeedTest(unittest.TestCase):
    def test_owner_session_and_public_boundary(self):
        with tempfile.TemporaryDirectory() as work:
            base = Path(work)
            root = base / 'site'
            root.mkdir()
            (root / 'index.html').write_text('public home')
            password = base / 'password'
            password.write_text('test-only-owner')
            os.chmod(password, 0o600)
            feed = base / 'feed.json'
            feed.write_text(json.dumps({'providers': {
                'orca': {'observedAt': datetime.now(timezone.utc).isoformat(), 'agents': {'rodi': 'working', 'secret': 'private'}, 'prompt': 'private'},
                'paseo': {'observedAt': '2020-01-01T00:00:00Z', 'agents': {'anne': 'review'}}
            }}))
            with owner.OwnerServer(('127.0.0.1', 0), root=root, password_file=password, feed_file=feed) as server:
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                def request(method, path, data=None, cookie=''):
                    conn = http.client.HTTPConnection('127.0.0.1', server.server_port, timeout=3)
                    headers = {'Origin': f'http://127.0.0.1:{server.server_port}', 'Content-Type':'application/json', 'Cookie':cookie}
                    conn.request(method, path, body=json.dumps(data) if data else None, headers=headers)
                    res = conn.getresponse()
                    status, body, session = res.status, json.loads(res.read()), res.getheader('Set-Cookie')
                    conn.close()
                    return status, body, session
                try:
                    self.assertEqual(request('GET','/owner/providers')[0],401)
                    status, _, session = request('POST','/owner/session',{'password':'test-only-owner'})
                    self.assertEqual(status,200)
                    self.assertIn('HttpOnly',session)
                    cookie = session.split(';')[0]
                    status, data, _ = request('GET','/owner/providers',cookie=cookie)
                    self.assertEqual(status,200)
                    self.assertEqual([row['state'] for row in data['providers']], ['current','stale','unconfigured'])
                    self.assertEqual(data['providers'][0]['agents'], {'rodi':'working'})
                    self.assertNotIn('private', json.dumps(data))
                    self.assertEqual(request('DELETE','/owner/session',cookie=cookie)[0],200)
                    self.assertEqual(request('GET','/owner/providers',cookie=cookie)[0],401)
                finally:
                    server.shutdown()
                    thread.join(2)
