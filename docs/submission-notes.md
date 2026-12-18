# DOKITAMI Vibe / Claude Coding Assessment: Submission Notes

## Summary

A mini employee offboarding tracker built as a static web app (plain HTML, CSS and JavaScript; no build step, no backend). It tracks each exit through six independent clearances, calculates status automatically, records final pay in NGN (₦) stored as integer kobo, and closes a case only when the user selects **Mark Paid**. Records are saved in the browser's localStorage.

## Links

- Live demo: https://dokitami-offboarding-vibe.netlify.app/ (Netlify, free plan). It deploys automatically from the `main` branch of the GitHub repository with no build step. The publish directory is the repository root, so `README.md` and `docs/` are also served. Netlify adds a small HTML comment and a script tag to the served `index.html`; the other app files are byte-identical to the commit.
- Public GitHub repository: https://github.com/Ibeuk/dokitami-offboarding-vibe
- Release with the source ZIP: https://github.com/Ibeuk/dokitami-offboarding-vibe/releases/tag/v1.0.0
- Verified source commit: `0ab8a32803cac1c5e1aec7efc3a8f3afd8957a5e` (the app and README as tested). Later commits only change documentation (README wording and these notes); the app files are unchanged.
- Evaluator access: the repository, the release and the ZIP download are public, so no login or invitation is needed.

## Timing

- Start time: ____________
- Finish time: ____________

## Who did what

**Your actions**
- Created a new, empty project folder and opened it in VS Code.
- Wrote the three prompts below, setting the stack, the six required features, the status and closing rules, the NGN/kobo rules and the exact payment notice.
- Asked for a pre-submission review and named the Mark Paid future-date issue.
- Asked for the packaging, the repository, and these notes, then for the Netlify deployment and the GitHub publishing.
- Approved the Netlify and GitHub browser sign-ins, and confirmed the GitHub account (Ibeuk) that owns the repository.
- Authorized making the repository public and linking the Netlify project to it, and approved the GitHub access request that Netlify showed.
- Manual testing or review by you: ____________ (fill in, or delete this line)

**Claude Code's actions**
- Gave a brief plan, then wrote `index.html`, `styles.css` and `app.js` and ran the app on a local server.
- Tested it by driving a real headless Microsoft Edge with a script, using fictional data only.
- Found and fixed a "Cancel edit" button that was visible in Add mode.
- Reproduced the future-pay-date bug, fixed it, and split `app.js` into `rules.js`, `storage.js` and `app.js`.
- Wrote the README, built the ZIP, extracted it to a fresh folder and ran the browser checks on the extracted copy.
- Deployed a clean export of commit `0ab8a32` (the five app files, no build step) to a new Netlify project on your free team, after you approved the sign-in. It then ran 19 checks against the live URL in a fresh browser profile.
- Published to the GitHub account you confirmed: created the private repository, pushed the verified commit with its history, added the links to the README, added these notes under `docs/`, and attached the source ZIP to release `v1.0.0`.
- Scanned the exact repository (every file, the full history, the release notes and the ZIP) for credentials and personal data, found none, and then made the repository public.
- Linked the existing Netlify project to the repository (production branch `main`, no build command, publish directory is the repository root), so a push to `main` now deploys the site.
- Disclosure: the verified commit was first made and pushed to a private repository under another GitHub login that was already on the machine (`paulobreba27`). That repository was left untouched, is still private, and is not part of this submission. The first commit in the history is authored by that login's noreply address.

## The three key Claude prompts (verbatim, in order)

These are the three task prompts from the Claude Code session that built, reviewed and packaged the app.

### Prompt 1: build

```text
Build a Mini Employee Offboarding Tracker from scratch for the DOKITAMI Vibe / Claude Coding assessment. I created a new, empty project folder and opened it in VS Code. Use this folder as the project root. Give me a brief implementation plan, then build immediately.

Create index.html, styles.css, and app.js using plain HTML, CSS, and JavaScript. Use localStorage so data survives a refresh. Build these six features first:

1. Add an employee with name, department, exit type, and last working day. Exit types are Resignation, Termination, End of Contract, and Other.
2. Give each employee six independent Done/Pending clearance items: Handover, Manager, IT, Admin, Finance, and HR.
3. Calculate the status automatically. Zero completed items means Not Started. One to five means In Progress. Six means Ready for Final Pay. Use this assumption for the closing rule: the case becomes Closed only when the user selects Mark Paid after all six clearances are done and a valid payment amount and date are saved. A scheduled pay date alone must never close the case.
4. Record final pay in NGN and display it with ₦. Treat a blank amount as unset and ₦0.00 as valid. Reject negative amounts and inputs with more than two decimal places. Store and sum amounts in integer kobo. Display this exact notice: “Final pay will be paid when salaries are paid, except where stated otherwise by Management.”
5. Show total exits, fully cleared count, and total final pay across all records. Provide status and department filters for the employee list.
6. Start with an empty dashboard. Save employee records, clearances, and payment updates so they survive a page refresh.

Use clear labels, yellow accents on editable inputs, readable status labels, and a layout that works on mobile. Once the six required features work, add search, employee editing that preserves clearance and payment details, and an overdue flag for open cases whose last working day has passed.

Run the app locally. If you have browser access, verify that you can add an employee, update a clearance, enter ₦0.00, mark a fully cleared employee as paid, and refresh without losing the record. Use fictional data for testing. Return the files created, exact run command, local URL, and checks actually performed. Keep this build local.

If you cannot write directly to my VS Code folder, return the complete contents of all three files so I can save them there.
```

