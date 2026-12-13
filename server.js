import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const port = Number(process.env.PORT || 4000);
const host = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 64 * 1024) throw new Error('Requête trop volumineuse.');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function git(repoPath, args) {
  const { stdout } = await execFileAsync('git', ['-C', repoPath, ...args], {
    encoding: 'utf8',
    maxBuffer: 12 * 1024 * 1024,
    windowsHide: true,
    timeout: 20000
  });
  return stdout;
}

async function analyzeLocalRepository(inputPath, requestedLimit) {
  const repoInput = String(inputPath || '').trim();
  if (!repoInput) throw new Error('Indique le chemin du dossier de ton dépôt Git.');

  const repoPath = path.resolve(repoInput);
  const info = await stat(repoPath).catch(() => null);
  if (!info?.isDirectory()) throw new Error('Ce dossier est introuvable sur cet ordinateur.');

  let topLevel;
  try {
    topLevel = (await git(repoPath, ['rev-parse', '--show-toplevel'])).trim();
  } catch {
    throw new Error('Ce dossier ne semble pas appartenir à un dépôt Git.');
  }

  const limit = Math.max(1, Math.min(500, Number(requestedLimit) || 120));
  const separator = '\x1f';
  const recordSeparator = '\x1e';
  const format = ['%H', '%h', '%an', '%ae', '%aI', '%s', '%b'].join(separator) + recordSeparator;
  const [logOutput, statsOutput, branchOutput] = await Promise.all([
    git(topLevel, ['log', `-${limit}`, `--pretty=format:${format}`]),
    git(topLevel, ['log', `-${limit}`, '--numstat', '--pretty=format:commit:%H']),
    git(topLevel, ['branch', '--show-current']).catch(() => '')
  ]);

  const stats = new Map();
  let currentHash = '';
  for (const line of statsOutput.split(/\r?\n/)) {
    if (line.startsWith('commit:')) {
      currentHash = line.slice('commit:'.length).trim();
      stats.set(currentHash, { files: 0, insertions: 0, deletions: 0 });
      continue;
    }
    const match = line.match(/^(\d+|-)\t(\d+|-)\t/);
    if (match && currentHash && stats.has(currentHash)) {
      const item = stats.get(currentHash);
      item.files += 1;
      item.insertions += match[1] === '-' ? 0 : Number(match[1]);
      item.deletions += match[2] === '-' ? 0 : Number(match[2]);
    }
  }

  const commits = logOutput
    .split(recordSeparator)
    .map((record) => record.replace(/^\r?\n/, ''))
    .filter((record) => record.trim())
    .map((record) => {
      const [hash, shortHash, author, email, date, message, ...bodyParts] = record.split(separator);
      return {
        hash,
        shortHash,
        author,
        email,
        date,
        message,
        body: bodyParts.join(separator).trim(),
        ...(stats.get(hash) || { files: 0, insertions: 0, deletions: 0 })
      };
    });

  return {
    source: path.basename(topLevel),
    path: topLevel,
    branch: branchOutput.trim(),
    commits
  };
}

async function serveStatic(requestPath, response) {
  const relative = requestPath === '/' ? 'index.html' : decodeURIComponent(requestPath.slice(1));
  const filePath = path.resolve(publicDir, relative);
  if (!filePath.startsWith(`${publicDir}${path.sep}`) && filePath !== path.join(publicDir, 'index.html')) {
    response.writeHead(403);
    response.end('Accès refusé');
    return;
  }
  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    });
    response.end(content);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Page introuvable');
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', `http://${host}:${port}`);
  try {
    if (request.method === 'GET' && url.pathname === '/api/health') {
      sendJson(response, 200, { ok: true, app: 'GitCommit Moodboard', version: '1.0.1' });
      return;
    }
    if (request.method === 'POST' && url.pathname === '/api/repo') {
      const body = await readJsonBody(request);
      const result = await analyzeLocalRepository(body.path, body.limit);
      sendJson(response, 200, result);
      return;
    }
    if (request.method !== 'GET') {
      sendJson(response, 405, { error: 'Méthode non autorisée.' });
      return;
    }
    await serveStatic(url.pathname, response);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erreur inattendue.';
    sendJson(response, 400, { error: message });
  }
});

server.listen(port, host, () => {
  console.log(`GitCommit Moodboard : http://${host}:${port}`);
  console.log('Serveur local uniquement. Ctrl+C pour arrêter.');
});
