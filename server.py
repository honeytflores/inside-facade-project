"""
EMOTE.EXE — Local Dev Server
Run: python3 server.py
Then open: http://localhost:8080
"""

import http.server
import socketserver
import os
import sys

PORT = 8080

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # Allow cross-origin requests (needed for face-api.js model loading)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()

    def log_message(self, format, *args):
        # Minimal logging
        status = args[1] if len(args) > 1 else '???'
        path   = args[0].split(' ')[1] if ' ' in args[0] else args[0]
        color  = '\033[92m' if status.startswith('2') else '\033[91m'
        reset  = '\033[0m'
        print(f"  {color}{status}{reset}  {path}")

if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    
    print('\033[92m')
    print('  ██████████████████████████████████████')
    print('  █                                    █')
    print('  █   EMOTE.EXE — LOCAL SERVER         █')
    print('  █                                    █')
    print(f'  █   http://localhost:{PORT}           █')
    print('  █   CTRL+C to stop                  █')
    print('  █                                    █')
    print('  ██████████████████████████████████████')
    print('\033[0m')

    with socketserver.TCPServer(('', PORT), Handler) as httpd:
        httpd.allow_reuse_address = True
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print('\n\033[91m  SERVER STOPPED.\033[0m\n')
            sys.exit(0)
