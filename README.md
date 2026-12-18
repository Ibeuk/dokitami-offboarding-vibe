# Mini Employee Offboarding Tracker

A small static web app for tracking employee exits. Add an employee, work through six independent clearance items, record final pay in Nigerian naira (NGN, ₦), and close the case when it has been paid. Plain HTML, CSS and JavaScript: no build step, no dependencies, no backend.

## Links

- Live demo: https://dokitami-offboarding-vibe.netlify.app/
- Source code (private GitHub repository): https://github.com/Ibeuk/dokitami-offboarding-vibe
- Release with the source ZIP: https://github.com/Ibeuk/dokitami-offboarding-vibe/releases/tag/v1.0.0
- Submission notes: `docs/submission-notes.md` in the GitHub repository (not part of the ZIP)

The repository is private, so it is visible only to people the owner invites as collaborators.

## Run locally

Run this from the folder that contains `index.html`, then open http://localhost:8080:

```
python -m http.server 8080
```

## Where data is stored

Records are saved in the **current browser's `localStorage`** (key `dokitami.offboarding.v1`). They survive a page refresh, but they are tied to one browser and one address: a different browser, device, port or a cleared site-data setting starts with an empty dashboard. There is no server and no sync. Amounts are stored as integer kobo.

## Status rules

Status is always calculated from the record, never typed in.

| Clearances Done (of 6: Handover, Manager, IT, Admin, Finance, HR) | Status |
|---|---|
| 0 | Not Started |
| 1 to 5 | In Progress |
| 6 | Ready for Final Pay |
| 6, plus a saved amount and saved pay date, plus **Mark Paid** selected | Closed |

- A pay date on its own never closes a case. Only **Mark Paid** does.
- A Closed case locks its clearances and payment; **Reopen case** unlocks them.
- **Overdue** flag: an open (not Closed) case whose last working day is before today.
- Editing an employee changes only name, department, exit type and last working day. Clearances and payment details are kept.

## Final pay rules (NGN, ₦)

- Enter the amount in naira. It is stored and totalled in integer kobo and shown as, for example, ₦1,234.50.
- A blank amount means "not set". ₦0.00 is a valid amount.
- Negative amounts and amounts with more than two decimal places are rejected.
- Notice shown with every payment: *Final pay will be paid when salaries are paid, except where stated otherwise by Management.*
- **Mark Paid** is available only when all six clearances are Done, an amount and a pay date are **saved**, and the saved pay date is **today or earlier** in the browser's local calendar. A future pay date can be saved to schedule a payment, but the case cannot be marked paid until that day arrives.

## Dashboard

Total exits, fully cleared count (all six Done) and total final pay (₦) always cover every record. The list can be searched and filtered by status and department; open cases are listed first, by last working day.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure |
| `styles.css` | Styling (responsive; yellow accents on editable fields) |
| `rules.js` | Business rules: money, status, overdue, Mark Paid conditions (no DOM, no storage) |
| `storage.js` | Reading and writing `localStorage` |
| `app.js` | User interface: rendering and events |

The scripts are plain `<script>` tags loaded in the order `rules.js`, `storage.js`, `app.js`. The app was checked with scripted browser tests (not included in this package).
