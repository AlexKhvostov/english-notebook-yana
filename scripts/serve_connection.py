"""Loopback-only code copier. Never logs or writes the credential to public files."""
import argparse
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('config', type=Path)
    parser.add_argument('--port', type=int, default=18747)
    args = parser.parse_args()
    config = json.loads(args.config.read_text(encoding='utf-8'))
    if config.get('projectId') != 'english-notebook-yana':
        raise SystemExit('Нужна конфигурация Яны')
    code = json.dumps(config['deviceCode']).replace('<', '\\u003c')
    body = ('''<!doctype html><html lang="ru"><meta charset="utf-8"><title>Личный код Яны</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:17px/1.5 system-ui;max-width:520px;margin:40px auto;padding:20px}button{font:inherit;padding:12px}</style>
<h1>Подключение Яны</h1><p>Код позволяет изменять её учебный прогресс. Не передавай его посторонним.</p>
<button id="copy">Скопировать личный код Яны</button><p id="status" role="status"></p>
<script>document.getElementById('copy').onclick=async()=>{await navigator.clipboard.writeText(''' + code + ''');document.getElementById('status').textContent='Код скопирован';};</script></html>''').encode('utf-8')

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path != '/connect-yana':
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Referrer-Policy', 'no-referrer')
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *_):
            pass

    print(f'Private setup: http://127.0.0.1:{args.port}/connect-yana', flush=True)
    HTTPServer(('127.0.0.1', args.port), Handler).serve_forever()
