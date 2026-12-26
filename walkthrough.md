# BGT Community Hub Upgrade Walkthrough

## Changes Completed
- **Christmas Festival Mode**: Added falling snow overlay, frosted snow-cap top borders along the navigation bar and hero cards, and toggleable seasonal controls on desktop and mobile.
- **Shareable Deep Links**: Implemented hash-based routing (`#/`, `#/projects`, `#/vote`, `#/rank`, `#/eval`, `#/donate`, `#/dev`, `#/gacha`) compatible with GitHub Pages and Discord OAuth redirects, plus one-click Copy Link actions in the top navigation and evaluation page.
- **Single Music Configuration**: Added `src/lib/musicConfig.ts` to centralize background music tracks, SFX paths, and horror image paths with automatic Web Audio chime fallbacks until custom MP3 files are added under `images/`.
- **Custom Profile Card Backgrounds**: Added gradient presets, safe `https://` image URL support, and validated raster file uploads with live preview and contrast overlay on the home profile card.
- **Chara/Undertale-Style `.EXE` Horror System**: Triggered by either all-1-star empty evaluations or repeated low evaluations (`total <= 8`), featuring typewriter dialogue, eerie portrait + voice blips, jumpscare zoom/shake with animated crimson claw slashes and layered screech audio, a fair exit path, and strictly **cosmetic** cursed title/frame unlocks.
- **Quiz UX & Admin Manager Upgrade**: Reorganized the Admin Quiz workbench with collapsible category groups, quick-jump section anchors, missing-media indicators, choice-lock & reveal-all hint controls, wrong/timeout impact overlays, and single-button autoplay audio mode.

# Security Summary

## Reviewed Files
- `database.rules.json`
- `src/components/FirebaseAdminLinkCard.tsx`
- `src/contexts/AppContext.tsx`
- `src/lib/auth.ts`
- `src/lib/rules.ts` & `src/lib/rules.test.ts`
- `src/pages/QuizPage.tsx`
- `src/components/AdminModal.tsx`
- `src/components/Modals.tsx`
- `src/components/AvatarFrame.tsx`
- `src/pages/*` external links (`target="_blank"`)

## Issues Resolved

| Severity | Area | Finding & Fix | Status |
| --- | --- | --- | --- |
| High | Database Read Exposure | Removed root `".read": true` from both `database.rules.json` and the rule generator in `src/components/FirebaseAdminLinkCard.tsx` (in Firebase Realtime Database a parent read permission overrides child restrictions). Moved `".read": true` strictly to public nodes so `donate_slips` and `quizReports` are genuinely admin-only. | Fixed (publish rules in Firebase Console) |
| High | Database Write Authorization | Tightened `game_requests/$wishId` so non-admins can only create wishes or increment `votes` by `+1` (no overwriting existing titles/links/covers); bound `donate_slips/$slipId` and `developers/$devId/comments/$commentId` `uid` fields to the authenticated caller; locked `users/$uid/devSupporter` and `users/$uid/autoClickTier` to admins; added `uid`, `totalQuestions`, `correctCount <= totalQuestions`, and `totalTimeSec` bounds on `quizLeaderboard`. | Fixed (publish rules in Firebase Console) |
| High | Slip Double-Credit Bug | Added `if (slip.status === 'approved') return;` in `adminApproveSlip` (`src/contexts/AppContext.tsx`) so clicking approve twice cannot credit `donateAmount` multiple times. | Fixed |
| Medium | Points Validation & Gift Clamping | Added finite positive integer checks (`Number.isFinite` and `> 0`) in `spendPoints` and `addPoints` to block negative/NaN crystal manipulation, and clamped `openInboxGift` reward points to `0–5000`. | Fixed |
| Medium | Dynamic Database Key Safety | Added `isSafeDbKey` in `src/lib/rules.ts` and validated dynamic IDs before database mutations across `src/contexts/AppContext.tsx` (profiles, slips, posts, projects, developers, wishes, inbox gifts, quiz questions, and reports). | Fixed |
| Medium | Audio & Image Source Sanitization | Wrapped `question.mediaUrl` in `src/pages/QuizPage.tsx` and `<audio>` preview in `src/components/AdminModal.tsx` with `sanitizeSafeAudioSrc`, wrapped slip preview `<img>` in `src/components/Modals.tsx` with `sanitizeSafeImageSrc`, and sanitized `lkArchive` avatars at read time. | Fixed |
| Medium | Avatar URL Parameter Validation | Validated Facebook numeric IDs (`/^\d+$/`) in `src/lib/auth.ts` and `src/contexts/AppContext.tsx`, and validated Discord user IDs (`/^\d+$/`) and avatar hashes (`/^[a-zA-Z0-9_]+$/`) before URL interpolation in `buildDiscordAvatarUrl`. | Fixed |
| Low | Daily Rollover & Stale List Bugs | Reset `ecoVotesToday` to `0` on day rollover inside `addDevComment` when the user claims their first comment bonus of a new day, and ensured `quizLeaderboard` and `quizReports` listeners clear stale cached entries when Firebase returns empty/null. | Fixed |
| Info | Discord Browser Session Storage | Discord implicit sign-in keeps the token in `localStorage` because this site runs as a static app with no backend server. Moving to server-handled Authorization Code with `HttpOnly` cookies requires adding a backend service. | Needs Follow-Up |

