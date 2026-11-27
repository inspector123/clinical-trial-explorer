/**
 * Serves the static export in out/ the way GitHub Pages serves a project
 * site, so the preview and the end-to-end tests catch base-path mistakes:
 *
 * - Every path lives under the base path (default /clinical-trial-explorer).
 * - A directory gets its index.html, and a directory path without a trailing
 *   slash is redirected to the slash form, query string kept.
 * - Anything else that is missing gets out/404.html with status 404.
 *
 * Usage: pnpm preview. Set BASE_PATH= (empty) to serve a build made without a
 * base path, and PORT to use another port than 4173.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type ServerResponse } from 'node:http';
import path from 'node:path';

const OUT_DIR = path.resolve('out');
const PORT = Number(process.env.PORT ?? 4173);
const BASE_PATH = process.env.BASE_PATH ?? '/clinical-trial-explorer';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

function send(response: ServerResponse, status: number, file: string, headOnly: boolean): void {
  response.writeHead(status, {
    'Content-Type': CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream',
    'Content-Length': statSync(file).size,
    'Cache-Control': 'no-cache',
  });
  if (headOnly) response.end();
  else createReadStream(file).pipe(response);
}

function redirect(response: ServerResponse, location: string): void {
  response.writeHead(301, { Location: location });
  response.end();
}

function notFound(response: ServerResponse, headOnly: boolean): void {
  send(response, 404, path.join(OUT_DIR, '404.html'), headOnly);
}

if (!existsSync(path.join(OUT_DIR, 'index.html'))) {
  console.error('out/index.html is missing. Build the site first: pnpm build:subpath');
  process.exit(1);
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const headOnly = request.method === 'HEAD';
  if (request.method !== 'GET' && !headOnly) {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end();
    return;
  }

  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    notFound(response, headOnly);
    return;
  }

  // The site root of a project site holds nothing; send visitors to the base path.
  if (BASE_PATH && (pathname === '/' || pathname === BASE_PATH)) {
    redirect(response, `${BASE_PATH}/${url.search}`);
    return;
  }
  if (!pathname.startsWith(`${BASE_PATH}/`)) {
    notFound(response, headOnly);
    return;
  }

  const relative = pathname.slice(BASE_PATH.length);
  const target = path.join(OUT_DIR, relative);
  // path.join resolves "..", so this keeps every request inside out/.
  if (target !== OUT_DIR && !target.startsWith(`${OUT_DIR}${path.sep}`)) {
    notFound(response, headOnly);
    return;
  }

  if (existsSync(target) && statSync(target).isDirectory()) {
    if (!relative.endsWith('/')) {
      redirect(response, `${pathname}/${url.search}`);
      return;
    }
    const index = path.join(target, 'index.html');
    if (existsSync(index)) send(response, 200, index, headOnly);
    else notFound(response, headOnly);
    return;
  }

  if (existsSync(target)) send(response, 200, target, headOnly);
  else notFound(response, headOnly);
});

server.listen(PORT, () => {
  console.log(`Serving out/ at http://localhost:${PORT}${BASE_PATH}/`);
});
