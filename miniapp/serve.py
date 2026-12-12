"""Tiny production-ish server for the Mini App: gzip static files + same-origin proxy to the API.
Usage: python serve.py [port]   (dist/ must be built, API on 127.0.0.1:8000)"""
import gzip, http.client, mimetypes, os, sys
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dist")
API = ("127.0.0.1", 8000)
CACHE = {}


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a): pass

    def _proxy(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n) if n else None
        hdr = {k: v for k, v in self.headers.items() if k.lower() not in ("connection", "accept-encoding")}
        c = http.client.HTTPConnection(*API, timeout=30)
        c.request(self.command, self.path, body, hdr)
        r = c.getresponse(); data = r.read()
        self.send_response(r.status)
        for k, v in r.getheaders():
            if k.lower() in ("content-type", "cache-control"): self.send_header(k, v)
        self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)

    def _static(self):
        p = self.path.split("?")[0]
        f = os.path.normpath(os.path.join(ROOT, p.lstrip("/")))
        if not f.startswith(ROOT) or not os.path.isfile(f): f = os.path.join(ROOT, "index.html")
        if f not in CACHE:
            raw = open(f, "rb").read()
            CACHE[f] = (raw, gzip.compress(raw, 9), mimetypes.guess_type(f)[0] or "application/octet-stream")
        raw, gz, ctype = CACHE[f]
        use = "gzip" in self.headers.get("Accept-Encoding", "")
        data = gz if use else raw
        self.send_response(200); self.send_header("Content-Type", ctype)
        if use: self.send_header("Content-Encoding", "gzip")
        self.send_header("Cache-Control", "public, max-age=31536000, immutable" if "/assets/" in p else "no-cache")
        self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)

    def do_GET(self):
        self._proxy() if self.path.startswith(("/api/", "/media/")) else self._static()
    do_POST = do_PATCH = do_PUT = do_DELETE = do_OPTIONS = lambda self: self._proxy()


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", int(sys.argv[1]) if len(sys.argv) > 1 else 5173), H).serve_forever()
