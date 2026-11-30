/**
 * Milk Bank — Google Apps Script backend
 *
 * The Google Sheet is the permanent record. Every pump, feed, donation,
 * etc. is one row in the "Log" tab. Nothing is ever hard-deleted:
 * deleting in the app only sets deleted = TRUE, so any mistake can be undone
 * (and Google Sheets keeps its own version history on top of that).
 *
 * SETUP: see README.md. In short:
 *   1. Change SECRET below to your own long random phrase.
 *   2. Run setup() once from the editor (approve permissions).
 *   3. Deploy > New deployment > Web app, Execute as: Me, Access: Anyone.
 *   4. After ANY later edit to this file: Deploy > Manage deployments >
 *      Edit (pencil) > Version: New version > Deploy. Otherwise the old code keeps running.
 *
 * This is a template: the real secret lives only in your own Apps Script
 * project and on your phone, never in this repo.
 */

const SECRET = 'CHANGE_ME';

const SHEET_NAME = 'Log';
const HEADERS = ['id', 'timestamp', 'type', 'oz', 'note', 'deleted', 'saved_at'];
const VALID_TYPES = ['start', 'pump', 'feed', 'donate', 'toss', 'adjust'];

function setup() {
  const sh = sheet_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sum = ss.getSheetByName('Summary');
  if (!sum) sum = ss.insertSheet('Summary', 0);
  sum.clear();
  sum.getRange('A1:B1').setValues([['Milk Bank', '']]).setFontWeight('bold').setFontSize(14);
  sum.getRange('A3').setValue('Current bank (oz)');
  sum.getRange('B3').setFormula(
    '=SUMPRODUCT((Log!F2:F<>TRUE)*N(+Log!D2:D)*(' +
      '(Log!C2:C="start")+(Log!C2:C="pump")+(Log!C2:C="adjust")' +
      '-(Log!C2:C="feed")-(Log!C2:C="donate")-(Log!C2:C="toss")))'
  );
  sum.getRange('B3').setFontSize(20).setFontWeight('bold');
  sum.getRange('A5').setValue('Total pumped (oz)');
  sum.getRange('B5').setFormula('=SUMIFS(Log!D:D,Log!C:C,"pump",Log!F:F,FALSE)');
  sum.getRange('A6').setValue('Total fed (oz)');
  sum.getRange('B6').setFormula('=SUMIFS(Log!D:D,Log!C:C,"feed",Log!F:F,FALSE)');
  sum.getRange('A7').setValue('Total donated (oz)');
  sum.getRange('B7').setFormula('=SUMIFS(Log!D:D,Log!C:C,"donate",Log!F:F,FALSE)');
  sum.autoResizeColumn(1);
  return 'Setup complete';
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange('B:B').setNumberFormat('yyyy-mm-dd h:mm am/pm');
    sh.getRange('G:G').setNumberFormat('yyyy-mm-dd h:mm am/pm');
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function toIso_(v) {
  return v instanceof Date ? v.toISOString() : String(v);
}

function readAll_() {
  const sh = sheet_();
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, HEADERS.length).getValues()
    .filter(function (r) { return r[0] !== ''; })
    .map(function (r) {
      return {
        id: String(r[0]),
        ts: toIso_(r[1]),
        type: String(r[2]),
        oz: Number(r[3]),
        note: String(r[4] || ''),
        deleted: r[5] === true || String(r[5]).toUpperCase() === 'TRUE'
      };
    });
}

function doGet() {
  return json_({ ok: true, message: 'Milk Bank backend is running.' });
}

/**
 * Body: { key, ops: [ {action:'add', entry:{id,ts,type,oz,note}} | {action:'delete', id} | {action:'restore', id} ] }
 * Always returns the full, current list of entries.
 */
function doPost(e) {
  // Refuse to run until the placeholder secret has been changed.
  if (SECRET === 'CHANGE_ME') return json_({ ok: false, error: 'Set your own SECRET in Code.gs first' });

  let body;
  try { body = JSON.parse(e.postData.contents); }
  catch (err) { return json_({ ok: false, error: 'Bad request' }); }
  if (!body || body.key !== SECRET) return json_({ ok: false, error: 'Wrong secret key' });

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = sheet_();
    const n = sh.getLastRow();
    const ids = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    const rowOf = new Map(ids.map(function (id, i) { return [id, i + 2]; }));

    (body.ops || []).forEach(function (op) {
      if (op.action === 'add' && op.entry) {
        const en = op.entry;
        if (!en.id || rowOf.has(String(en.id))) return;          // retry-safe: never double-add
        if (VALID_TYPES.indexOf(en.type) < 0) return;
        const oz = Number(en.oz);
        if (!isFinite(oz) || Math.abs(oz) > 100000) return;
        if (en.type !== 'adjust' && oz <= 0) return;
        sh.appendRow([String(en.id), new Date(en.ts), en.type, oz, String(en.note || '').slice(0, 200), false, new Date()]);
        rowOf.set(String(en.id), sh.getLastRow());
      } else if ((op.action === 'delete' || op.action === 'restore') && op.id) {
        const row = rowOf.get(String(op.id));
        if (row) sh.getRange(row, 6).setValue(op.action === 'delete');
      }
    });

    return json_({ ok: true, entries: readAll_() });
  } finally {
    lock.releaseLock();
  }
}
