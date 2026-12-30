# BGT Community Hub Upgrade Walkthrough

## Changes Completed
- **Christmas Festival Mode**: Added falling snow overlay, frosted snow-cap top borders along the navigation bar and hero cards, and toggleable seasonal controls on desktop and mobile.
- **Shareable Deep Links**: Implemented hash-based routing (`#/`, `#/projects`, `#/vote`, `#/rank`, `#/eval`, `#/donate`, `#/dev`, `#/gacha`) compatible with Cloudflare Pages and Discord OAuth redirects, plus one-click Copy Link actions.
- **Single Music Configuration**: Added `src/lib/musicConfig.ts` to centralize background music tracks, SFX paths, and horror image paths with automatic Web Audio chime fallbacks.
- **Custom Profile Card Backgrounds**: Added gradient presets and safe `https://` image URL support with live preview and contrast overlay on the home profile card.
- **Chara/Undertale-Style `.EXE` Horror System**: Triggered by either all-1-star empty evaluations or repeated low evaluations (`total <= 8`), featuring typewriter dialogue, eerie portrait + voice blips, jumpscare visuals, a fair exit path, and strictly cosmetic cursed title/frame unlocks.
- **Mobile & Desktop Login Hardening**: Fixed duplicate stacked error banners over the login card, added in-app browser warnings (LINE, Messenger, Discord, Instagram, X, TikTok), added a one-tap domain copy button for Firebase Authorized Domains setup, added Discord endpoint availability checks, and fixed daily quota rollback on failed votes/hearts.

# Security Summary

