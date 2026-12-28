"""Serve the GitHub Pages preview on this computer only."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

class Preview(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs':'text/javascript', '.wasm':'application/wasm'}
    def send_head(self):
        parts = unquote(urlsplit(self.path).path).replace('\\','/').strip('/').split('/')
        if any(p.startswith('.') for p in parts) or parts[0] not in {
            '', 'index.html', 'demo','vendor','app.css','app.js','viewer.js','demo.js','experiment.js','studio.js','studio.css','mark.svg'
        }:
            self.send_error(404)
            return
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)

if __name__ == '__main__':
    os.chdir(Path(__file__).parent)
    with ThreadingHTTPServer(('127.0.0.1', 23615), Preview) as server:
        print('http://127.0.0.1:23615/', flush=True)
        server.serve_forever()