(The message that carried this prompt also began with the single word "hello".)

### Prompt 2: pre-submission review and payment fix

```text
Do a focused pre-submission review of the existing tracker in this folder.

1. Reproduce the issue where Mark Paid accepts a future pay date. Keep future dates valid for scheduling, but prevent Mark Paid while the saved pay date is later than today in the browser's local calendar. Show a clear explanation near the button. Test yesterday, today, and tomorrow. Confirm that a fully cleared employee with ₦0.00 and a pay date of today can still be marked paid.
2. Review app.js for readability. If business rules, storage, and UI rendering can be separated cleanly, split them into a small number of clearly named files. Keep the static setup and existing behavior. Avoid unrelated redesigns or features.
3. Rerun the existing browser checks after the changes. Keep the regression checks for the Cancel edit bug. Report the changed files, the final test count, and any checks you could not run. Give me a short before-and-after explanation of the payment fix that I can reproduce myself.

Keep this step local. Do not publish yet.
```

### Prompt 3: packaging and handoff

```text
Package the completed DOKITAMI Vibe / Claude Coding assessment from the current folder. The build and payment fix already passed local testing. Leave the app behavior as tested.

1. Create a concise README with a description, the two-line local run instructions, and the main status and payment rules. Note that this static app stores records in the current browser using localStorage. Use NGN (₦) throughout.
2. Prepare a clean submission ZIP with index.html, styles.css, rules.js, storage.js, app.js, and README.md. Extract it to a fresh temporary folder and verify that the packaged app starts with an empty dashboard. Keep credentials, personal paths, test browser profiles, and transcripts out of both the ZIP and the repo.
3. Use the authenticated GitHub connection available in this workspace to commit and push the app and README. If there is no assessment repository yet, create a new private repository named dokitami-offboarding-vibe. If a remote already exists, verify that it belongs to this assessment before pushing. Tell me how the evaluator can access the private repo.
4. If an authenticated free Cloudflare Pages or Netlify connection is available, deploy this static app to a new project with no build command. Open the deployed URL in a fresh browser context and verify that it loads, shows the empty dashboard, and displays ₦ correctly. If GitHub or free hosting is unavailable in Claude Code, report the exact blocker and keep the verified ZIP ready. My Antigravity has the connected accounts, so give me the commit and deployment handoff details.
5. Draft the assessment submission notes for me to review. Include the 3 key Claude prompts verbatim and in order, a 5–10-line debugging account using the real future-payment bug and retest, and 5 lines on what I would add with another hour. Describe my actions and Claude's actions accurately. Leave any unknown start or finish times blank. Keep these notes separate from the repo.

Return the verified GitHub URL, commit hash, live URL if deployed, exact ZIP path, and the final submission notes. Give me the status of each deliverable.
```

## Debugging account: the future-payment bug

1. **Symptom.** In the first build, Mark Paid could close a case whose saved pay date was in the future. Claude had allowed this on purpose, because the brief only asked for "a valid payment amount and date", and listed it as an open decision in its summary. I then asked for it to be reproduced and blocked.
2. **Reproduce.** A script drove the real app in headless Edge: a fully cleared employee, ₦0.00, and a pay date of yesterday, today and tomorrow. With tomorrow's date, Mark Paid was enabled and one click showed **Closed** (2 of 4 checks passed).
3. **Cause.** The Mark Paid conditions only checked that an amount existed and that the date was a valid calendar date. Nothing compared the date with today.
4. **Fix.** A new rule in `rules.js`: a saved pay date later than today (the browser's local calendar day, compared as whole days) blocks Mark Paid and shows an explanation under the button. Future dates can still be saved to schedule a payment. The click handler re-checks the rule, so forcing the button on does not work, and typing a date without saving does not unlock it.
5. **Retest.** The same script passed 4 of 4. Yesterday and today still close, including ₦0.00 with a pay date of today. The full browser suite passed 113 of 113 (74 before), including boundary dates, two timezones where the local date differs from UTC, and a calendar roll-over.
6. **Do the tests catch it?** Two deliberately broken copies failed as they should: with the blocker removed 7 checks failed, and with "today" computed in UTC 2 timezone checks failed.
7. **Related find.** Screenshots, not assertions, revealed a visible "Cancel edit" button in Add mode after 69 of 69 checks had passed (a button style overrode the `hidden` attribute). It was fixed and the visibility regression checks were kept.

## What I would add with another hour

1. Export and import of records (JSON or CSV), because localStorage is tied to one browser and can be cleared.
2. An owner and completion date for each clearance item, with a simple history of who changed what.
3. The scripted browser checks added to the repository (for example Playwright with `npm test`), so a reviewer can run them.
4. A keyboard-only and screen-reader pass, plus a printable clearance summary for each employee.
5. Shared storage behind a small API, so HR, IT and Finance see the same records, with roles.