**Reviewed Files**: 38 (`database.rules.json`, `src/App.tsx`, `src/index.css`, `src/lib/auth.ts`, `src/lib/firebase.ts`, `src/lib/rules.ts`, `src/lib/discordAnnounce.ts`, `src/lib/discordRequests.ts`, `src/lib/constants.ts`, `src/lib/imageUpload.ts`, `src/lib/thaiModHubCatalog.ts`, `src/lib/updates.ts`, `src/lib/supporters.ts`, `src/lib/catalogAdminConfig.ts`, `src/lib/browserModInstaller.ts`, `src/contexts/AppContext.tsx`, `src/components/ErrorBoundary.tsx`, `src/components/LoginGate.tsx`, `src/components/Modals.tsx`, `src/components/FirebaseAdminLinkCard.tsx`, `src/components/AvatarFrame.tsx`, `src/components/SmartImage.tsx`, `src/components/ThaiModHubCatalog.tsx`, `src/components/HorrorSystem.tsx`, `src/components/ProtoAssistant.tsx`, `src/pages/UpdatesPage.tsx`, `functions/api/auth/discord/*.ts`, `functions/api/discord/*.ts`, `functions/api/catalog/download.ts`, `bot-integration/bgt-core-post-discord.js`)
**Issues Resolved**: 17 total improvements (7 resolved in this audit + 10 from the previous login/reliability review)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| Unauthenticated Vote-Board Sync Endpoint | `functions/api/discord/vote-board.ts`, `functions/api/auth/discord/_shared.ts`, `src/lib/catalogAdminConfig.ts` | 153–296, 446–600, 283–347 | `/api/discord/vote-board` accepted both `GET` and `POST` without authentication or origin verification, accepted unvalidated `channelId` values, sent Firebase OAuth tokens in URL query strings, and returned raw Discord/exception details. | High | Fixed | Extracted shared `verifyFirebaseAdminBearer` into `_shared.ts`, restricted `vote-board.ts` to `POST` (`405` on `GET`), enforced same-origin check and Firebase Admin Bearer auth, validated `channelId`/`messageId` as Discord snowflakes, moved RTDB tokens to `Authorization: Bearer` headers, sanitized error responses, and updated `triggerDiscordVoteBoardSync` to send the admin ID token. |
| Discord Interactions Error & Token Hygiene | `functions/api/discord/interactions.ts` | 205, 242–375 | Error replies revealed server config variable names and raw exception messages, `userId`/`channelId`/`messageId` lacked snowflake checks, and Firebase RTDB tokens were passed in URL query strings. | Medium | Fixed | Validated `userId`, `channelId`, and `messageId` as 15–22 digit snowflakes, encoded path segments, switched RTDB calls to `Authorization: Bearer` headers, and replaced raw error/config names with safe Thai messages. |
| Announcement Config Error Messages | `functions/api/discord/announce.ts` | 1–190, 495–625 | Admin announcement endpoint reused a duplicate local token verifier and mentioned internal environment variable names in error responses. | Low | Fixed | Reused shared `verifyFirebaseAdminBearer` from `_shared.ts` and softened error messages so internal server variable names are not returned to clients. |
| Raw Error Details in Crash Screen | `src/components/ErrorBoundary.tsx` | 6–115 | React crash fallback rendered raw `error.message` inside a monospace box and logged full error details/component stacks in production consoles. | Medium | Fixed | Replaced raw error text in the UI with a friendly localized message plus a random non-sensitive reference code (`ERR-XXXXXX`), and limited `console.error` output to development builds only. |
| Raw Technical Errors in Client Helpers & UI | `src/components/ThaiModHubCatalog.tsx`, `src/lib/thaiModHubCatalog.ts`, `src/lib/updates.ts`, `src/lib/auth.ts`, `src/lib/supporters.ts`, `src/lib/catalogAdminConfig.ts`, `src/lib/browserModInstaller.ts` | Various | Several banners and form helpers displayed raw `err.message`, `HTTP <code>`, or internal API route paths directly to users. | Medium | Fixed | Mapped failures to friendly Thai messages (distinguishing permission errors where helpful) and coarse non-sensitive status labels (`timeout`, `http_error`, `invalid_format`, `network_error`) without leaking raw exception text or internal endpoint paths. |
| Casual Image Drag & Copy Protection | `src/index.css`, `src/components/SmartImage.tsx`, `src/App.tsx` | 41–47, 61–74, 54–66 | Images across the site could be dragged directly to the desktop or right-clicked to save effortlessly. | Low | Fixed | Added global CSS (`user-drag: none`, `user-select: none`, `-webkit-touch-callout: none`) on `img`, `draggable={false}` and `onContextMenu` prevention on `SmartImage`, and document-level `dragstart`/`contextmenu` guards scoped strictly to `HTMLImageElement` targets so normal text/link interaction remains unaffected. *(Note: client-side guards deter casual drag/copying, but cannot completely prevent screenshots or browser developer tools.)* |
| Legacy Browser Token Storage | `src/lib/auth.ts`, `src/contexts/AppContext.tsx` | 233–272, 984–1006 | Older implicit-flow Discord code persisted OAuth access tokens in `localStorage` alongside the newer `HttpOnly` cookie backend. | Medium | Fixed | Removed `localStorage` Discord token persistence and hash extraction; retained `clearDiscordToken()` to scrub stale tokens from older sessions. |
| Duplicate Login Error Banners | `src/App.tsx`, `src/contexts/AppContext.tsx`, `src/components/LoginGate.tsx` | 20–38, 760–775, 945–1025 | Auth failures fired both inline card errors and duplicate non-dismissible toast popups stacked over the Welcome heading on mobile. | Medium | Fixed | Deduplicated active toast messages, made toasts tap-to-dismiss, moved toasts to the bottom while `LoginGate` is open, and suppressed redundant toast copies while the inline error box is visible. |
| In-App Browser & Redirect Errors | `src/lib/auth.ts`, `src/components/LoginGate.tsx` | 14–29, 60–102, 385–428 | Users opening the link inside LINE, Discord, Messenger, Instagram, X, or TikTok hit blocked popups or failed redirects without actionable guidance. | High | Fixed | Added in-app browser detection with a warning banner instructing users to open in Chrome/Safari, avoided broken redirects inside in-app webviews, and expanded Thai messages for common auth error codes. |
| Unauthorized Domain Recovery UX | `src/components/LoginGate.tsx` | 127–128, 405–428 | When `auth/unauthorized-domain` occurred, owners had to manually type the hostname shown in the alert. | Medium | Fixed | Added a one-tap copy-domain button inside the error card displaying the exact hostname (`window.location.hostname`). |
| Discord OAuth Preview Reload Loop | `src/lib/auth.ts`, `src/contexts/AppContext.tsx`, `src/components/LoginGate.tsx` | 126–142, 2353–2365, 434–443 | Clicking Discord on static/preview hosts without Cloudflare Pages Functions navigated to fallback HTML and silently reloaded the app; Discord button also lacked a busy state. | Medium | Fixed | Added `probeDiscordAuthAvailable()` before navigating so unsupported hosts show a clear message, and added `'discord'` busy state to prevent double-taps. |
| Daily Quota Loss on Failed Writes | `src/contexts/AppContext.tsx` | 3341–3512 | `voteWish`, `voteDiscordRequest`, and `sendDevHeart` deducted daily quota before writing votes/hearts, permanently consuming user quota if the second write failed. | Medium | Fixed | Added `rollbackDailyQuotaUse()` to restore `dailyQuotaDate` and `dailyQuotaCount` in both database and local cache whenever the vote/heart write fails. |
| Safe DB Key & Avatar Checks | `src/contexts/AppContext.tsx`, `src/lib/auth.ts` | 913, 1055, 38–46 | `syncUserToFirebase` did not check `isSafeDbKey(u.id)`, and Firebase `photoURL` values were stored into app state without running through `sanitizeSafeImageSrc`. | Low | Fixed | Guarded `syncUserToFirebase` with `isSafeDbKey(u.id)` and length-limited `name`, and sanitized Firebase/Discord avatar URLs with `sanitizeSafeImageSrc`. |
| Unvalidated Database Fields | `database.rules.json`, `src/components/FirebaseAdminLinkCard.tsx` | 38–52, 81–86 | `users/$uid` lacked validation on `name`, `provider`, `dailyQuotaDate`, and `dailyQuotaCount`, and `game_requests/$wishId` lacked validation on `source` and `threadId`. | Low | Fixed | Added matching `.validate` rules in both `database.rules.json` and the in-app Rules generator template. |
| Mascot Dialogue Modulo | `src/components/LoginGate.tsx` | 158 | Mascot line rotation used hardcoded `% 3` instead of `% lines.length`. | Low | Fixed | Updated to `lines.length` and included it in effect dependencies. |
| Firebase Authorized Domains (Live) | Firebase Console (`bgt-temp`) | — | Live login screenshot on `https://bgt-duz.pages.dev` failed with `auth/unauthorized-domain`. | High | Needs Follow-Up | Add `bgt-duz.pages.dev` (plus any preview `*.run.app` domains) in Firebase Console → `bgt-temp` → Authentication → Settings → Authorized domains, and verify Google & Facebook providers are enabled. |
| Cloudflare Pages & Discord OAuth Secrets | Cloudflare Pages / Discord Developer Portal | — | Discord login and announcements require live server secrets and exact Redirect URI configuration. | High | Needs Follow-Up | Verify live server environment secrets and ensure `https://bgt-duz.pages.dev/api/auth/discord/callback` is registered in Discord Developer Portal. |
| Live Rules Deployment | `database.rules.json` | 1–196 | Updated validation rules must be published in Firebase Console to take effect on `bgt-temp`. | High | Needs Follow-Up | Publish updated rules from `database.rules.json` (or via the in-app Rules generator card) in Firebase Console → Realtime Database → Rules. |
| Guest Heart & Hype Counters | `database.rules.json` | 3–6, 95–97 | `bgt_hearts` and `translation_projects/$projId/hypeCount` intentionally permit unauthenticated increments (capped per write) to support guest clicks. | Low | Needs Follow-Up | Optional hardening: require sign-in or add server-side rate limiting if counter spam occurs. |
| Placeholder Discord Channel IDs | `src/lib/discordAnnounce.ts` | 36–54 | Preset Discord announcement channels still include placeholder IDs for unconfigured channels. | Low | Needs Follow-Up | Replace with real 17–20 digit Discord channel IDs when ready to announce into those channels. |
| Cross-Device Mobile Redirect Storage | `src/lib/auth.ts` | 280–305 | Cross-domain `signInWithRedirect` (`bgt-duz.pages.dev` using `bgt-temp.firebaseapp.com`) can lose session state on modern mobile browsers due to storage partitioning. | Medium | Needs Follow-Up | Best long-term fix: host a same-origin `/__/auth` proxy or custom Firebase Auth domain matching `bgt-duz.pages.dev`. |

