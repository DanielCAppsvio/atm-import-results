import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC_DIR = fileURLToPath(new URL('../../docs', import.meta.url));
const PORT = 8765;
const CONTENT_TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const PAGE_PATHS = ['/', '/callback'];

createServer(async (request, response) => {
    const { pathname } = new URL(request.url, `http://localhost:${PORT}`);
    const file = PAGE_PATHS.includes(pathname) ? 'index.html' : pathname.replace(/^\/+/, '');
    try {
        const content = await readFile(join(PUBLIC_DIR, file.replaceAll('..', '')));
        response.writeHead(200, { 'Content-Type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream' });
        response.end(content);
    } catch {
        response.writeHead(404).end('Not found');
    }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}/callback`));
