#!/usr/bin/env npx tsx
/**
 * Sender for حق الله browser notifications (standard Web Push).
 *
 * This is the piece that runs outside the app: the daily message and the five
 * prayer-time notifications. It reads the subscriptions the app stored in
 * Firestore, works out the time in each device's own timezone, and signs +
 * encrypts one push per device.
 *
 * Nothing here needs a paid plan: Web Push is a free standard, and this script
 * runs anywhere Node runs (GitHub Actions' free minutes, a laptop, a small VPS).
 *
 * Usage:
 *   npx tsx scripts/send-push.mts --all --prayers --sa ./service-account.json
 *   npx tsx scripts/send-push.mts --all --daily --sa ./service-account.json
 *   npx tsx scripts/send-push.mts --all --title "..." --body "..." --sa ./service-account.json
 *   npx tsx scripts/send-push.mts --devices ./devices.json --title "..." --body "..."
 *
 * Required env or flag: the VAPID private key
 *   VAPID_PRIVATE_KEY (base64url, 32 bytes)  or  --vapid-private <key>
 */
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';

interface Device {
  uid: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  tz?: string;
  lat?: number | null;
  lon?: number | null;
  methodId?: number | null;
  madhab?: 'standard' | 'hanafi' | null;
  isDaylightSaving?: boolean;
  manualOffsetMinutes?: number;
  prayerPush?: boolean;
  platform?: string;
}

const PROJECT_ID = 'haqq-allah';
const FIRESTORE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const VAPID_PUBLIC_KEY =
  'BBErD2TOnpTs7xbObZ1T2pNt9HbHh-QXpyCdu4OWGCg2--tBuTyOUo2Dk1SUcMShX2UXJjy0cEvFJN8m11uQD2Y';
const VAPID_SUBJECT = 'mailto:medofaiter@gmail.com';

function arg(name: string, fallback = ''): string {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  const next = process.argv[index + 1];
  return next && !next.startsWith('--') ? next : 'true';
}

