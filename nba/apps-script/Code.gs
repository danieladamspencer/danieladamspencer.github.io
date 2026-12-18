/**
 * NBA dashboard backend (dancmdstat.com/nba/). See nba/README.md for setup.
 *
 * Holds the latest dashboard data and hands it to the page only with the right
 * password. The home server uploads fresh data after every model run, so the
 * predictions never touch the public GitHub repo.
 *
 * Script properties (Project Settings -> Script properties):
 *   PASSWORD     required. The password for the page.
 *   UPLOAD_KEY   required. Long random string the server uses to upload data.
 *
 * Requests are POSTs with a JSON body sent as text/plain (no CORS preflight):
 *   {action: 'get', password}          -> {ok, data}
 *   {action: 'upload', key, data}      -> {ok, bytes}
 */

const CHUNK = 8000;          // script properties hold at most 9 KB per value
const MAX_BYTES = 400000;    // and 500 KB in total

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'bad_request' });
  }
  try {
    if (body.action === 'upload') return json_(upload_(body));
    if (body.action === 'get') {
      if (!checkPassword_(body.password)) return json_({ ok: false, error: 'bad_password' });
      const data = load_();
      return json_(data ? { ok: true, data: data } : { ok: false, error: 'no_data' });
    }
    return json_({ ok: false, error: 'bad_request' });
  } catch (err) {
    console.error(err && err.stack || err);
    return json_({ ok: false, error: 'server_error' });
  }
}

/** Run once from the editor to approve permissions and check the settings. */
function authorize() {
  const props = PropertiesService.getScriptProperties();
  console.log('Password set: ' + Boolean(props.getProperty('PASSWORD')));
  console.log('Upload key set: ' + Boolean(props.getProperty('UPLOAD_KEY')));
  const data = load_();
  console.log(data ? 'Data from ' + data.generated_at : 'No data uploaded yet');
}

function upload_(body) {
  const want = PropertiesService.getScriptProperties().getProperty('UPLOAD_KEY');
  if (!want || !safeEqual_(String(body.key || ''), want)) return { ok: false, error: 'bad_key' };
  const text = JSON.stringify(body.data || null);
  if (text.length > MAX_BYTES) return { ok: false, error: 'too_big' };
  const props = {};
  let n = 0;
  for (let i = 0; i < text.length; i += CHUNK) props['data_' + n++] = text.slice(i, i + CHUNK);
  props.data_n = String(n);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const store = PropertiesService.getScriptProperties();
    const old = Number(store.getProperty('data_n') || 0);
    for (let i = n; i < old; i++) store.deleteProperty('data_' + i);
    store.setProperties(props);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, bytes: text.length };
}

function load_() {
  const store = PropertiesService.getScriptProperties();
  const all = store.getProperties();
  const n = Number(all.data_n || 0);
  if (!n) return null;
  let text = '';
  for (let i = 0; i < n; i++) text += all['data_' + i] || '';
  return JSON.parse(text);
}

function checkPassword_(given) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('pw_fails') || 0);
  if (fails >= 30) return false; // too many wrong guesses lately: lock for ~10 minutes
  const want = PropertiesService.getScriptProperties().getProperty('PASSWORD');
  if (!want) throw new Error('PASSWORD script property is not set');
  const ok = safeEqual_(String(given || '').trim(), want.trim());
  if (!ok) cache.put('pw_fails', String(fails + 1), 600);
  return ok;
}

function safeEqual_(a, b) {
  a = String(a); b = String(b);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
