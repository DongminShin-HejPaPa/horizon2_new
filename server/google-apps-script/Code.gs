/**
 * Horizon — cloud saves on Google Apps Script.
 *
 * Saves live in a spreadsheet ("Horizon 클라우드 저장") that this script creates in the owner's Drive.
 * One row per captain: key | name | rev | updated | created | data.
 * There are no passwords by design: the captain name is the key. Nothing personal is stored.
 *
 * Setup: see server/README.md (paste → run setup → deploy as a web app → share the /exec URL).
 */
const SHEET_NAME = 'saves';
const MAX_DATA = 48000;      // one sheet cell holds at most 50,000 characters
const MAX_CAPTAINS = 5000;   // a ceiling against someone filling the sheet
const NAME_RE = /^[0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ ·._-]{2,16}$/;

/** Run once from the editor: creates the spreadsheet and asks for the permissions the web app needs. */
function setup() {
  const sh = sheet_();
  Logger.log('Ready: ' + sh.getParent().getUrl());
}

function doGet() {
  return json_({ ok: true, service: 'horizon-cloud' });
}

function doPost(e) {
  let out;
  try {
    out = handle_(JSON.parse(e.postData.contents));
  } catch (err) {
    out = { error: 'bad_request' };
  }
  return json_(out);
}

function handle_(req) {
  const name = String(req.name || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!NAME_RE.test(name)) return { error: 'bad_name' };
  const key = name.toLowerCase();
  const sh = sheet_();

  if (req.op === 'check') return { ok: true, exists: !!findRow_(sh, key) };
  if (req.op === 'load') {
    const row = findRow_(sh, key);
    if (!row) return { error: 'notfound' };
    const v = sh.getRange(row, 1, 1, 6).getValues()[0];
    return { ok: true, name: String(v[1]), rev: Number(v[2]) || 0, updated: String(v[3]), data: String(v[5] || '') };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const row = findRow_(sh, key);
    const now = new Date().toISOString();
    if (req.op === 'register') {
      if (row) return { error: 'taken' };
      if (sh.getLastRow() - 1 >= MAX_CAPTAINS) return { error: 'full' };
      sh.appendRow([key, name, '0', now, now, '']);
      return { ok: true, rev: 0 };
    }
    if (req.op === 'save') {
      const data = String(req.data || '');
      if (!/^(g1|j1):/.test(data)) return { error: 'bad_data' };
      if (data.length > MAX_DATA) return { error: 'too_big' };
      if (!row) {
        if (sh.getLastRow() - 1 >= MAX_CAPTAINS) return { error: 'full' };
        sh.appendRow([key, name, '1', now, now, data]);
        return { ok: true, rev: 1 };
      }
      const v = sh.getRange(row, 1, 1, 6).getValues()[0];
      const rev = Number(v[2]) || 0;
      // another device saved since this one last synced: let the captain choose
      if (!req.force && req.base !== undefined && Number(req.base) !== rev && v[5]) {
        return { error: 'conflict', rev: rev, updated: String(v[3]), data: String(v[5]) };
      }
      sh.getRange(row, 3, 1, 2).setValues([[String(rev + 1), now]]);
      sh.getRange(row, 6).setValue(data);
      return { ok: true, rev: rev + 1 };
    }
    return { error: 'bad_op' };
  } finally {
    lock.releaseLock();
  }
}

function findRow_(sh, key) {
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const cell = sh.getRange(2, 1, last - 1, 1).createTextFinder(key).matchEntireCell(true).matchCase(true).findNext();
  return cell ? cell.getRow() : 0;
}

function sheet_() {
  const props = PropertiesService.getScriptProperties();
  let ss = open_(props.getProperty('SHEET_ID'));
  if (!ss) {
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      ss = open_(props.getProperty('SHEET_ID'));
      if (!ss) {
        ss = SpreadsheetApp.create('Horizon 클라우드 저장');
        props.setProperty('SHEET_ID', ss.getId());
      }
    } finally {
      lock.releaseLock();
    }
  }
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.getSheets()[0];
    sh.setName(SHEET_NAME);
    sh.getRange('A:F').setNumberFormat('@'); // keep names like 0012 or 3-4 as text
    sh.appendRow(['key', 'name', 'rev', 'updated', 'created', 'data']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function open_(id) {
  if (!id) return null;
  try { return SpreadsheetApp.openById(id); } catch (e) { return null; }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
