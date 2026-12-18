/* Business rules for the Offboarding Tracker.
 *
 * Pure functions and constants only: no DOM, no localStorage. That keeps every rule easy to read
 * and to test on its own. Loaded first; storage.js and app.js build on it via Offboarding.rules.
 *
 * Money:  amounts are parsed from text straight into INTEGER KOBO (1 NGN = 100 kobo). No floating-point
 *         arithmetic is used on money; totals are summed with BigInt in app.js.
 * Status: always COMPUTED from the record, never stored.
 *           0 clearances Done                                  -> Not Started
 *           1-5 Done                                           -> In Progress
 *           6 Done                                             -> Ready for Final Pay
 *           6 Done + saved amount + saved date + Mark Paid     -> Closed
 *         A pay date on its own never closes a case.
 * Dates:  "today" is the browser's LOCAL calendar day, as YYYY-MM-DD.
 */
(function (global) {
  'use strict';

  /* ---------------- Constants ---------------- */
  var NAIRA = '\u20A6';
  var PAY_NOTICE = 'Final pay will be paid when salaries are paid, except where stated otherwise by Management.';
  var MAX_KOBO = 99999999999999; // NGN 999,999,999,999.99 - keeps every value a safe integer
  var EXIT_TYPES = ['Resignation', 'Termination', 'End of Contract', 'Other'];
  var CLEARANCES = [
    { key: 'handover', label: 'Handover' },
    { key: 'manager', label: 'Manager' },
    { key: 'it', label: 'IT' },
    { key: 'admin', label: 'Admin' },
    { key: 'finance', label: 'Finance' },
    { key: 'hr', label: 'HR' }
  ];
  var STATUS_LABEL = {
    'not-started': 'Not Started',
    'in-progress': 'In Progress',
    'ready': 'Ready for Final Pay',
    'closed': 'Closed'
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* ---------------- Dates ---------------- */
  function pad2(n) { return String(n).padStart(2, '0'); }

  /** The browser's local calendar day as YYYY-MM-DD (deliberately not UTC). */
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function isValidISODate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var p = s.split('-').map(Number);
    if (p[0] < 1900 || p[0] > 2100) return false;
    var dt = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return dt.getUTCFullYear() === p[0] && dt.getUTCMonth() === p[1] - 1 && dt.getUTCDate() === p[2];
  }

  /** Whole days since 1970-01-01 for a YYYY-MM-DD string, so two dates can be compared exactly. */
  function dayNumber(iso) {
    var p = iso.split('-').map(Number);
    return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
  }

  function formatDate(iso) {
    if (!isValidISODate(iso)) return 'Not set';
    var p = iso.split('-').map(Number);
    return p[2] + ' ' + MONTHS[p[1] - 1] + ' ' + p[0];
  }

  /** True when `iso` is a valid date later than `today` (default: the browser's local today). */
  function isFutureDate(iso, today) {
    return isValidISODate(iso) && dayNumber(iso) > dayNumber(today || todayISO());
  }

  /* ---------------- Money ---------------- */
  /**
   * Text -> integer kobo.
   *   blank            -> { ok:true, kobo:null }   (unset)
   *   "0" / "0.00"     -> { ok:true, kobo:0 }      (valid, zero)
   *   negative         -> error
   *   > 2 decimals     -> error
   */
  function parseNairaToKobo(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (s === '') return { ok: true, kobo: null };
    s = s.replace(/^\u20A6\s*/, '');
    if (/^[-\u2212\u2013\u2014]/.test(s)) {
      return { ok: false, error: 'Amount cannot be negative.' };
    }
    var m = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?$/.exec(s);
    if (!m) return { ok: false, error: 'Enter a number such as 250000 or 250,000.50.' };
    var decimals = m[2] || '';
    if (decimals.length > 2) return { ok: false, error: 'Use no more than two decimal places.' };
    var kobo = BigInt(m[1].replace(/,/g, '')) * 100n + BigInt(decimals.padEnd(2, '0'));
    if (kobo > BigInt(MAX_KOBO)) {
      return { ok: false, error: 'Amount is too large (maximum ' + NAIRA + '999,999,999,999.99).' };
    }
    return { ok: true, kobo: Number(kobo) };
  }

  /** integer kobo (number or BigInt) -> "N1,234.50" with the naira sign */
  function formatNaira(kobo) {
    var k = BigInt(kobo);
    return NAIRA + (k / 100n).toLocaleString('en-NG') + '.' + String(k % 100n).padStart(2, '0');
  }

  /** integer kobo -> "1234.50" (for putting back into an input) */
  function koboToPlain(kobo) {
    var k = BigInt(kobo);
    return String(k / 100n) + '.' + String(k % 100n).padStart(2, '0');
  }

  /* ---------------- Records ---------------- */
  function newId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') return global.crypto.randomUUID();
    return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  function emptyClearances() {
    var c = {};
    CLEARANCES.forEach(function (x) { c[x.key] = false; });
    return c;
  }

  /** A new record: all clearances Pending, no payment recorded. `fields` comes from validateEmployeeInput. */
  function createEmployee(fields) {
    return {
      id: newId(),
      name: fields.name,
      department: fields.department,
      exitType: fields.exitType,
      lastWorkingDay: fields.lastWorkingDay,
      clearances: emptyClearances(),
      pay: { amountKobo: null, payDate: null, paid: false },
      createdAt: Date.now()
    };
  }

  /**
   * Checks the add/edit form values. `badDate` is true when the browser reports a half-typed date.
   * Returns { errors: {field: message}, clean: {...trimmed values} }.
   */
  function validateEmployeeInput(values) {
    var errors = {};
    var name = String(values.name || '').trim().replace(/\s+/g, ' ');
    var department = String(values.department || '').trim().replace(/\s+/g, ' ');
    var exitType = values.exitType;
    var lwd = values.lastWorkingDay;

    if (!name) errors.name = 'Enter the employee\'s full name.';
    if (!department) errors.department = 'Enter a department.';
    if (EXIT_TYPES.indexOf(exitType) < 0) errors.exitType = 'Choose an exit type.';
    if (!lwd || values.badDate) errors.lastWorkingDay = 'Choose the last working day.';
    else if (!isValidISODate(lwd)) errors.lastWorkingDay = 'Enter a valid date between 1900 and 2100.';

    return { errors: errors, clean: { name: name, department: department, exitType: exitType, lastWorkingDay: lwd } };
  }

  /* ---------------- Clearance, status, overdue ---------------- */
  function clearedCount(e) {
    var n = 0;
    for (var i = 0; i < CLEARANCES.length; i++) if (e.clearances[CLEARANCES[i].key]) n++;
    return n;
  }

  function hasValidPayment(e) {
    return Number.isSafeInteger(e.pay.amountKobo) && e.pay.amountKobo >= 0 &&
      e.pay.amountKobo <= MAX_KOBO && isValidISODate(e.pay.payDate);
  }

  function isClosed(e) {
    return e.pay.paid === true && clearedCount(e) === CLEARANCES.length && hasValidPayment(e);
  }

  function getStatus(e) {
    if (isClosed(e)) return 'closed';
    var n = clearedCount(e);
    if (n === CLEARANCES.length) return 'ready';
    if (n === 0) return 'not-started';
    return 'in-progress';
  }

  /** Whole days past the last working day for OPEN cases; 0 otherwise. */
  function getOverdueDays(e, today) {
    if (isClosed(e) || !isValidISODate(e.lastWorkingDay)) return 0;
    var diff = dayNumber(today || todayISO()) - dayNumber(e.lastWorkingDay);
    return diff > 0 ? diff : 0;
  }

  /* ---------------- Mark Paid ---------------- */
  /**
   * What currently stops Mark Paid, given the SAVED record plus whatever is typed in the payment form.
   * Mark Paid only ever uses saved values, so typed-but-unsaved edits block it.
   *
   * A pay date may be scheduled in the future, but the payment cannot be marked paid until that day
   * (the browser's local today, or the `today` argument in tests) has arrived.
   *
   * Returns { dirty: boolean, blockers: [text, ...] }; Mark Paid is allowed only when blockers is empty.
   */
  function payControlState(e, amountText, dateText, today) {
    var now = today || todayISO();
    var parsed = parseNairaToKobo(amountText);
    var typedDate = dateText || null;
    var dirty = !parsed.ok || parsed.kobo !== e.pay.amountKobo || typedDate !== e.pay.payDate;
    var blockers = [];
    var n = clearedCount(e);
    if (n < CLEARANCES.length) blockers.push('all six clearances must be Done (' + n + ' of 6 now)');
    if (e.pay.amountKobo === null) blockers.push('save a final pay amount (' + NAIRA + '0.00 is allowed)');
    if (!isValidISODate(e.pay.payDate)) blockers.push('save a pay date');
    else if (isFutureDate(e.pay.payDate, now)) {
      blockers.push('the saved pay date (' + formatDate(e.pay.payDate) + ') is later than today, so Mark Paid unlocks on that date (scheduling ahead is fine)');
    }
    if (dirty) blockers.push('save your payment changes first');
    return { dirty: dirty, blockers: blockers };
  }

  global.Offboarding = global.Offboarding || {};
  global.Offboarding.rules = {
    NAIRA: NAIRA, PAY_NOTICE: PAY_NOTICE, MAX_KOBO: MAX_KOBO, EXIT_TYPES: EXIT_TYPES,
    CLEARANCES: CLEARANCES, STATUS_LABEL: STATUS_LABEL,
    todayISO: todayISO, isValidISODate: isValidISODate, dayNumber: dayNumber, formatDate: formatDate, isFutureDate: isFutureDate,
    parseNairaToKobo: parseNairaToKobo, formatNaira: formatNaira, koboToPlain: koboToPlain,
    newId: newId, emptyClearances: emptyClearances, createEmployee: createEmployee, validateEmployeeInput: validateEmployeeInput,
    clearedCount: clearedCount, hasValidPayment: hasValidPayment, isClosed: isClosed, getStatus: getStatus,
    getOverdueDays: getOverdueDays, payControlState: payControlState
  };
})(window);