### Safeguards Verified
| Area | File | How It's Protected |
| --- | --- | --- |
| Dependency Security Audit | `bun.lock` | `bun audit` checked 357 packages and reported **0 known vulnerabilities**. |
| Server-Side Discord OAuth | `functions/api/auth/discord/_shared.ts`, `callback.ts` | Uses Authorization Code flow, `state` cookie verification, `HttpOnly` encrypted session cookies, and server-side Firebase custom token minting. |
| Admin Discord Endpoints | `functions/api/discord/announce.ts`, `vote-board.ts` | Enforces `POST`-only, same-origin checks, cryptographic Firebase Admin Bearer token verification, snowflake validation, and sanitized errors. |
| Discord Webhook Verification | `functions/api/discord/interactions.ts` | Verifies Ed25519 request signatures before processing vote interactions, validates Discord snowflakes, and hides internal details on error. |
| Catalog Download Proxy | `functions/api/catalog/download.ts` | Enforces same-origin `Origin` check, safe ID regex, strict GitHub repository allowlist, `.zip` check, 250 MB size cap, and `X-Content-Type-Options: nosniff`. |
| Image & Link Rendering | `src/components/SmartImage.tsx`, `src/lib/rules.ts` | All user-supplied images and links pass through `sanitizeSafeImageSrc` / `sanitizeSafeHref`, blocking `javascript:`, `data:`, and `vbscript:` schemes; external `target="_blank"` links include `rel="noopener noreferrer"`. |
| Static Decoration SVGs | `src/components/AvatarFrame.tsx` | Renders inline SVG strictly from the trusted static `AVATAR_DECORATIONS` constant array. |
| Donation Slip Rewards | `src/contexts/AppContext.tsx` | Supporter achievement unlocks only inside verified `adminApproveSlip`, not on unapproved slip submission. |
| Automated Logic Tests | `src/lib/*.test.ts` | Unit tests for rules, i18n, quiz, and quiz performance pass 100%. |

