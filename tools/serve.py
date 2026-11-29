"""개발용 정적 서버 — 브라우저가 옛 파일을 붙잡지 않도록 no-cache 헤더를 붙인다.
실행: python tools/serve.py  (http://127.0.0.1:8765)
"""
import functools
import http.server
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".webmanifest": "application/manifest+json",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    with http.server.ThreadingHTTPServer(("127.0.0.1", 8765), handler) as httpd:
        print("serving", ROOT, "at http://127.0.0.1:8765")
        httpd.serve_forever()
