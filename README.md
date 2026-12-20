# Timesheet Pie Preview

Timesheet Pie is an offline-capable Progressive Web App (PWA) for
tracking rostered, worked and paid leave hours and preparing reports
for Woolworths, Centrelink and APM. It uses Australia/Perth time (AWST).

## Version status

- Production application: v1.1.2
- This repository: isolated preview
- Release candidate: v1.2.0-rc1 (Operation Holiday Pie)

## Features

- Check current totals and outstanding reports on the dashboard.
- Add, edit, confirm or delete shifts from the timesheet or monthly calendar.
- Record unpaid absences and paid leave.
- Preserve original roster information when editing shifts.
- Identify rostered and worked public holiday shifts independently
  of their shift status.
- View paid time in hours and minutes or decimal hours.
- Shifts over five hours default to a 30-minute unpaid meal break,
  which can be adjusted manually.
- Review past reports, mark them complete and see when changes
  require review.
- Use the system's light or dark theme.

Each date supports one shift. Shifts must start and finish on the
same day. Mixed worked and paid leave hours on a single date are
not currently supported.

## Shift statuses

| Status | Calendar colour |
| --- | --- |
| Rostered | Blue |
| Worked | Green |
| Absent (unpaid) | Red |
| Public holiday (paid leave) | Purple |
| Annual leave (paid) | Teal |
| Personal leave (paid) | Orange |

An additional purple marker identifies a shift flagged as a public
holiday. Public holiday paid leave automatically carries this
classification.

Public holiday dates are identified manually. The app does not
automatically determine statutory or substitute public holidays.

Paid leave contributes paid hours but does not count as actual
hours worked.

## Reporting periods

| Report | Period | Hours counted |
| --- | --- | --- |
| Woolworths | Monday to Sunday | Worked plus paid leave |
| Centrelink | Two Monday-to-Sunday weeks | Combined worked and paid leave hours, with separate breakdowns |
| APM | Thursday to Wednesday | Worked, paid leave and rostered |

### Woolworths

Reports distinguish ordinary worked hours, public holiday worked
hours and paid leave. Public holiday worked hours are included
once in the total.

The app records hours, not wages, penalty rates or monetary
entitlements.

### Centrelink

The Centrelink cycle uses 7 December 2026 as its fixed reporting
date reference. Each report covers the 14 days before its
reporting date.

Reports provide separate weekly and fortnightly combined paid
hours, together with breakdowns for actual worked hours and
applicable paid leave categories.

Combined paid hours are not necessarily the hours Centrelink
requires you to report. Confirm which paid leave categories
Centrelink requires before submitting your report.

### APM

Reports include worked hours, paid leave and projected rostered
hours. Each shift contributes its applicable hours only once.

## Report completion tracking

Marking a report complete records its status locally and does
not submit it to any external organisation.

Changes to daily reportable hours can trigger a review warning.
Woolworths reports also detect changes to the classification
of public holiday worked hours.

Restoring the original reportable hours and applicable public
holiday classification restores the previous completion status.

Changes between paid leave categories with identical reportable
hours do not independently trigger a review warning.

## Installation and offline use

1. Open the hosted app over HTTPS while online. For local
   development, serve the project directory with a static
   web server on localhost.
2. Let the first load finish so the service worker can cache
   the app.
3. To install, choose Install app or Add to Home Screen where
   available. You can also use the app in a browser tab.

Once caching succeeds, you can reopen the app, record shifts
and review reports offline.

The service worker serves cached files first and uses the
network for missing files.

New service worker installations request fresh application
assets rather than relying on existing HTTP-cached copies.
Older Timesheet Pie caches are removed on activation.

Reconnect to receive application updates.

## Local data, backup and restore

The browser stores shifts, report completion records and the
last backup export date in localStorage for this site.

There is no account or automatic sync between browsers or
devices.

**Clearing site data can erase your records.**

- Export: In Settings, select Export backup. Save the dated
  JSON file somewhere safe. It includes shifts, original
  rosters and report completion records.
- Restore: In Settings, select Restore from backup and choose
  the JSON file. The app validates it and shows record counts
  before asking for confirmation.

**Restoring replaces all existing shifts and completion records.**
Export a copy of your current data first.

### Upgrade compatibility

Version 1.2.0 retains the existing storage keys and supports
legacy version 1 backup files.

Backups containing paid leave or public holiday information
require Timesheet Pie v1.2.0 or later for full compatibility.

Export a fresh backup before upgrading a production installation.

## Project architecture

The app runs entirely in the browser with no build step,
external libraries or backend services.

| File | Role |
| --- | --- |
| index.html | Application screens and navigation |
| style.css | Responsive layout and light and dark themes |
| app.js | Vanilla JavaScript for the interface, calculations, storage and backups |
| manifest.json and icons/ | PWA installation settings and icons |
| sw.js | Versioned application caching and offline operation |
| AGENTS.md | Development workflow and safety requirements |

## Development and testing

Use isolated localhost ports or the separate preview
installation for testing. Do not use production personal
records as disposable test data.

Keep application and service worker versions synchronised.

Operation Holiday Pie development testing includes:

- Paid leave calculations and reporting.
- Public holiday rostering and confirmation.
- Report completion tracking.
- Original roster and manual meal break preservation.
- Legacy backup compatibility and invalid backup rejection.
- Offline operation and application upgrades.
- SHA256 verification of cached application assets.

Desktop development testing has passed. Release candidate
acceptance on iPhone remains required before production release.

Made with a generous helping of pie.