## PoC Verification

### Unauthenticated Discord Vote-Board Sync & Arbitrary Channel Posting
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Missing Authentication & Missing Origin Check |
| Impact | High |
| Affected File | `functions/api/discord/vote-board.ts:153–296`, `functions/api/auth/discord/_shared.ts:446–600`, `src/lib/catalogAdminConfig.ts:283–347` |
| Test Scenario | An anonymous caller sends `GET /api/discord/vote-board?channelId=123456789012345678&new=1` or a forged cross-origin `POST` without an admin Bearer token, or sends a non-numeric `channelId` such as `../guilds/999`. |

#### How It Was Fixed
Restricted `vote-board.ts` to `onRequestPost` (returning `405` on `GET`), added `isSameOriginRequest`, enforced cryptographic `verifyFirebaseAdminBearer` from `_shared.ts`, validated `channelId` and `existingMessageId` with `/^\d{15,22}$/`, moved Firebase RTDB tokens into `Authorization: Bearer` headers, sanitized all error responses, and updated `triggerDiscordVoteBoardSync` to attach the signed-in admin's Firebase ID token.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | Anonymous `GET /api/discord/vote-board` arrives | `onRequestGet` immediately returns `405` JSON error — **Blocked** |
| 2 | Cross-origin `POST` without matching `Origin` header arrives | `isSameOriginRequest(request, env)` returns `false` → `403` JSON error — **Blocked** |
| 3 | Same-origin `POST` without valid admin `Authorization: Bearer` token arrives | `verifyFirebaseAdminBearer` rejects missing/invalid/expired/non-admin tokens with `401`/`403` — **Blocked** |
| 4 | Authenticated admin submits malformed `channelId` (e.g., `../x`) | `SNOWFLAKE_RE.test(channelId)` fails → `400` JSON error before any Discord call — **Blocked** |
| 5 | Authenticated admin clicks Sync in UI | `triggerDiscordVoteBoardSync` attaches Firebase ID token; RTDB requests send `Authorization: Bearer` header — **Works Safely** |

#### Conclusion
**Fix Verified (Code)** - Unauthorized and cross-origin callers can no longer trigger Discord vote-board posts or read raw upstream error output.

### Unsafe Error Code & Exception Leakage in UI / API
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Information Exposure Through Error Messages |
| Impact | Medium |
| Affected File | `src/components/ErrorBoundary.tsx:6–115`, `src/components/ThaiModHubCatalog.tsx:262–278`, `src/lib/auth.ts:102`, `src/lib/supporters.ts:291–363`, `src/lib/catalogAdminConfig.ts:182–326`, `src/lib/browserModInstaller.ts:164–248`, `functions/api/discord/interactions.ts:205,248,365`, `functions/api/discord/announce.ts:498–625` |
| Test Scenario | A runtime error occurs during React render, a Firebase write rejects with a detailed message, or an API call times out or fails with an upstream HTTP status. |

#### How It Was Fixed
Removed raw `error.message`, component stack console logs (in production), raw `HTTP <code>` strings, internal route paths, and server config variable names from user-facing messages. Replaced `ErrorBoundary`'s raw error box with a localized friendly message and random non-sensitive reference ID (`ERR-XXXXXX`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | A React child throws `new Error("internal path /secret")` | `ErrorBoundary.getDerivedStateFromError` discards `error.message` and generates `ERR-XXXXXX`; `componentDidCatch` only logs when `import.meta.env.DEV` is true |
| 2 | User sees crash recovery card | Displays friendly message + `ERR-XXXXXX` reference code with retry/home/reload buttons — **No Raw Details Leaked** |
| 3 | Catalog/updates/Firebase/Discord call fails | Helpers return safe localized text or coarse tags (`timeout`, `http_error`, `network_error`) — **No Raw Codes or Internal Paths Leaked** |

