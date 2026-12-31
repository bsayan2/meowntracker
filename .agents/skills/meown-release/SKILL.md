---
name: meown-release
description: Review MeownTracker changes, run browser and iPhone regression checks, and optionally push and deploy to Firebase. Use for release checks or shipping, not ordinary feature work.
---

# MeownTracker release

Run review and tests by default. Push or deploy only when the current request explicitly authorizes those actions. Follow AGENTS.md and docs/setup-and-deploy.md.

1. Inspect status, upstream, unpushed commits and staged, unstaged and new files. Review the full outgoing diff for data isolation, balance effects, date boundaries, navigation and UI regressions. Preserve unrelated work and exclude local config, credentials, build output and screenshots.
2. Run npm run check. Use the relevant package.json Firestore and UI tests with the isolated demo project, Java 21+ and an installed Playwright browser. On Windows use npm.cmd and PLAYWRIGHT_CHANNEL=msedge when appropriate. Never seed production data.
3. Run npm run test:iphone-ui with Playwright WebKit installed and inspect .local/iphone screenshots. Exercise changed flows with synthetic data on desktop and touch-enabled WebKit at small and large iPhone sizes. Check screenshots, console errors, horizontal overflow, bottom navigation, safe areas, dialogs, input focus, editing and returning. Test empty and populated states, month rollover and long amounts when relevant. Identify emulation versus physical device coverage. Fix regressions within scope and repeat affected checks.
4. For authorized publishing, verify Git remote and branch, stage only intended files, inspect staged diff, commit, push without force and verify remote SHA. Verify public and built Firebase config project IDs agree with the intended project. Deploy Hosting with firebase deploy --only hosting --project PROJECT_ID. Review and test rules or index changes before a separately authorized database deployment.
5. Verify the live config, HTML and deployed asset identity and open the site in a browser. Report commit, project ID, URL, test coverage, remaining warnings and unverified sign-in or device checks. Keep review-only runs local.