## Safeguards Verified

| Area | Safeguard Checked | Status |
| --- | --- | --- |
| Discord OAuth State Check | Rejects missing or mismatched callback `state` parameters and strips tokens from the URL hash while keeping `#/` page routes. | Verified |
| Role & Cache Protection | Strips privileged Discord role IDs from editable `localStorage` cache and requires a fresh verified Discord session (`isVerifiedVoteAdmin`) for admin UI controls. | Verified |
| External Links | All `target="_blank"` anchors across `src/pages/` and `src/components/` include `rel="noopener noreferrer"`. | Verified |
| Static Decoration SVGs | `AvatarFrame.tsx` renders `dangerouslySetInnerHTML` strictly from the static `AVATAR_DECORATIONS` constant array (never user or database input). | Verified |
| Links & File Uploads | External URLs pass `sanitizeSafeHref`, images pass `sanitizeSafeImageSrc`, and uploads reject SVG files and files over 5 MB. | Verified |
| Database Rules Deployment | Updated `database.rules.json` must be published in Firebase Console (`benzie-e1cee` → Realtime Database → Rules) using either the file or the rule-copy button in `FirebaseAdminLinkCard`. | Needs Follow-Up |

## PoC Verification
1. **Private Nodes Exposure (`donate_slips` / `quizReports`)**: Confirmed root `".read": true` no longer exists in `database.rules.json` or `buildFirebaseRulesForUid()`, so an unauthenticated `GET /donate_slips.json` or `GET /quizReports.json` is rejected once published, while public nodes (`users`, `posts`, `translation_projects`, `game_requests`, `developers`, `quizQuestions`, `quizSettings`, `quizLeaderboard`) remain explicitly readable.
2. **Wish Overwrite & Comment/Slip Spoofing**: Traced `game_requests/$wishId` rules confirming an authenticated non-admin cannot overwrite `title`, `url`, `cover`, or `note` on an existing wish (only `votes` may increment by `<= +1`), and cannot submit `donate_slips` or `developers/comments` claiming another user's `uid`.
3. **Slip Double-Approval**: Traced `adminApproveSlip` with a slip object where `status === 'approved'` — execution returns early with a toast and performs zero writes to `donateAmount`.
4. **Negative / NaN Points**: Traced `spendPoints(-100)`, `spendPoints(NaN)`, and `addPoints(-50)` — all return early before reaching `increment(...)`, preventing balance inflation or database corruption.
5. **Unsafe Firebase Key Paths**: Verified via unit tests in `src/lib/rules.test.ts` that `isSafeDbKey` accepts normal IDs (`post_1735000000`, `g_abc123-XYZ`) and rejects traversal and forbidden characters (`../users/admin`, `a/b`, `a.b`, `a#b$c[d]`, `__proto__`, empty strings, and keys > 128 chars).
6. **Unsafe Audio/Image Sources & Avatar IDs**: Traced `QuizVisualStage`, `AudioField`, and slip preview rendering so unsafe protocols or SVG data URIs resolve to empty strings before reaching `<audio>` or `<img>`. Traced `buildDiscordAvatarUrl` and Facebook avatar mapping so non-numeric IDs or path-injected avatar strings fall back safely to default embed avatars or empty string.
7. **Day Rollover & Empty Listener Sync**: Traced `addDevComment` when `ecoDate` is yesterday — sets `ecoDate` to today and resets `ecoVotesToday` to `0`, preventing yesterday's vote tier cost from carrying over. Traced `quizLeaderboard` and `quizReports` listeners when Firebase returns `null` — both clear React state and `localStorage`.
8. **Unit Tests, Type Check & Build**: Run `npx tsx --test src/lib/quiz.test.ts src/lib/rules.test.ts`, `lint_applet` (`tsc --noEmit`), and `compile_applet` (`vite build`).
