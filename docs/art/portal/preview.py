"""Preview the built portfolio and the new entry on one local origin."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import os
import sys


class Preview(SimpleHTTPRequestHandler):
    def translate_path(self, url):
        path = urlsplit(url).path
        if path == '/':
            return super().translate_path('/tdwhere/portal.html')
        if path.startswith('/tdwhere/') and not Path(path).suffix:
            return super().translate_path('/tdwhere/index.html')
        return super().translate_path(url)

    def list_directory(self, path):
        self.send_error(404)
        return None


if __name__ == '__main__':
    os.chdir(Path(__file__).resolve().parent)
    with ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 4173), Preview) as server:
        print(f'http://127.0.0.1:{server.server_port}/', flush=True)
        server.serve_forever()