function has(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

const b64u = (input: Buffer | string): string => Buffer.from(input as never).toString('base64url');

// ---------------------------------------------------------------------------
// Google access token from a service-account JSON, no SDK needed.
// ---------------------------------------------------------------------------
function serviceAccountToken(saPath: string): Promise<string> {
  const sa = JSON.parse(readFileSync(saPath, 'utf8')) as {
    client_email: string;
    private_key: string;
    token_uri?: string;
  };
  const now = Math.floor(Date.now() / 1000);
  const header = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64u(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );
  const signature = crypto.createSign('RSA-SHA256').update(`${header}.${claims}`).sign(sa.private_key);
  const assertion = `${header}.${claims}.${b64u(signature)}`;
  return fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })
    .then(async (resp) => {
      if (!resp.ok) throw new Error(`token ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
      const json = (await resp.json()) as { access_token?: string };
      if (!json.access_token) throw new Error('no access token');
      return json.access_token;
    });
}

// ---------------------------------------------------------------------------
// Firestore (REST) read/write
// ---------------------------------------------------------------------------
function fsValue(value: Record<string, unknown> | undefined): unknown {
  if (!value) return undefined;
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('nullValue' in value) return null;
  if ('mapValue' in value) {
    const fields = ((value.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {});
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(fields)) out[key] = fsValue(nested);
    return out;
  }
  return undefined;
}

async function readDevicesFromFirestore(token: string): Promise<Device[]> {
  const devices: Device[] = [];
  let pageToken = '';
  for (let page = 0; page < 10; page += 1) {
    const url = `${FIRESTORE}/installs?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!resp.ok) throw new Error(`Firestore ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
    const json = (await resp.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, Record<string, unknown>> }>;
      nextPageToken?: string;
    };
    for (const doc of json.documents || []) {
      const uid = (doc.name || '').split('/').pop() || '';
      const webPush = fsValue(doc.fields?.webPush) as Record<string, unknown> | undefined;
      if (!webPush || !webPush.endpoint || webPush.dead === true) continue;
      devices.push({
        uid,
        endpoint: String(webPush.endpoint),
        p256dh: String(webPush.p256dh || ''),
        auth: String(webPush.auth || ''),
        tz: String(webPush.tz || ''),
        lat: webPush.lat === null || webPush.lat === undefined ? null : Number(webPush.lat),
        lon: webPush.lon === null || webPush.lon === undefined ? null : Number(webPush.lon),
        methodId: webPush.methodId === null || webPush.methodId === undefined ? null : Number(webPush.methodId),
        madhab: (webPush.madhab as 'standard' | 'hanafi') || null,
        isDaylightSaving: webPush.isDaylightSaving === true,
        manualOffsetMinutes: Number(webPush.manualOffsetMinutes || 0),
        prayerPush: webPush.prayerPush !== false,
        platform: String(webPush.platform || ''),
      });
    }
    pageToken = json.nextPageToken || '';
    if (!pageToken) break;
  }
  return devices;
}

async function alreadySent(token: string, id: string): Promise<boolean> {
  const resp = await fetch(`${FIRESTORE}/push_log/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return resp.ok;
}

async function markSent(token: string, id: string, detail: Record<string, unknown>): Promise<void> {
  const fields: Record<string, unknown> = {
    at: { timestampValue: new Date().toISOString() },
  };
  for (const [key, value] of Object.entries(detail)) {
    fields[key] = typeof value === 'number' ? { integerValue: String(value) } : { stringValue: String(value) };
  }
  await fetch(`${FIRESTORE}/push_log/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  }).catch(() => undefined);
}

async function markDelivered(token: string, id: string, note: string): Promise<void> {
  await fetch(`${FIRESTORE}/messages/${id}?updateMask.fieldPaths=webPushDeliveredAt`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        webPushDeliveredAt: { timestampValue: new Date().toISOString() },
        webPushDeliveryNote: { stringValue: note },
      },
    }),
  }).catch(() => undefined);
}

async function markDeviceDead(token: string, uid: string): Promise<void> {
  await fetch(`${FIRESTORE}/installs/${uid}?updateMask.fieldPaths=webPush.dead`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { webPush: { mapValue: { fields: { dead: { booleanValue: true } } } } } }),
  }).catch(() => undefined);
}

// ---------------------------------------------------------------------------
// Web Push send (web-push handles VAPID signing + aes128gcm encryption)
// ---------------------------------------------------------------------------
interface WebPushModule {
  sendNotification: (
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    options: Record<string, unknown>
  ) => Promise<{ statusCode: number }>;
  setVapidDetails: (subject: string, publicKey: string, privateKey: string) => void;
}

async function loadWebPush(vapidPrivate: string): Promise<WebPushModule> {
  const mod = (await import('web-push')) as unknown as { default?: WebPushModule } & WebPushModule;
  const webpush = (mod.default || mod) as WebPushModule;
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, vapidPrivate);
  return webpush;
}

interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  type?: string;
}

async function sendToDevice(
  webpush: WebPushModule,
  device: Device,
  payload: PushPayload,
  options: { dryRun: boolean }
): Promise<{ ok: boolean; status: number; detail: string }> {
  if (options.dryRun) return { ok: true, status: 0, detail: 'dry-run' };
  try {
    const res = await webpush.sendNotification(
      { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      JSON.stringify(payload),
      { TTL: 86400, urgency: payload.type === 'prayer' ? 'high' : 'normal' }
    );
    return { ok: true, status: res.statusCode, detail: 'accepted' };
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode || 0;
    const body = String((err as { body?: string }).body || (err as Error).message || '').slice(0, 160);
    return { ok: false, status, detail: body };
  }
}

// ---------------------------------------------------------------------------
// Prayer times, using the app's own calculator so web and APK agree exactly.
// ---------------------------------------------------------------------------
function offsetHoursFor(tz: string, at: Date): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(at)
      .reduce<Record<string, string>>((acc, part) => {
        acc[part.type] = part.value;
        return acc;
      }, {});
    const asUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour) % 24,
      Number(parts.minute),
      Number(parts.second)
    );
    return (asUtc - at.getTime()) / 3_600_000;
  } catch {
    return -at.getTimezoneOffset() / 60;
  }
}

const PRAYER_LABELS: Record<string, string> = {
  FAJR: 'الفجر',
  DHUHR: 'الظهر',
  ASR: 'العصر',
  MAGHRIB: 'المغرب',
  ISHA: 'العشاء',
};

async function main() {
  const dryRun = has('dry-run');
  const vapidPrivate = arg('vapid-private') && arg('vapid-private') !== 'true' ? arg('vapid-private') : process.env.VAPID_PRIVATE_KEY || '';
  if (!vapidPrivate && !dryRun) throw new Error('VAPID private key missing (--vapid-private or VAPID_PRIVATE_KEY)');

  const saPath = arg('sa');
  const devicesFile = arg('devices');
  let token = '';
  let devices: Device[] = [];

  if (devicesFile && devicesFile !== 'true') {
    devices = JSON.parse(readFileSync(devicesFile, 'utf8')) as Device[];
  } else {
    if (!saPath || saPath === 'true') throw new Error('need --sa <service-account.json> or --devices <file.json>');
    token = await serviceAccountToken(saPath);
    devices = await readDevicesFromFirestore(token);
  }

  const limit = Number(arg('limit', '0')) || 0;
  if (limit > 0) devices = devices.slice(0, limit);
  console.log(`devices: ${devices.length}`);

  const webpush = vapidPrivate ? await loadWebPush(vapidPrivate) : (null as unknown as WebPushModule);

  if (has('daily')) {
    const { DAILY_GUIDANCE_CATALOG, selectDailyRotatingGuidanceItems } = await import(
      '../src/data/dailyGuidanceCatalog'
    );
    const now = new Date();
    const todays = selectDailyRotatingGuidanceItems(DAILY_GUIDANCE_CATALOG, now);
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    // The item whose scheduled slot is closest to right now is the message of this moment.
    const chosen =
      [...todays].sort(
        (a, b) =>
          Math.abs(minutesFrom(a.defaultTime, hhmm)) - Math.abs(minutesFrom(b.defaultTime, hhmm))
      )[0] || DAILY_GUIDANCE_CATALOG[0];
    const payload: PushPayload = {
      title: chosen.title,
      body: chosen.text,
      url: '/?tab=azkar',
      tag: `daily-${now.toISOString().slice(0, 10)}-${chosen.id}`,
      type: 'daily',
    };
    const dayKey = now.toISOString().slice(0, 10);
    let sent = 0;
    for (const device of devices) {
      const logId = `${device.uid}_${dayKey}_daily`;
      if (token && (await alreadySent(token, logId))) continue;
      const result = await sendToDevice(webpush, device, payload, { dryRun });
      if (result.ok) {
        sent += 1;
        if (token) await markSent(token, logId, { kind: 'daily', item: chosen.id });
      } else if (token && (result.status === 404 || result.status === 410)) {
        await markDeviceDead(token, device.uid);
      }
    }
    console.log(`daily "${chosen.title}": sent to ${sent}/${devices.length}`);
  }

  if (has('prayers')) {
    const { calculatePrayerTimes } = await import('../src/services/prayerCalculator');
    const windowMinutes = Number(arg('window', '15')) || 15;
    const now = new Date();
    let sent = 0;
    for (const device of devices) {
      if (device.prayerPush === false) continue;
      if (device.lat === null || device.lat === undefined || device.lon === null || device.lon === undefined) continue;
      const tz = device.tz || 'Africa/Cairo';
      const localDay = dayPartsIn(tz, now);
      // The calculator reads the day off the Date object, so hand it a Date whose
      // local Y/M/D are the device's local Y/M/D, whatever timezone this runs in.
      const dayDate = new Date(localDay.year, localDay.month - 1, localDay.day, 12, 0, 0);
      const offset = offsetHoursFor(tz, now);
      const times = calculatePrayerTimes(dayDate, {
        latitude: Number(device.lat),
        longitude: Number(device.lon),
        timezoneOffsetHours: offset,
        isDaylightSaving: !!device.isDaylightSaving,
        manualOffsetMinutes: device.manualOffsetMinutes || 0,
        methodId: device.methodId ?? 5,
        madhab: device.madhab || 'standard',
      });
      for (const prayer of times) {
        if (!PRAYER_LABELS[prayer.type]) continue;
        const instant = instantForWallClock(localDay, prayer.timestamp, tz);
        const deltaMinutes = (now.getTime() - instant) / 60_000;
        if (deltaMinutes < 0 || deltaMinutes >= windowMinutes) continue;
        const logId = `${device.uid}_${localDay.key}_${prayer.type}`;
        if (token && (await alreadySent(token, logId))) continue;
        const payload: PushPayload = {
          title: `حان وقت صلاة ${PRAYER_LABELS[prayer.type]}`,
          body: 'حي على الصلاة — افتح التطبيق لمتابعة وردك وأذكار ما بعد الصلاة.',
          url: '/?tab=prayers',
          tag: `prayer-${prayer.type}-${localDay.key}`,
          type: 'prayer',
        };
        const result = await sendToDevice(webpush, device, payload, { dryRun });
        console.log(`  ${device.uid.slice(0, 8)} ${prayer.type} -> ${result.ok ? 'ok' : `FAIL ${result.status} ${result.detail}`}`);
        if (result.ok) {
          sent += 1;
          if (token) await markSent(token, logId, { kind: 'prayer', prayer: prayer.type });
        } else if (token && (result.status === 404 || result.status === 410)) {
          await markDeviceDead(token, device.uid);
        }
      }
    }
    console.log(`prayers: sent ${sent}`);
  }

  if (has('queue')) {
    if (!token) throw new Error('--queue needs --sa <service-account.json>');
    const resp = await fetch(`${FIRESTORE}/messages?pageSize=50`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) throw new Error(`Firestore messages ${resp.status}`);
    const json = (await resp.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, Record<string, unknown>> }>;
    };
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    let delivered = 0;
    for (const doc of json.documents || []) {
      const id = (doc.name || '').split('/').pop() || '';
      const fields = doc.fields || {};
      if (fsValue(fields.webPushPending) !== true) continue;
      if (fsValue(fields.webPushDeliveredAt)) continue;
      const sentAt = Date.parse(String(fsValue(fields.sentAt) || ''));
      if (Number.isFinite(sentAt) && sentAt < cutoff) {
        // too old to be useful as a notification; close it out so it is not retried forever
        await markDelivered(token, id, 'skipped: older than 24h');
        continue;
      }
      const payload: PushPayload = {
        title: String(fsValue(fields.title) || 'حق الله'),
        body: String(fsValue(fields.body) || ''),
        url: '/?tab=prayers',
        tag: `admin-${id}`,
        type: 'message',
      };
      let ok = 0;
      for (const device of devices) {
        const result = await sendToDevice(webpush, device, payload, { dryRun });
        if (result.ok) ok += 1;
        else if (token && (result.status === 404 || result.status === 410)) await markDeviceDead(token, device.uid);
      }
      await markDelivered(token, id, `${ok}/${devices.length} devices`);
      delivered += 1;
      console.log(`queued message "${payload.title}" -> ${ok}/${devices.length} devices`);
    }
    console.log(`queue: ${delivered} message(s) delivered`);
  }

  const title = arg('title');
  const body = arg('body');
  if (title && title !== 'true' && body && body !== 'true') {
    const payload: PushPayload = {
      title,
      body,
      url: arg('url', '/?tab=prayers'),
      tag: arg('tag', `manual-${Date.now()}`),
      type: arg('type', 'message'),
    };
    let sent = 0;
    for (const device of devices) {
      const result = await sendToDevice(webpush, device, payload, { dryRun });
      if (result.ok) sent += 1;
      else if (token && (result.status === 404 || result.status === 410)) await markDeviceDead(token, device.uid);
      console.log(`  ${device.uid.slice(0, 8)} ${device.platform || ''} ${result.ok ? 'ok' : `FAIL ${result.status} ${result.detail}`}`);
    }
    console.log(`manual message: sent to ${sent}/${devices.length}`);
  }
}

function minutesFrom(hhmm: string, other: string): number {
  const [h1, m1] = hhmm.split(':').map(Number);
  const [h2, m2] = other.split(':').map(Number);
  return h1 * 60 + m1 - (h2 * 60 + m2);
}

interface LocalDay {
  year: number;
  month: number;
  day: number;
  key: string;
}

/** Today's calendar date as the device's own timezone sees it. */
function dayPartsIn(tz: string, at: Date): LocalDay {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(at)
      .reduce<Record<string, string>>((acc, part) => {
        acc[part.type] = part.value;
        return acc;
      }, {});
    const year = Number(parts.year);
    const month = Number(parts.month);
    const day = Number(parts.day);
    return { year, month, day, key: `${parts.year}-${parts.month}-${parts.day}` };
  } catch {
    return {
      year: at.getFullYear(),
      month: at.getMonth() + 1,
      day: at.getDate(),
      key: `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`,
    };
  }
}

/**
 * The calculator returns a Date built with the *running machine's* setHours, so
 * its local hour/minute are the intended wall clock in the device's city. Turn
 * that wall clock into a real instant using the device timezone's offset.
 */
function instantForWallClock(day: LocalDay, calculatorTimestamp: number, tz: string): number {
  const wall = new Date(calculatorTimestamp);
  const hour = wall.getHours();
  const minute = wall.getMinutes();
  const naiveUtc = Date.UTC(day.year, day.month - 1, day.day, hour, minute);
  // Two passes so a DST change on the same day lands on the right offset.
  let instant = naiveUtc - offsetHoursFor(tz, new Date(naiveUtc)) * 3_600_000;
  instant = naiveUtc - offsetHoursFor(tz, new Date(instant)) * 3_600_000;
  return instant;
}

main().catch((err) => {
  console.error('failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
