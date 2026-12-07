#!/usr/bin/env node
// Export your Mendeley library (references) to JSON or BibTeX.
//
// Credentials: ~/.config/mendeley/credentials.env with
//   MENDELEY_CLIENT_ID=...
//   MENDELEY_CLIENT_SECRET=...
// Tokens:      ~/.config/mendeley/token.json (created by `login`, mode 600).
//
// Usage:
//   node scripts/mendeley-export.mjs login          # one-time browser authorization
//   node scripts/mendeley-export.mjs json [out.json] # default: print to stdout
//   node scripts/mendeley-export.mjs bib  [out.bib]  # default: print to stdout

import { readFileSync, writeFileSync, existsSync, mkdirSync, chmodSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const CONFIG_DIR = join(homedir(), '.config', 'mendeley');
const CREDENTIALS = join(CONFIG_DIR, 'credentials.env');
const TOKEN_FILE = join(CONFIG_DIR, 'token.json');
const REDIRECT_URI = 'http://localhost:8080/callback';
const API = 'https://api.mendeley.com';
const TOKEN_URL = `${API}/oauth/token`;
const DOC_TYPE = 'application/vnd.mendeley-document.1+json';

function loadCredentials() {
  if (!existsSync(CREDENTIALS)) {
    throw new Error(`Missing ${CREDENTIALS}`);
  }
  const env = {};
  for (const line of readFileSync(CREDENTIALS, 'utf8').split('\n')) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
  if (!env.MENDELEY_CLIENT_ID || !env.MENDELEY_CLIENT_SECRET) {
    throw new Error('credentials.env must set MENDELEY_CLIENT_ID and MENDELEY_CLIENT_SECRET');
  }
  return env;
}

function saveToken(data) {
  mkdirSync(dirname(TOKEN_FILE), { recursive: true });
  const token = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in ?? 3600) * 1000
  };
  writeFileSync(TOKEN_FILE, JSON.stringify(token, null, 2));
  chmodSync(TOKEN_FILE, 0o600);
  return token;
}

function loadToken() {
  return existsSync(TOKEN_FILE) ? JSON.parse(readFileSync(TOKEN_FILE, 'utf8')) : null;
}

async function requestToken(creds, params) {
  const basic = Buffer.from(`${creds.MENDELEY_CLIENT_ID}:${creds.MENDELEY_CLIENT_SECRET}`).toString(
    'base64'
  );
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(30_000)
  });
  if (!res.ok) throw new Error(`Token request failed: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

async function login(creds) {
  const authUrl =
    `${API}/oauth/authorize?` +
    new URLSearchParams({
      client_id: creds.MENDELEY_CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      response_type: 'code',
      scope: 'all'
    });
  console.error('Open this URL in your browser and approve access:\n' + authUrl + '\n');

  const code = await new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url, 'http://localhost:8080');
      if (url.pathname !== '/callback') {
        res.writeHead(404).end();
        return;
      }
      const code = url.searchParams.get('code');
      res.writeHead(code ? 200 : 400, { 'Content-Type': 'text/plain' });
      res.end(code ? 'Mendeley authorized. You can close this tab.' : 'No code received.');
      server.close();
      code ? resolve(code) : reject(new Error('No authorization code in callback'));
    });
    server.listen(8080, 'localhost', () => console.error('Waiting for the callback on :8080 ...'));
    setTimeout(() => {
      server.close();
      reject(new Error('Timed out waiting for the callback (5 min)'));
    }, 5 * 60_000).unref();
  });

  const token = saveToken(
    await requestToken(creds, {
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI
    })
  );
  console.error(`Saved token to ${TOKEN_FILE}`);
  return token;
}

async function getAccessToken(creds) {
  const token = loadToken();
  if (!token) return (await login(creds)).access_token;
  if (Date.now() < token.expires_at - 60_000) return token.access_token;
  const refreshed = saveToken({
    ...(await requestToken(creds, {
      grant_type: 'refresh_token',
      refresh_token: token.refresh_token
    }))
  });
  return refreshed.access_token;
}

// Follows Link: <...>; rel="next" pagination and returns the raw bodies.
async function fetchAll(accessToken, path, accept) {
  const pages = [];
  let url = `${API}${path}`;
  while (url) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: accept },
      signal: AbortSignal.timeout(60_000)
    });
    if (!res.ok) throw new Error(`GET ${url} failed: HTTP ${res.status} ${await res.text()}`);
    pages.push(accept === DOC_TYPE ? await res.json() : await res.text());
    const link = res.headers.get('link') ?? '';
    const next = link.match(/<([^>]+)>;\s*rel="next"/);
    url = next ? next[1] : null;
  }
  return pages;
}

async function main() {
  const [command, outFile] = process.argv.slice(2);
  const creds = loadCredentials();

  if (command === 'login') {
    await login(creds);
    return;
  }
  if (command !== 'json' && command !== 'bib') {
    console.error('Usage: mendeley-export.mjs login | json [out] | bib [out]');
    process.exit(1);
  }

  const accessToken = await getAccessToken(creds);
  let output;
  if (command === 'json') {
    const pages = await fetchAll(accessToken, '/documents?view=bib&limit=500', DOC_TYPE);
    output = JSON.stringify(pages.flat(), null, 2);
  } else {
    const pages = await fetchAll(accessToken, '/documents?limit=500', 'application/x-bibtex');
    output = pages.join('\n');
  }

  if (outFile) {
    writeFileSync(outFile, output + '\n');
    console.error(`Wrote ${outFile}`);
  } else {
    process.stdout.write(output + '\n');
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
