"""Serve the GitHub Pages preview on this computer only."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
import os
import json
import hashlib
from functools import lru_cache

# Resolve only the 26 recorded references, without packaging private library files.
@lru_cache(maxsize=1)
def library():
    directory = Path(os.environ.get('LOCALAPPDATA','')) / 'EnzymeScreenReaction021' / 'runs'
    papers = {}
    for task in Path('demo').glob('*/task.json'):
        for row in json.loads(task.read_text(encoding='utf8'))['papers']:
            digest = row['pdf']
            if digest in papers:
                continue
            for file in directory.glob('*/papers/'+row['id']+'-'+digest[:8]+'*.pdf'):
                if hashlib.sha256(file.read_bytes()).hexdigest()==digest:
                    papers[digest] = file
                    break
    return papers

class Preview(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs':'text/javascript', '.wasm':'application/wasm'}
    def send_head(self):
        parts = unquote(urlsplit(self.path).path).replace('\\','/').strip('/').split('/')
        if len(parts)==2 and parts[0]=='papers' and parts[1].endswith('.pdf'):
            pdf=library().get(parts[1][:-4])
            if not pdf:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type','application/pdf')
            self.send_header('Content-Length',str(pdf.stat().st_size))
            self.send_header('Cache-Control','private, no-store')
            self.end_headers()
            return pdf.open('rb')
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
