/**
 * Link provvisorio per provare l'app dal telefono.
 * Aspetta che l'app sia avviata su http://localhost:3000, poi prova in ordine:
 *  1. tunnel HTTPS di Cloudflare (nessun account);
 *  2. se la rete blocca Cloudflare, tunnel Pinggy via SSH sulla porta 443 (nessun account, dura 60 minuti).
 * Stampa link e QR code. Il link funziona finché questo terminale resta aperto.
 */
import os from 'node:os';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import qrcode from 'qrcode-terminal';
import { Tunnel, bin, install } from 'cloudflared';

const PORT = Number(process.env.PORT) || 3000;
const local = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const children = [];

async function waitForApp() {
  for (let i = 0; i < 180; i++) {
    try {
      const r = await fetch(`${local}/login`);
      if (r.ok) return true;
    } catch {
      /* non ancora pronta */
    }
    await sleep(2000);
  }
  return false;
}

function lanUrls() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal)
    .map((n) => `http://${n.address}:${PORT}`);
}

function show(url, note) {
  const lines = ['LINK PER IL TELEFONO (provvisorio, valido finché questo terminale è aperto):', '', url, '', note, 'Inquadra il QR code qui sotto con la fotocamera del telefono.'];
  const w = Math.max(...lines.map((l) => l.length)) + 4;
  console.log('\n' + '═'.repeat(w));
  for (const l of lines) if (l !== undefined) console.log(`  ${l}`);
  console.log('═'.repeat(w) + '\n');
  // QR scuro su chiaro: si legge anche con i terminali a sfondo scuro
  qrcode.generate(url, { small: true }, (qr) => console.log(qr));
}

/** Controlla dall'esterno che il link porti davvero all'app. */
async function reachable(url) {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(`${url}/login`, { signal: AbortSignal.timeout(8000) });
      if (r.ok) return true;
    } catch {
      /* riprovo */
    }
    await sleep(3000);
  }
  return false;
}

async function tryCloudflare() {
  if (!existsSync(bin)) {
    console.log('[link] Scarico cloudflared (una volta sola)…');
    await install(bin);
  }
  const tunnel = Tunnel.quick(local, { '--protocol': 'http2', '--no-autoupdate': true });
  children.push(() => tunnel.stop());
  let connected = false;
  tunnel.on('connected', () => { connected = true; });
  const url = await new Promise((resolve, reject) => {
    const onLine = (line) => {
      const m = String(line).match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/);
      if (m) resolve(m[0]);
      if (/failed to request quick tunnel/i.test(line)) reject(new Error('Cloudflare non raggiungibile'));
    };
    tunnel.on('stderr', onLine);
    tunnel.on('stdout', onLine);
    tunnel.once('error', reject);
    tunnel.once('exit', (code) => reject(new Error(`cloudflared terminato (codice ${code})`)));
    setTimeout(() => reject(new Error('nessuna risposta da Cloudflare')), 45000);
  });
  for (let i = 0; i < 25 && !connected; i++) await sleep(1000);
  if (!connected || !(await reachable(url))) {
    tunnel.stop();
    throw new Error('la rete blocca il collegamento con Cloudflare (porta 7844)');
  }
  return url;
}

function tryPinggy() {
  return new Promise((resolve, reject) => {
    const ssh = spawn('ssh', [
      '-p', '443',
      '-o', 'StrictHostKeyChecking=no',
      '-o', 'UserKnownHostsFile=/dev/null',
      '-o', 'ServerAliveInterval=30',
      '-o', 'PreferredAuthentications=none,keyboard-interactive',
      '-T',
      `-R0:localhost:${PORT}`,
      'a.pinggy.io',
    ], { stdio: ['pipe', 'pipe', 'pipe'] });
    children.push(() => ssh.kill());
    const onData = (buf) => {
      const text = String(buf);
      if (/password/i.test(text)) ssh.stdin.write('\n');
      const m = text.match(/https:\/\/[a-z0-9.-]+\.pinggy\.(?:link|online|io)/i);
      if (m) resolve(m[0]);
    };
    ssh.stdout.on('data', onData);
    ssh.stderr.on('data', onData);
    ssh.once('error', () => reject(new Error('comando ssh non disponibile')));
    ssh.once('exit', (code) => reject(new Error(`collegamento chiuso (codice ${code})`)));
    setTimeout(() => reject(new Error('nessuna risposta da Pinggy')), 40000);
  });
}

function stopAll() {
  for (const stop of children) {
    try { stop(); } catch { /* già fermo */ }
  }
}
process.on('SIGINT', () => { stopAll(); process.exit(0); });
process.on('SIGTERM', () => { stopAll(); process.exit(0); });

console.log('[link] Aspetto che l\'app sia pronta…');
if (!(await waitForApp())) {
  console.log(`[link] L'app non risponde su ${local}: controlla gli errori di [web] e [api].`);
} else {
  const lan = lanUrls();
  if (lan.length) console.log(`[link] Stesso Wi-Fi del PC: ${lan.join('  oppure  ')}`);
  let done = false;
  try {
    console.log('[link] Creo il link con Cloudflare…');
    show(await tryCloudflare(), 'Funziona anche in 4G/5G.');
    done = true;
  } catch (e) {
    console.log(`[link] Cloudflare non va: ${e.message}. Provo con Pinggy (porta 443)…`);
  }
  if (!done) {
    try {
      const url = await tryPinggy();
      show(url, 'Funziona anche in 4G/5G. Link gratuito: scade dopo 60 minuti, poi rilancia "npm run link".');
      done = true;
    } catch (e) {
      console.log(`[link] Pinggy non va: ${e.message}.`);
    }
  }
  if (!done) {
    console.log('[link] Nessun link pubblico possibile da questa rete.');
    console.log('[link] Soluzioni: collega il PC all\'hotspot del telefono e rilancia "npm run link", oppure pubblica l\'app online (README, sezione 2).');
    if (lan[0]) show(lan[0], 'Solo per telefoni collegati allo stesso Wi-Fi del PC.');
  }
}
setInterval(() => {}, 1 << 30);
