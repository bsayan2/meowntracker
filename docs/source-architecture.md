# Source layout

MeownTracker follows a feature-first structure, adapted from the [Bulletproof React project structure guide](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md). Keep code used by one feature with that feature. Move code into `shared` only when multiple features use it.

```text
src/
  app/                 App shell, navigation, authentication and sync orchestration
  features/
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

The app layer composes features. For example, `HomeScreen` reports the selected transaction to `app/App.tsx`, which opens `TransactionDetailScreen`. Home does not import the transactions feature directly.

Firestore document paths and query constraints live in `shared/firebase/queries.ts`. The schedule feature uses those queries through `features/schedules/api.ts` and `scheduleProcessor.ts`. `recurrence.ts` contains date rules. `useScheduleController.ts` connects schedule actions to the screen.

Spending events are independent of categories. `shared/models/event.ts` defines the model; `shared/firebase/events.ts` persists events under `users/{uid}/events`; `EventsProvider` shares their server snapshots between Settings and transaction forms. Closing an event removes it from new expense selections, while existing transactions retain their link. Historical edits can keep a closed event, but a new allocation must target an open event. The ledger adapter checks the event inside the same Firestore transaction as the balance updates, so a concurrent close is respected.

Transactions optionally store `eventId` and `eventAmount`. Despite its shorter name, `eventAmount` is integer paise, like `amountMinor`. A chosen event with no explicit amount defaults to the full expense. Partial allocations must be positive integers no larger than the expense; income and transfers cannot be allocated. Event amounts do not alter account debits. `shared/finance/events.ts` derives event totals from current expense allocations, so edits, deletions, and reassignment update totals without a second aggregate balance. No migration is needed for transactions without event fields.

JSON backups include event definitions and transaction allocations. CSV exports include event ID, name, and allocated rupees. Reset clears events alongside the ledger, schedules, and preferences.

Import direction is `shared → features → app`: shared code never imports a feature or the app, and features do not import each other. Import files directly; avoid barrel files and empty template folders. Add a feature subfolder only when its files warrant one.
