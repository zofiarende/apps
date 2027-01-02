// Czaromarownik: codzienne przypomnienie o 9:00 (Europe/Warsaw) przez OneSignal.
// Sekrety repozytorium: ONESIGNAL_API_KEY (klucz REST OneSignal), CZAR_KOD (kod dostępu do roku 2027).
import { readFileSync } from 'node:fs';
const APP_ID = '43235488-4b7e-40e8-bd8d-e743ac79ecb5';
const APP_URL = 'https://zofiarende.github.io/apps/czaromarownik/';
const KEY = process.env.ONESIGNAL_API_KEY, KOD = process.env.CZAR_KOD || '';
const FORCE = process.env.FORCE === '1';
if (!KEY) { console.error('Brak sekretu ONESIGNAL_API_KEY'); process.exit(1); }

const wawParts = d => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(p => [p.type, p.value]));
const now = new Date(), w = wawParts(now);
if (!FORCE && w.hour !== '07') { console.log('Teraz w Warszawie', w.hour + ':xx — wysyłka tylko z przebiegu o 7:xx.'); process.exit(0); }
const today = `${w.year}-${w.month}-${w.day}`;

// 9:00 w Warszawie jako czas UTC (CET +1 / CEST +2)
const off = (() => { const probe = new Date(`${today}T12:00:00Z`); const h = +wawParts(probe).hour; return h - 12; })();
const sendAt = new Date(Date.parse(`${today}T09:00:00Z`) - off * 3600e3);

const html = readFileSync(new URL('../czaromarownik/index.html', import.meta.url), 'utf8');
const i = html.indexOf('const DATA=') + 'const DATA='.length;
let data = []; { let depth = 0, j = i; for (; j < html.length; j++) { const c = html[j]; if (c === '[') depth++; else if (c === ']') { depth--; if (!depth) break; } } data = JSON.parse(html.slice(i, j + 1)); }
let day = data.find(x => x.d === today);
if (!day && KOD) {
  const b64 = t => Uint8Array.from(Buffer.from(t, 'base64'));
  const P = JSON.parse(readFileSync(new URL('../czaromarownik/rok2027.json', import.meta.url), 'utf8'));
  const norm = KOD.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const s = crypto.subtle;
  const base = await s.importKey('raw', new TextEncoder().encode(norm), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await s.deriveBits({ name: 'PBKDF2', salt: b64(P.salt), iterations: P.it, hash: 'SHA-256' }, base, 320));
  const id = Buffer.from(bits.slice(32, 40)).toString('hex');
  const slot = P.slots.find(x => x.id === id);
  if (slot) {
    const kek = await s.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['decrypt']);
    const dk = await s.importKey('raw', await s.decrypt({ name: 'AES-GCM', iv: b64(slot.iv) }, kek, b64(slot.w)), 'AES-GCM', false, ['decrypt']);
    const more = JSON.parse(new TextDecoder().decode(await s.decrypt({ name: 'AES-GCM', iv: b64(P.iv) }, dk, b64(P.ct))));
    day = more.find(x => x.d === today);
  } else console.log('CZAR_KOD nie pasuje — wyślę przypomnienie ogólne.');
}
const MIES = ['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'];
const dzien = `${+w.day} ${MIES[+w.month - 1]}`;
const heading = day ? `🌿 ${dzien} · ${day.t}` : `🌿 ${dzien} · Czaromarownik`;
const content = day ? `${day.st2 ? day.st2.charAt(0).toUpperCase() + day.st2.slice(1) + '. ' : ''}Twoja kartka od Jagi czeka.` : 'Twoja dzisiejsza kartka od Jagi czeka.';

const body = {
  app_id: APP_ID, target_channel: 'push', included_segments: ['Subscribed Users'],
  headings: { en: heading, pl: heading }, contents: { en: content, pl: content },
  url: APP_URL, chrome_web_icon: APP_URL + 'icons/icon-192.png', chrome_web_badge: APP_URL + 'icons/favicon-64.png',
  web_push_topic: 'kartka-dnia', ttl: 6 * 3600,
  ...(FORCE ? {} : { send_after: sendAt.toISOString() }),
};
if (process.env.DRY === '1') { console.log(JSON.stringify(body, null, 1)); process.exit(0); }
const r = await fetch('https://api.onesignal.com/notifications?c=push', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Key ${KEY}` }, body: JSON.stringify(body) });
const out = await r.text();
console.log(r.status, out, '\n', heading, '|', content, '| wysyłka:', FORCE ? 'teraz' : sendAt.toISOString());
if (!r.ok) process.exit(1);