#### Conclusion
**Fix Verified (Code)** - Users receive clear, actionable recovery messages without exposing internal error details, stack traces, or server variable names.

### Casual Image Dragging & Right-Click Saving
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Asset Copy Deterrence |
| Impact | Low |
| Affected File | `src/index.css:41–47`, `src/components/SmartImage.tsx:61–74`, `src/App.tsx:54–66` |
| Test Scenario | A visitor tries to drag a game cover/mascot image out of the browser or right-click an image to open the Save Image menu. |

#### How It Was Fixed
Added global CSS (`-webkit-user-drag: none`, `user-select: none`, `-webkit-touch-callout: none`) on `img` tags, added `draggable={false}` and `onContextMenu` prevention on `SmartImage`, and registered document-level `dragstart` and `contextmenu` guards strictly when `e.target instanceof HTMLImageElement`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | Visitor starts dragging an `<img>` element | CSS disables drag ghost and `dragstart` listener calls `e.preventDefault()` — **Deterred** |
| 2 | Visitor right-clicks (or long-presses on iOS) an `<img>` element | `contextmenu` listener calls `e.preventDefault()` and `-webkit-touch-callout: none` suppresses mobile save sheet — **Deterred** |
| 3 | Visitor selects text or right-clicks a link/input | `e.target instanceof HTMLImageElement` is `false`, so normal site usability is preserved — **Working Properly** |

#### Conclusion
**Fix Verified (Code)** - Casual drag-and-drop and right-click image saving are blocked across the site without harming normal interaction. *(Client-side protections cannot completely prevent screenshots or developer tools inspection.)*

### Duplicate Login Error Overlay & In-App Browser Block
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Broken Error Handling / Mobile Login UX |
| Impact | High |
| Affected File | `src/App.tsx:20`, `src/contexts/AppContext.tsx:760,945,2353`, `src/components/LoginGate.tsx:127,385` |
| Test Scenario | User taps Google/Facebook login on `https://bgt-duz.pages.dev` from mobile Chrome (or inside LINE/Discord/Messenger) while the domain is missing from Firebase Authorized Domains. |

#### How It Was Fixed
Deduplicated active toasts, suppressed redundant toasts while the inline `LoginGate` error box is displayed, moved toasts to the bottom during login, made toasts dismissible on tap, added in-app browser warning banners, and added a one-tap copy button for the current hostname.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | `auth/unauthorized-domain` error is returned from Firebase Auth | `formatFirebaseAuthErrorTH` formats Thai message with exact hostname |
| 2 | `loginWithGoogle` sets inline `loginError` and skips duplicate toast because `loginGateOpenRef.current` is `true` | Error renders cleanly inside card with Copy Domain button; no white toast covers the heading |
| 3 | User opens inside LINE / Discord / Messenger | Amber banner warns user immediately and redirect fallback is skipped inside the broken webview — **Handled Safely** |

#### Conclusion
**Fix Verified (Code)** - Mobile login errors are readable, single-instance, and actionable. Live Google/Facebook sign-in on `bgt-duz.pages.dev` still requires adding `bgt-duz.pages.dev` to Firebase Console Authorized Domains (`bgt-temp`).

### Daily Quota Permanent Loss on Failed Vote/Heart Write
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | State Consistency / Lost User Action |
| Impact | Medium |
| Affected File | `src/contexts/AppContext.tsx:3341–3512` |
| Test Scenario | Signed-in user clicks Vote on a Wish or Heart on a Developer when the subsequent RTDB write fails (network drop or rule rejection). |

#### How It Was Fixed
Captured `prevDate` and `prevCount` before incrementing `dailyQuotaCount`, and added `rollbackDailyQuotaUse()` in the `catch` handler of `voteWish`, `voteDiscordRequest`, and `sendDevHeart`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | `recordDailyQuotaUse` saves previous date/count and increments quota | Quota decremented optimistically |
| 2 | Vote/heart write rejects | `catch` block calls `rollbackDailyQuotaUse(prevDate, prevCount)` |
| 3 | Database and local cache restore previous quota | User keeps their daily vote/heart credit — **Handled Safely** |

#### Conclusion
**Fix Verified** - Failed vote or heart writes no longer permanently consume a user's daily quota.
