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

Import direction is `shared → features → app`: shared code never imports a feature or the app, and features do not import each other. Import files directly; avoid barrel files and empty template folders. Add a feature subfolder only when its files warrant one.
