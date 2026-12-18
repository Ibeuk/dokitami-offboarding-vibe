/* Employee Offboarding Tracker - user interface.
 *
 * This file only deals with the page: state, rendering, events and the add/edit form.
 *   rules.js   business rules (money, status, overdue, Mark Paid conditions)
 *   storage.js reading and writing localStorage
 * Both are loaded before this file and reached through window.Offboarding.
 */
(function () {
  'use strict';

  var R = window.Offboarding.rules;
  var S = window.Offboarding.storage;

  var NAIRA = R.NAIRA;
  var CLEARANCES = R.CLEARANCES;
  var STATUS_LABEL = R.STATUS_LABEL;
  var STATUS_ICON = {
    'not-started': '\u25CB', // circle
    'in-progress': '\u25D0', // half circle
    'ready': '\u25CF',       // filled circle
    'closed': '\u2713'       // check
  };

  var clearedCount = R.clearedCount;
  var isClosed = R.isClosed;
  var getStatus = R.getStatus;
  var getOverdueDays = R.getOverdueDays;
  var payControlState = R.payControlState;
  var formatDate = R.formatDate;
  var formatNaira = R.formatNaira;

  /* ------------------------------------------------------------------ */
  /* State                                                               */
  /* ------------------------------------------------------------------ */
  var state = {
    employees: [],
    filters: { search: '', status: 'all', dept: 'all' },
    editingId: null,
    drafts: Object.create(null),    // id -> { amount, payDate } typed but not yet saved
    payErrors: Object.create(null), // id -> { amount?, payDate? }
    msgs: Object.create(null)       // id -> { text, kind }
  };

  function byId(id) {
    for (var i = 0; i < state.employees.length; i++) if (state.employees[i].id === id) return state.employees[i];
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* DOM helpers                                                         */
  /* ------------------------------------------------------------------ */
  function $(id) { return document.getElementById(id); }

  var banner = $('banner');
  var listEl = $('employee-list');
  var emptyEl = $('empty-state');
  var formEl = $('employee-form');
  var srStatus = $('sr-status');

  function el(tag, props) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v == null || v === false) return;
        if (k === 'class') node.className = v;
        else if (k === 'value' || k === 'disabled' || k === 'hidden') node[k] = v;
        else node.setAttribute(k, v === true ? '' : String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) appendKid(node, arguments[i]);
    return node;
  }

  function appendKid(node, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { appendKid(node, k); }); return; }
    node.appendChild(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }

  function icon(ch) { return el('span', { 'aria-hidden': 'true' }, ch); }

  function announce(text) {
    srStatus.textContent = '';
    window.setTimeout(function () { srStatus.textContent = text; }, 30);
  }

  function showBanner(text, kind) {
    $('banner-text').textContent = text;
    banner.dataset.kind = kind || 'info';
    banner.className = 'banner ' + (kind === 'save-error' ? 'banner-error' : 'banner-warn');
    banner.hidden = false;
  }

  function hideBanner() {
    banner.hidden = true;
    banner.dataset.kind = '';
  }

  /** Saves through storage.js; shows or clears the "could not save" banner. */
  function persist() {
    if (S.save(state.employees)) {
      if (banner.dataset.kind === 'save-error') hideBanner();
      return true;
    }
    showBanner('Your changes could not be saved in this browser (storage is full or blocked). They will be lost if you refresh.', 'save-error');
    return false;
  }

  function setMsg(id, text, kind) {
    var token = {};
    state.msgs[id] = { text: text, kind: kind || 'ok', token: token };
    window.setTimeout(function () {
      if (state.msgs[id] && state.msgs[id].token === token) {
        delete state.msgs[id];
        var node = listEl.querySelector('[data-id="' + CSS.escape(id) + '"] .pay-msg');
        if (node) { node.textContent = ''; node.className = 'pay-msg'; }
      }
    }, 6000);
    announce(text);
  }

  /* ------------------------------------------------------------------ */
  /* Rendering                                                           */
  /* ------------------------------------------------------------------ */
  var renderedDay = R.todayISO();

  function render(opts) {
    opts = opts || {};
    var focus = opts.focus ? { key: opts.focus, card: null } : currentFocus();
    renderedDay = R.todayISO();
    renderStats();
    renderDeptFilter();
    renderList();
    restoreFocus(focus, opts.focusCard);
  }

  function currentFocus() {
    var a = document.activeElement;
    if (a && listEl.contains(a)) {
      var card = a.closest('[data-id]');
      return { key: a.getAttribute('data-focus'), card: card ? card.dataset.id : null };
    }
    return null;
  }

  function restoreFocus(focus, forceCardId) {
    var target = null;
    if (forceCardId) {
      target = listEl.querySelector('[data-id="' + CSS.escape(forceCardId) + '"]');
    } else if (focus) {
      if (focus.key) target = listEl.querySelector('[data-focus="' + CSS.escape(focus.key) + '"]:not(:disabled)');
      if (!target && focus.card) target = listEl.querySelector('[data-id="' + CSS.escape(focus.card) + '"]');
    }
    if (target) target.focus({ preventScroll: !forceCardId });
  }

  function renderStats() {
    var total = state.employees.length;
    var cleared = 0, withAmount = 0;
    var sum = 0n, paid = 0n;
    state.employees.forEach(function (e) {
      if (clearedCount(e) === CLEARANCES.length) cleared++;
      if (e.pay.amountKobo !== null) {
        withAmount++;
        var k = BigInt(e.pay.amountKobo);
        sum += k;
        if (isClosed(e)) paid += k;
      }
    });
    $('stat-total').textContent = String(total);
    $('stat-cleared').textContent = String(cleared);
    $('stat-pay').textContent = formatNaira(sum);
    $('stat-pay-sub').textContent = total === 0
      ? 'No records yet'
      : formatNaira(paid) + ' paid \u00B7 ' + formatNaira(sum - paid) + ' not yet paid \u00B7 amount set on ' + withAmount + ' of ' + total;
  }

  function renderDeptFilter() {
    var seen = Object.create(null);
    state.employees.forEach(function (e) {
      var k = e.department.toLowerCase();
      if (!seen[k]) seen[k] = e.department;
    });
    var keys = Object.keys(seen).sort();
    if (state.filters.dept !== 'all' && !seen[state.filters.dept]) state.filters.dept = 'all';

    var select = $('f-dept');
    var signature = keys.map(function (k) { return k + '=' + seen[k]; }).join('|');
    if (select.dataset.signature !== signature) {
      select.textContent = '';
      select.appendChild(el('option', { value: 'all' }, 'All departments'));
      keys.forEach(function (k) { select.appendChild(el('option', { value: k }, seen[k])); });
      select.dataset.signature = signature;
    }
    select.value = state.filters.dept;
  }

  function visibleEmployees() {
    var q = state.filters.search.trim().toLowerCase();
    return state.employees.filter(function (e) {
      if (state.filters.status !== 'all' && getStatus(e) !== state.filters.status) return false;
      if (state.filters.dept !== 'all' && e.department.toLowerCase() !== state.filters.dept) return false;
      if (q && (e.name + ' ' + e.department + ' ' + e.exitType).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) {
      var ac = isClosed(a) ? 1 : 0, bc = isClosed(b) ? 1 : 0;
      if (ac !== bc) return ac - bc; // open cases first
      if (a.lastWorkingDay !== b.lastWorkingDay) return a.lastWorkingDay < b.lastWorkingDay ? -1 : 1;
      return a.createdAt - b.createdAt;
    });
  }

  function renderList() {
    var total = state.employees.length;
    var shown = visibleEmployees();
    listEl.textContent = '';
    shown.forEach(function (e) { listEl.appendChild(renderCard(e)); });

    $('result-count').textContent = total === 0 ? '' : 'Showing ' + shown.length + ' of ' + total + ' employee' + (total === 1 ? '' : 's') + '. Open cases are listed first, by last working day.';

    emptyEl.textContent = '';
    if (total === 0) {
      emptyEl.hidden = false;
      emptyEl.appendChild(el('p', { class: 'empty-title' }, 'No employees yet'));
      emptyEl.appendChild(el('p', null, 'Add the first exit using the form above. Records are saved in this browser.'));
    } else if (shown.length === 0) {
      emptyEl.hidden = false;
      emptyEl.appendChild(el('p', { class: 'empty-title' }, 'No employees match your search or filters'));
      emptyEl.appendChild(el('p', null, 'Try a different search, or clear the filters to see all ' + total + ' records.'));
    } else {
      emptyEl.hidden = true;
    }
  }

  function renderCard(e) {
    var status = getStatus(e);
    var closed = status === 'closed';
    var done = clearedCount(e);
    var overdue = getOverdueDays(e);

    var badges = el('div', { class: 'badges' },
      el('span', { class: 'badge badge-' + status }, icon(STATUS_ICON[status] + ' '), STATUS_LABEL[status]),
      overdue > 0 && el('span', { class: 'badge badge-overdue' }, icon('\u26A0 '), 'Overdue by ' + overdue + (overdue === 1 ? ' day' : ' days'))
    );

    var head = el('header', { class: 'card-head' },
      el('div', { class: 'card-title' },
        el('h3', { id: 'name-' + e.id }, e.name),
        el('p', { class: 'card-sub' }, e.department + ' \u00B7 ' + e.exitType)
      ),
      badges
    );

    var meta = el('dl', { class: 'meta' },
      el('div', null, el('dt', null, 'Last working day'), el('dd', null, formatDate(e.lastWorkingDay))),
      el('div', null, el('dt', null, 'Clearances'), el('dd', null, done + ' of ' + CLEARANCES.length + ' Done'))
    );

    var tiles = el('ul', { class: 'tiles' }, CLEARANCES.map(function (c) {
      var isDone = e.clearances[c.key] === true;
      return el('li', null,
        el('button', {
          type: 'button',
          class: 'tile ' + (isDone ? 'tile-done' : 'tile-pending'),
          'data-action': 'toggle',
          'data-key': c.key,
          'data-focus': e.id + ':toggle:' + c.key,
          disabled: closed,
          title: closed ? 'Reopen the case to change clearances' : 'Click to mark ' + c.label + ' as ' + (isDone ? 'Pending' : 'Done')
        },
          el('span', { class: 'tile-name' }, c.label),
          el('span', { class: 'tile-state' }, icon(isDone ? '\u2713 ' : '\u25CB '), isDone ? 'Done' : 'Pending')
        )
      );
    }));

    var clearanceBlock = el('fieldset', { class: 'clearances' },
      el('legend', null, 'Clearance checklist'),
      tiles
    );

    var actions = el('footer', { class: 'card-actions' },
      el('button', { type: 'button', class: 'btn btn-small btn-ghost', 'data-action': 'edit', 'data-focus': e.id + ':edit' }, 'Edit details'),
      el('button', { type: 'button', class: 'btn btn-small btn-danger', 'data-action': 'delete', 'data-focus': e.id + ':delete' }, 'Delete')
    );

    return el('article', { class: 'card card-' + status + (overdue > 0 ? ' card-overdue' : ''), 'data-id': e.id, tabindex: '-1', 'aria-labelledby': 'name-' + e.id },
      head, meta, clearanceBlock, renderPay(e, status), actions);
  }

  /** The line under the Mark Paid button: why it is locked, or that it is ready. */
  function applyPayHint(node, ctl) {
    var blocked = ctl.blockers.length > 0;
    node.textContent = blocked
      ? 'Mark Paid is not available yet: ' + ctl.blockers.join('; ') + '.'
      : 'Ready: Mark Paid will record this payment and close the case.';
    node.className = 'pay-hint' + (blocked ? ' pay-hint-blocked' : '');
  }

  function renderPay(e, status) {
    var id = e.id;
    var msg = state.msgs[id];
    var msgNode = el('p', { class: 'pay-msg' + (msg ? ' pay-msg-' + msg.kind : ''), role: 'status' }, msg ? msg.text : '');
    var notice = el('p', { class: 'notice notice-small' }, R.PAY_NOTICE);

    if (status === 'closed') {
      return el('section', { class: 'pay pay-closed', 'aria-label': 'Final pay' },
        el('h4', null, 'Final pay (NGN)'),
        el('p', { class: 'paid-line' }, icon('\u2713 '), 'Paid ' + formatNaira(e.pay.amountKobo) + ' on ' + formatDate(e.pay.payDate)),
        notice,
        msgNode,
        el('button', { type: 'button', class: 'btn btn-small btn-ghost', 'data-action': 'reopen', 'data-focus': id + ':reopen' }, 'Reopen case')
      );
    }

    var draft = state.drafts[id];
    var amountVal = draft ? draft.amount : (e.pay.amountKobo === null ? '' : R.koboToPlain(e.pay.amountKobo));
    var dateVal = draft ? draft.payDate : (e.pay.payDate || '');
    var errs = state.payErrors[id] || {};
    var ctl = payControlState(e, amountVal, dateVal);

    var saved;
    if (e.pay.amountKobo === null && !e.pay.payDate) {
      saved = 'Nothing saved yet. Amount is unset.';
    } else {
      saved = 'Saved: ' + (e.pay.amountKobo === null ? 'amount unset' : formatNaira(e.pay.amountKobo)) +
        ' \u00B7 ' + (e.pay.payDate ? 'pay date ' + formatDate(e.pay.payDate) + ' (scheduled; the case stays open until Mark Paid)' : 'no pay date');
    }

    var hint = el('p', { class: 'pay-hint' });
    applyPayHint(hint, ctl);

    var form = el('form', { class: 'pay-form', novalidate: true },
      el('div', { class: 'pay-fields' },
        el('div', { class: 'field' },
          el('label', { for: 'amt-' + id }, 'Final pay amount (NGN)'),
          el('div', { class: 'input-prefix' },
            el('span', { class: 'prefix', 'aria-hidden': 'true' }, NAIRA),
            el('input', {
              id: 'amt-' + id, name: 'amount', type: 'text', inputmode: 'decimal', autocomplete: 'off',
              placeholder: '0.00', value: amountVal, 'data-field': 'amount', 'data-focus': id + ':amount',
              'aria-describedby': 'amt-hint-' + id + ' amt-err-' + id,
              'aria-invalid': errs.amount ? 'true' : null
            })
          ),
          el('p', { class: 'hint', id: 'amt-hint-' + id }, 'Leave blank if not set yet. ' + NAIRA + '0.00 is valid.'),
          el('p', { class: 'error', id: 'amt-err-' + id }, errs.amount || '')
        ),
        el('div', { class: 'field' },
          el('label', { for: 'pd-' + id }, 'Pay date'),
          el('input', {
            id: 'pd-' + id, name: 'payDate', type: 'date', min: '1900-01-01', max: '2100-12-31', value: dateVal,
            'data-field': 'payDate', 'data-focus': id + ':payDate',
            'aria-describedby': 'pd-err-' + id, 'aria-invalid': errs.payDate ? 'true' : null
          }),
          el('p', { class: 'error', id: 'pd-err-' + id }, errs.payDate || '')
        )
      ),
      el('div', { class: 'pay-buttons' },
        el('button', { type: 'submit', class: 'btn btn-primary', 'data-focus': id + ':save' }, 'Save payment'),
        el('button', { type: 'button', class: 'btn btn-dark', 'data-action': 'mark-paid', 'data-focus': id + ':mark', disabled: ctl.blockers.length > 0 }, 'Mark Paid'),
        el('span', { class: 'save-state' }, ctl.dirty ? 'Unsaved changes' : '')
      ),
      hint
    );

    return el('section', { class: 'pay', 'aria-label': 'Final pay' },
      el('h4', null, 'Final pay (NGN)'),
      el('p', { class: 'saved-line' }, saved),
      form,
      notice,
      msgNode
    );
  }

  /* ------------------------------------------------------------------ */
  /* Card events (delegated)                                             */
  /* ------------------------------------------------------------------ */
  listEl.addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-action]');
    if (!btn || btn.disabled) return;
    var card = btn.closest('[data-id]');
    if (!card) return;
    var id = card.dataset.id;
    var e = byId(id);
    if (!e) return;

    switch (btn.dataset.action) {
      case 'toggle': {
        if (isClosed(e)) return;
        var key = btn.dataset.key;
        if (!Object.prototype.hasOwnProperty.call(e.clearances, key)) return;
        e.clearances[key] = !e.clearances[key];
        delete state.msgs[id];
        persist();
        var label = CLEARANCES.filter(function (c) { return c.key === key; })[0].label;
        announce(label + ' marked ' + (e.clearances[key] ? 'Done' : 'Pending') + ' for ' + e.name + '. Status: ' + STATUS_LABEL[getStatus(e)] + '.');
        render();
        break;
      }
      case 'mark-paid': {
        var form = card.querySelector('.pay-form');
        if (isClosed(e) || !form) return;
        // Re-check every rule at click time; the disabled state alone is never trusted.
        var ctl = payControlState(e, form.elements.amount.value, form.elements.payDate.value);
        if (ctl.blockers.length) {
          setMsg(id, 'Cannot mark paid yet: ' + ctl.blockers.join('; ') + '.', 'error');
          render();
          return;
        }
        e.pay.paid = true;
        delete state.drafts[id];
        delete state.payErrors[id];
        persist();
        setMsg(id, 'Marked as paid. This case is now Closed.', 'ok');
        render({ focusCard: id });
        break;
      }
      case 'reopen': {
        if (!window.confirm('Reopen this case? It will no longer be Closed, and you can edit clearances and payment again.')) return;
        e.pay.paid = false;
        persist();
        setMsg(id, 'Case reopened. Mark Paid is needed again to close it.', 'ok');
        render({ focusCard: id });
        break;
      }
      case 'edit':
        startEdit(e);
        break;
      case 'delete': {
        if (!window.confirm('Delete the record for ' + e.name + '? This cannot be undone.')) return;
        state.employees = state.employees.filter(function (x) { return x.id !== id; });
        delete state.drafts[id]; delete state.payErrors[id]; delete state.msgs[id];
        if (state.editingId === id) endEdit();
        persist();
        announce('Deleted the record for ' + e.name + '.');
        render();
        break;
      }
    }
  });

  // Keep what the user typed in a payment form, and keep Mark Paid honest while they type.
  listEl.addEventListener('input', function (ev) {
    var input = ev.target.closest('input[data-field]');
    if (!input) return;
    var card = input.closest('[data-id]');
    var e = card && byId(card.dataset.id);
    if (!e) return;
    var form = input.form;
    var id = e.id;
    state.drafts[id] = { amount: form.elements.amount.value, payDate: form.elements.payDate.value };

    var errs = state.payErrors[id];
    if (errs && errs[input.dataset.field]) {
      delete errs[input.dataset.field];
      input.removeAttribute('aria-invalid');
      var errNode = input.closest('.field').querySelector('.error');
      if (errNode) errNode.textContent = '';
    }

    var ctl = payControlState(e, form.elements.amount.value, form.elements.payDate.value);
    form.querySelector('[data-action="mark-paid"]').disabled = ctl.blockers.length > 0;
    form.querySelector('.save-state').textContent = ctl.dirty ? 'Unsaved changes' : '';
    applyPayHint(form.querySelector('.pay-hint'), ctl);
  });

  listEl.addEventListener('submit', function (ev) {
    var form = ev.target.closest('form.pay-form');
    if (!form) return;
    ev.preventDefault();
    var card = form.closest('[data-id]');
    var e = card && byId(card.dataset.id);
    if (!e || isClosed(e)) return;
    var id = e.id;

    var amountInput = form.elements.amount;
    var dateInput = form.elements.payDate;
    var parsed = R.parseNairaToKobo(amountInput.value);
    var errors = {};
    if (!parsed.ok) errors.amount = parsed.error;
    if (dateInput.validity.badInput || (dateInput.value && !R.isValidISODate(dateInput.value))) {
      errors.payDate = 'Enter a valid pay date.';
    }

    if (errors.amount || errors.payDate) {
      state.drafts[id] = { amount: amountInput.value, payDate: dateInput.value };
      state.payErrors[id] = errors;
      delete state.msgs[id];
      render({ focus: id + (errors.amount ? ':amount' : ':payDate') });
      return;
    }

    e.pay.amountKobo = parsed.kobo;
    e.pay.payDate = dateInput.value || null;
    delete state.drafts[id];
    delete state.payErrors[id];
    persist();
    setMsg(id, 'Payment details saved. The case stays open until you select Mark Paid.', 'ok');
    render({ focus: id + ':save' });
  });

  /* ------------------------------------------------------------------ */
  /* Add / edit employee form                                            */
  /* ------------------------------------------------------------------ */
  var fields = {
    name: $('f-name'),
    department: $('f-department'),
    exitType: $('f-exitType'),
    lastWorkingDay: $('f-lastWorkingDay')
  };

  function showFormErrors(errors) {
    Object.keys(fields).forEach(function (k) {
      var msg = errors[k] || '';
      $('err-' + k).textContent = msg;
      if (msg) fields[k].setAttribute('aria-invalid', 'true'); else fields[k].removeAttribute('aria-invalid');
    });
  }

  function setFormStatus(text, kind) {
    var node = $('form-status');
    node.textContent = text;
    node.className = 'form-status' + (kind ? ' form-status-' + kind : '');
  }

  formEl.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var result = R.validateEmployeeInput({
      name: fields.name.value,
      department: fields.department.value,
      exitType: fields.exitType.value,
      lastWorkingDay: fields.lastWorkingDay.value,
      badDate: fields.lastWorkingDay.validity.badInput
    });
    showFormErrors(result.errors);
    var firstBad = Object.keys(fields).filter(function (k) { return result.errors[k]; })[0];
    if (firstBad) {
      setFormStatus('Please fix the highlighted fields.', 'error');
      fields[firstBad].focus();
      return;
    }

    var clean = result.clean;
    if (state.editingId) {
      var existing = byId(state.editingId);
      if (!existing) {
        endEdit();
        setFormStatus('That record no longer exists, so nothing was changed.', 'error');
        render();
        return;
      }
      // Only these four fields are touched; clearances and payment are left exactly as they were.
      existing.name = clean.name;
      existing.department = clean.department;
      existing.exitType = clean.exitType;
      existing.lastWorkingDay = clean.lastWorkingDay;
      persist();
      endEdit();
      setFormStatus('Updated ' + clean.name + '. Clearances and payment details were kept.', 'ok');
      announce('Updated ' + clean.name + '.');
      render();
      return;
    }

    var rec = R.createEmployee(clean);
    state.employees.push(rec);
    persist();
    formEl.reset();
    showFormErrors({});
    var hidden = visibleEmployees().indexOf(rec) < 0;
    setFormStatus('Added ' + rec.name + '.' + (hidden ? ' They are hidden by the current search or filters; use Clear filters to see them.' : ''), 'ok');
    announce('Added ' + rec.name + '.');
    render();
  });

  function startEdit(e) {
    state.editingId = e.id;
    fields.name.value = e.name;
    fields.department.value = e.department;
    fields.exitType.value = e.exitType;
    fields.lastWorkingDay.value = e.lastWorkingDay;
    showFormErrors({});
    setFormStatus('', '');
    $('form-heading').textContent = 'Edit employee';
    $('form-submit').textContent = 'Save changes';
    $('form-cancel').hidden = false;
    var note = $('edit-note');
    note.hidden = false;
    note.textContent = 'Editing ' + e.name + '. Clearances and payment details are kept as they are.';
    $('form-panel').classList.add('is-editing');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('form-panel').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    fields.name.focus({ preventScroll: true });
  }

  function endEdit() {
    state.editingId = null;
    formEl.reset();
    showFormErrors({});
    $('form-heading').textContent = 'Add employee';
    $('form-submit').textContent = 'Add employee';
    $('form-cancel').hidden = true;
    $('edit-note').hidden = true;
    $('form-panel').classList.remove('is-editing');
  }

  $('form-cancel').addEventListener('click', function () {
    endEdit();
    setFormStatus('Edit cancelled. No changes were made.', '');
  });

  /* ------------------------------------------------------------------ */
  /* Search and filters                                                  */
  /* ------------------------------------------------------------------ */
  $('f-search').addEventListener('input', function (ev) {
    state.filters.search = ev.target.value;
    renderList();
  });
  $('f-status').addEventListener('change', function (ev) {
    state.filters.status = ev.target.value;
    renderList();
  });
  $('f-dept').addEventListener('change', function (ev) {
    state.filters.dept = ev.target.value;
    renderList();
  });
  $('clear-filters').addEventListener('click', function () {
    state.filters = { search: '', status: 'all', dept: 'all' };
    $('f-search').value = '';
    $('f-status').value = 'all';
    render();
  });

  $('banner-dismiss').addEventListener('click', hideBanner);

  /* ------------------------------------------------------------------ */
  /* Start-up and keeping the view fresh                                 */
  /* ------------------------------------------------------------------ */
  var loaded = S.load();
  state.employees = loaded.employees;
  if (loaded.notice) showBanner(loaded.notice, 'load-notice');
  render();

  // Another tab changed the data: pick it up.
  window.addEventListener('storage', function (ev) {
    if (ev.key !== S.KEY && ev.key !== null) return;
    state.employees = S.load().employees;
    if (state.editingId && !byId(state.editingId)) endEdit();
    render();
  });

  // Overdue flags and the Mark Paid "pay date has arrived" rule both depend on today's date,
  // so re-render when the calendar day rolls over (checked every minute and when the tab is shown again).
  function refreshIfNewDay() { if (R.todayISO() !== renderedDay) render(); }
  window.setInterval(refreshIfNewDay, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshIfNewDay(); });
})();
