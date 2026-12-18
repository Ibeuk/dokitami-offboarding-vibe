/* Storage for the Offboarding Tracker: reads and writes the records in localStorage.
 *
 * No DOM here. Problems are reported through return values ({ notice } / true|false) and the UI
 * in app.js decides how to show them. Requires rules.js to be loaded first.
 */
(function (global) {
  'use strict';

  var R = global.Offboarding.rules;
  var KEY = 'dokitami.offboarding.v1';
  var BACKUP_KEY = KEY + '.backup';

  /** Turns untrusted stored data into a well-formed record, or null if it is unusable. */
  function sanitizeRecord(r, usedIds) {
    if (!r || typeof r !== 'object') return null;
    var name = typeof r.name === 'string' ? r.name.trim() : '';
    var department = typeof r.department === 'string' ? r.department.trim() : '';
    if (!name || !department || !R.isValidISODate(r.lastWorkingDay)) return null;

    var id = typeof r.id === 'string' && /^[\w-]{1,64}$/.test(r.id) && !usedIds.has(r.id) ? r.id : R.newId();
    usedIds.add(id);

    var clearances = R.emptyClearances();
    var src = r.clearances && typeof r.clearances === 'object' ? r.clearances : {};
    R.CLEARANCES.forEach(function (c) { clearances[c.key] = src[c.key] === true; });

    var p = r.pay && typeof r.pay === 'object' ? r.pay : {};
    var amountKobo = Number.isSafeInteger(p.amountKobo) && p.amountKobo >= 0 && p.amountKobo <= R.MAX_KOBO ? p.amountKobo : null;
    var payDate = R.isValidISODate(p.payDate) ? p.payDate : null;

    var rec = {
      id: id,
      name: name.slice(0, 100),
      department: department.slice(0, 60),
      exitType: R.EXIT_TYPES.indexOf(r.exitType) >= 0 ? r.exitType : 'Other',
      lastWorkingDay: r.lastWorkingDay,
      clearances: clearances,
      pay: { amountKobo: amountKobo, payDate: payDate, paid: p.paid === true },
      createdAt: Number.isFinite(r.createdAt) ? r.createdAt : Date.now()
    };
    // A "paid" flag only counts if the closing conditions really hold.
    if (rec.pay.paid && !(R.clearedCount(rec) === R.CLEARANCES.length && R.hasValidPayment(rec))) rec.pay.paid = false;
    return rec;
  }

  function backupRaw(raw) {
    try { localStorage.setItem(BACKUP_KEY, raw); } catch (err) { /* ignore */ }
  }

  /** Returns { employees: [...], notice: '' }. `notice` is non-empty when something needs telling the user. */
  function load() {
    var raw;
    try {
      raw = localStorage.getItem(KEY);
    } catch (err) {
      return { employees: [], notice: 'Browser storage is blocked, so records will not survive a refresh.' };
    }
    if (raw === null) return { employees: [], notice: '' };

    var parsed;
    try { parsed = JSON.parse(raw); } catch (err) { parsed = null; }
    var list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.employees) ? parsed.employees : null);
    if (!list) {
      backupRaw(raw);
      return { employees: [], notice: 'Saved data could not be read, so the tracker started empty. The old data was kept in browser storage under "' + BACKUP_KEY + '".' };
    }

    var used = new Set();
    var employees = [];
    var skipped = 0;
    list.forEach(function (r) {
      var rec = sanitizeRecord(r, used);
      if (rec) employees.push(rec); else skipped++;
    });
    var notice = '';
    if (skipped) {
      backupRaw(raw);
      notice = skipped + ' saved record' + (skipped === 1 ? ' was' : 's were') + ' incomplete and skipped. The original data was kept under "' + BACKUP_KEY + '".';
    }
    return { employees: employees, notice: notice };
  }

  /** Returns true if saved, false if the browser refused (storage full or blocked). */
  function save(employees) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: 1, employees: employees }));
      return true;
    } catch (err) {
      return false;
    }
  }

  global.Offboarding.storage = { KEY: KEY, BACKUP_KEY: BACKUP_KEY, load: load, save: save, sanitizeRecord: sanitizeRecord };
})(window);
