# Phase 1 — homepage concept for review

Status: implemented on the existing development branch; subsequent redesign phases are paused until this concept is reviewed. Advanced messaging and AI work are deprioritized.

## Presentations and navigation

- `/app` is the compact app home. `/` retains the public website presentation. Both use the same codebase, backend configuration and existing account routes.
- Installed PWA launches use `/app`; explicit manifest ID `/` preserves the old installation identity and root scope retains existing account/callback routes. Existing native/older standalone root launches enter `/app` through a presentation-only client redirect. Incoming query/hash URLs (including authentication/recovery) are preserved; `/?view=website` explicitly opens the website. Native package/configuration and the existing Android beta branch were not changed.
- Bookshop and YouTube Channels lead the content. The homepage contains membership actions, official announcements, Bible Studies, Teachings, Music, Eternal Wealth/Giving and at most two compact gathering entries. No hamburger menu, carousel or duplicate site/footer navigation in the app home.
- Four primary destinations: Home → `/app`; Library → existing `/public/books`; Gatherings → existing `/public/meetings`; Account → existing protected `/dashboard`. These destination pages retain their existing functionality; their redesign is outside this review. Authenticated Citizen features remain in their existing protected routes.
- `/app/channels` and `/app/music` provide small link lists sourced from existing active official media records, not invented channel URLs.

## Content and security

The app's read-only content client uses the existing public URL/key with session persistence disabled and never forwards member cookies or uses an admin key. Existing anonymous RLS determines visible content. No schema, policies, member records, account flows, private messaging or AI implementation was changed.

Feeds render dynamically, query in parallel, cap announcements/gatherings at two, preserve partial failure and use explicit unavailable/empty states. Upcoming or undated gatherings use actual published dates/times, preserving AM/PM/timezone text. No sample ministry notices, books, channels or schedules are shipped. Official logo asset bytes remain unchanged and the branding hash audit passes.

## Verification

- 425 automated tests pass, including the existing security/auth suites and 29 new presentation/public-content/entry tests.
- TypeScript, full lint and production build pass; 29 pre-existing lint warnings, zero errors.
- Headless Chromium against the production-mode build: 320/360/390/430 px, no horizontal overflow or browser exceptions; four bottom links with at least 44 px hit targets; featured entries above the fold; final footer clears the bottom bar after scrolling.
- Installed display-mode entry, explicit website opt-out, stable PWA manifest identity and guest Account → Sign In redirect tested; ordinary website stays at `/`. This is browser automation, not an installed Android-device/OAuth acceptance claim.
- Screenshots show the actual production-mode local render without backend credentials. Unavailable content states are intentional; no synthetic test records are shown. Vercel Preview/CI evidence for the pushed commit is recorded in issue #3.

## Screenshots

- [390 px mobile home](mobile-home-390.png)
- [360 px mobile home](mobile-home-360.png)
- [390 px lower area after a short scroll](mobile-home-390-lower.png)
- [Public website desktop reference](website-desktop-1440.png)
- [Browser measurements](browser-report.json)

Review focus: content order, Bookshop/YouTube prominence, density, branding and the four navigation labels. No subsequent redesign phase or Production rollout is authorized by this implementation.
