"""Local dev server for The Mareva with caching disabled, so edits always show up."""
import http.server
import socketserver
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()


NoCacheHandler.extensions_map[".js"] = "text/javascript"

port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
with socketserver.ThreadingTCPServer(("", port), NoCacheHandler) as httpd:
    print(f"Serving on http://localhost:{port}")
    httpd.serve_forever()
