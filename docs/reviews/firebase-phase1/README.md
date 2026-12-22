# Firebase foundation and mobile concept — local evidence

These screenshots show the **isolated Firebase emulator candidate**, not Production or a migrated member account. Original ministry branding is preserved. No ministry content or real member records were imported, so empty resource states are intentional. The previous homepage review images remain under `../homepage-phase1/` as historical development evidence.

- [390px mobile homepage](mobile-home-390.png)
- [360px mobile homepage](mobile-home-360.png)
- [Synthetic Citizen account](citizen-account-390.png)
- [Browser verification report](browser-report.json)

Captured using system Chromium through Playwright against the production-mode Next.js handler with CommonJS require(ESM) disabled and local self-signed HTTPS at `https://localhost:3443`, Auth emulator 9099 and Firestore emulator 8787; no hosted backend. Next.js's development indicator is disabled only in emulator mode so it cannot cover bottom navigation; build/runtime errors remain visible.

Browser checks covered registration, emulator email verification, sign-in, session persistence across refresh, cookie protection, logout and old-cookie rejection, Home return navigation, Bookshop/YouTube candidate routes, 360/390px layout, and zero browser requests outside loopback. Browser credentials use in-memory Firebase Auth persistence from initialization. The capture script used the preinstalled Playwright/system Chromium; it is separate from the repository's Vitest/CI tests.

See [the reproducible emulator commands and session limitations](../../FIREBASE_EMULATOR_FOUNDATION.md). Mock Google provider tests are not proof of actual Google OAuth or authorized domains. Android WebView and hosted sessions/rules are not yet verified. No APK, Production deployment, live Supabase data or permissions were modified in this phase.

The compact homepage remains a review candidate. No subsequent redesign phase or provider cutover is approved or enabled.

Automated local verification at this milestone: **488 Vitest regression tests** (including the existing PostgreSQL policy suites), **42 Auth/Firestore emulator tests**, TypeScript, full repository lint (zero errors; 29 existing warnings), production-mode build, and six hosted-route rejection checks. Browser assertions are reported separately above, not added to the automated test counts. CI and Preview evidence are recorded in tracking issue #3 after pushing the development branch.
