"""Serve the static site and its private companion on the Mac loopback."""
import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copyfileobj

site = Path(sys.argv[1]).resolve()
resources = site.with_name(site.name + '.resources')
files = {'gaffiot.json', 'bailly.json', 'eulexis-local.json'}
prefix = '/__lexicon_local/'
host = '127.0.0.1:8765'


class LocalHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(site), **kwargs)

    def send_head(self):
        if self.headers.get('Host') != host:
            self.send_error(403)
            return None
        if not self.path.startswith(prefix):
            return super().send_head()
        if (self.headers.get('X-Lexicon-Local') != '1'
                or self.headers.get('Sec-Fetch-Site') not in (None, 'same-origin')
                or self.headers.get('Origin') not in (None, 'http://' + host)):
            self.send_error(403)
            return None
        name = self.path[len(prefix):]
        if name == 'manifest.json':
            from io import BytesIO
            data = json.dumps({'version': 1, 'files': sorted(f for f in files if (resources / f).is_file())}).encode()
            stream, length = BytesIO(data), len(data)
        elif name in files and (resources / name).is_file():
            resource = resources / name
            stream, length = resource.open('rb'), resource.stat().st_size
        else:
            self.send_error(404)
            return None
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(length))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        return stream

    def copyfile(self, source, outputfile):
        copyfileobj(source, outputfile, length=128 * 1024)

    def list_directory(self, path):
        self.send_error(404)
        return None


with ThreadingHTTPServer(('127.0.0.1', 8765), LocalHandler) as server:
    server.serve_forever()
