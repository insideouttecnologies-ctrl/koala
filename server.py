import json
import mimetypes
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT = Path(__file__).resolve().parent


def load_dotenv():
    env_file = ROOT / '.env'
    if not env_file.exists():
        return
    for raw_line in env_file.read_text(encoding='utf-8').splitlines():
        line = raw_line.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        key, value = line.split('=', 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"\''))


load_dotenv()


class KoalaHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == '/api/photos':
            self.handle_photos(parsed)
            return
        if parsed.path == '/api/download':
            self.handle_download(parsed)
            return
        super().do_GET()

    def do_HEAD(self):
        parsed = urlparse(self.path)
        if parsed.path == '/api/download':
            query = parse_qs(parsed.query)
            image_url = (query.get('url') or [''])[0]
            host = urlparse(image_url).hostname or ''

            if host == 'images.unsplash.com' or host.endswith('.images.unsplash.com'):
                self.send_response(200)
                self.send_header('Content-Type', 'image/jpeg')
                self.send_header('Content-Disposition', 'attachment; filename="koala-image.jpg"')
                self.end_headers()
                return

            self.send_json(400, {'error': 'URL de imagem inválida.'})
            return

        super().do_HEAD()

    def handle_photos(self, parsed):
        access_key = os.getenv('UNSPLASH_ACCESS_KEY')
        if not access_key:
            self.send_json(503, {
                'error': 'UNSPLASH_ACCESS_KEY não configurada.',
                'hint': 'Defina UNSPLASH_ACCESS_KEY no ambiente ou no arquivo .env.'
            })
            return

        query = parse_qs(parsed.query)
        params = {
            'query': (query.get('q') or ['popular'])[0],
            'page': (query.get('page') or ['1'])[0],
            'per_page': (query.get('per_page') or ['30'])[0],
            'orientation': 'landscape'
        }
        api_url = 'https://api.unsplash.com/search/photos?' + urlencode(params)

        request = Request(
            api_url,
            headers={
                'Accept': 'application/json',
                'Accept-Version': 'v1',
                'Authorization': f'Client-ID {access_key}',
                'User-Agent': 'Koala-Image-Gallery/1.0'
            }
        )

        try:
            with urlopen(request, timeout=30) as response:
                payload = json.loads(response.read().decode('utf-8'))
            self.send_json(200, payload)
        except HTTPError as error:
            try:
                details = json.loads(error.read().decode('utf-8'))
            except Exception:
                details = {'error': 'Erro na API do Unsplash.'}
            self.send_json(error.code, details)
        except URLError as error:
            self.send_json(502, {'error': 'Não foi possível conectar ao Unsplash.', 'details': str(error.reason)})

    def handle_download(self, parsed):
        query = parse_qs(parsed.query)
        image_url = (query.get('url') or [''])[0]
        host = urlparse(image_url).hostname or ''

        if not (host == 'images.unsplash.com' or host.endswith('.images.unsplash.com')):
            self.send_json(400, {'error': 'URL de imagem inválida.'})
            return

        try:
            request = Request(
                image_url,
                headers={'User-Agent': 'Koala-Image-Gallery/1.0'}
            )
            with urlopen(request, timeout=60) as response:
                content_type = response.headers.get_content_type()
                extension = mimetypes.guess_extension(content_type) or '.jpg'
                self.send_response(200)
                self.send_header('Content-Type', content_type)
                self.send_header('Content-Disposition', f'attachment; filename="koala-image{extension}"')
                self.send_header('Cache-Control', 'private, no-store')
                self.end_headers()

                while True:
                    chunk = response.read(1024 * 256)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
        except HTTPError as error:
            self.send_json(error.code, {'error': 'Não foi possível baixar a imagem.'})
        except URLError:
            self.send_json(502, {'error': 'Não foi possível conectar ao Unsplash.'})


if __name__ == '__main__':
    port = int(os.getenv('PORT', '5500'))
    server = ThreadingHTTPServer(('127.0.0.1', port), KoalaHandler)
    print(f'Koala disponível em http://127.0.0.1:{port}')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
