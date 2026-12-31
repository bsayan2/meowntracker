# Source layout

MeownTracker follows a feature-first structure, adapted from the [Bulletproof React project structure guide](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md). Keep code used by one feature with that feature. Move code into `shared` only when multiple features use it.

```text
src/
  app/                 App shell, navigation, authentication and sync orchestration
  features/
    access/            Google identity gate, installation policy, administration and read-only view
    accounts/          Account screens and defaults
    analytics/         Analytics screen
    home/              Home screen and its styles
    schedules/         Schedule screen, API, recurrence, processing, hook and tests
    settings/          Settings screen and styles
    transactions/      Transaction screens, calculator and styles
  shared/
    firebase/          Firebase initialization, shared adapters and queries
    finance/           Ledger rules and the finance provider
    models/            Types and defaults used by multiple features
    formatMoney.ts     Shared money display
  styles/              App-wide styles
  main.tsx             Entry point
```

The installer in scripts/setup.mjs initializes ownership outside the web client. scripts/preview.mjs serves the built files on loopback for first login. The access gate owns authentication and can render a read-only transaction view. Firestore rules enforce authorization independently.

The app layer composes features. For example, `HomeScreen` reports the selected transaction to `app/App.tsx`, which opens `TransactionDetailScreen`. Home does not import the transactions feature directly.

Firestore document paths and query constraints live in `shared/firebase/queries.ts`. The schedule feature uses those queries through `features/schedules/api.ts` and `scheduleProcessor.ts`. `recurrence.ts` contains date rules. `useScheduleController.ts` connects schedule actions to the screen.

Spending events are independent of categories. `shared/models/event.ts` defines the model; `shared/firebase/events.ts` persists events under `users/{uid}/events`; `EventsProvider` shares their server snapshots between Settings and transaction forms. Closing an event removes it from new expense selections, while existing transactions retain their link. Historical edits can keep a closed event, but a new allocation must target an open event. The ledger adapter checks the event inside the same Firestore transaction as the balance updates, so a concurrent close is respected.

Transactions optionally store `eventId` and `eventAmount`. Despite its shorter name, `eventAmount` is integer paise, like `amountMinor`. A chosen event with no explicit amount defaults to the full expense. Partial allocations must be positive integers no larger than the expense; income and transfers cannot be allocated. Event amounts do not alter account debits. `shared/finance/events.ts` derives event totals from current expense allocations, so edits, deletions, and reassignment update totals without a second aggregate balance. No migration is needed for transactions without event fields.

JSON backups include event definitions and transaction allocations. CSV exports include event ID, name, and allocated rupees. Reset clears events alongside the ledger, schedules, and preferences.

Import direction is `shared → features → app`: shared code never imports a feature or the app, and cross-feature composition normally lives in the app layer. Import files directly; avoid barrel files and empty template folders. Add a feature subfolder only when its files warrant one.

## Analytics

`features/analytics/analytics.ts` derives reports from the existing ledger without storing aggregate balances. Date ranges use local calendar days and include the entire final day. Monthly and yearly comparisons use the same elapsed days in the preceding calendar period; other ranges compare the preceding span. Budget-cycle anchors clamp to the final day of short months.

Analytics excludes generated balance adjustments from income, spending, comparisons, and budget pacing, and reports their signed net separately. Investment transfers show contributions and withdrawals; portfolio value is the current value across active investment accounts, independent of historical filters. The single budget preference applies to the entire ledger, independently of report filters.

Event reports default to full history and include closed events. All event spending, charts, comparisons, and breakdowns use `eventAmount ?? amountMinor`; transaction rows also show the full expense. Selecting a breakdown or chart period filters the report's transaction list. The app opens transaction details while preserving the mounted report and its filters.

Run `node scripts/test-analytics-ui.mjs` for an isolated, in-memory desktop/mobile browser check; no Firebase credentials or emulator are needed. Install Playwright Chromium first, or set `PLAYWRIGHT_CHANNEL` to an installed supported browser. The check covers closed-event selection, partial allocations, drill-down, custom dates, and mobile overflow; screenshots go to `.local/analytics-ui-checks`.

The analytics layout follows the supplied Stitch overview and event reports, using scoped CSS and the app's existing category assets. Desktop places the chart beside the spending breakdown; mobile displays five chart periods at a time with previous/next navigation and retains a full keyboard-accessible period list. The About dialog uses MUI focus management and closes with Escape. Budget details expand independently of the selected report filters. Stitch's static example data and inline scripts are not used by the app.
