# BGT Community Hub Upgrade Walkthrough

## Changes Completed
- **Christmas Festival Mode**: Added falling snow overlay, frosted snow-cap top borders along the navigation bar and hero cards, and toggleable seasonal controls on desktop and mobile.
- **Shareable Deep Links**: Implemented hash-based routing (`#/`, `#/projects`, `#/vote`, `#/rank`, `#/eval`, `#/donate`, `#/dev`, `#/gacha`) compatible with Cloudflare Pages and Discord OAuth redirects, plus one-click Copy Link actions.
- **Single Music Configuration**: Added `src/lib/musicConfig.ts` to centralize background music tracks, SFX paths, and horror image paths with automatic Web Audio chime fallbacks.
- **Custom Profile Card Backgrounds**: Added gradient presets and safe `https://` image URL support with live preview and contrast overlay on the home profile card.
- **Chara/Undertale-Style `.EXE` Horror System**: Triggered by either all-1-star empty evaluations or repeated low evaluations (`total <= 8`), featuring typewriter dialogue, eerie portrait + voice blips, jumpscare visuals, a fair exit path, and strictly cosmetic cursed title/frame unlocks.
- **Mobile & Desktop Login Hardening**: Fixed duplicate stacked error banners over the login card, added in-app browser warnings (LINE, Messenger, Discord, Instagram, X, TikTok), added a one-tap domain copy button for Firebase Authorized Domains setup, added Discord endpoint availability checks, and fixed daily quota rollback on failed votes/hearts.

# Security Summary

**Reviewed Files**: 28 (`database.rules.json`, `src/App.tsx`, `src/lib/auth.ts`, `src/lib/firebase.ts`, `src/lib/rules.ts`, `src/lib/discordAnnounce.ts`, `src/lib/discordRequests.ts`, `src/lib/constants.ts`, `src/lib/imageUpload.ts`, `src/lib/thaiModHubCatalog.ts`, `src/lib/browserModInstaller.ts`, `src/contexts/AppContext.tsx`, `src/components/LoginGate.tsx`, `src/components/Modals.tsx`, `src/components/FirebaseAdminLinkCard.tsx`, `src/components/AvatarFrame.tsx`, `src/components/SmartImage.tsx`, `src/components/HorrorSystem.tsx`, `src/components/ProtoAssistant.tsx`, `functions/api/auth/discord/*.ts`, `functions/api/discord/*.ts`, `functions/api/catalog/download.ts`, `bot-integration/bgt-core-post-discord.js`)
**Issues Resolved**: 10 newly addressed login, reliability, and protection improvements (alongside earlier safeguards retained)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| Legacy Browser Token Storage | `src/lib/auth.ts`, `src/contexts/AppContext.tsx` | 233–272, 984–1006 | Older implicit-flow Discord code persisted OAuth access tokens in `localStorage` alongside the newer `HttpOnly` cookie backend. | Medium | Fixed | Removed `localStorage` Discord token persistence and hash extraction; retained `clearDiscordToken()` to scrub stale tokens from older sessions. |
| Duplicate Login Error Banners | `src/App.tsx`, `src/contexts/AppContext.tsx`, `src/components/LoginGate.tsx` | 20–38, 760–775, 945–1025 | Auth failures fired both inline card errors and duplicate non-dismissible toast popups stacked over the Welcome heading on mobile. | Medium | Fixed | Deduplicated active toast messages, made toasts tap-to-dismiss, moved toasts to the bottom while `LoginGate` is open, and suppressed redundant toast copies while the inline error box is visible. |
| In-App Browser & Redirect Errors | `src/lib/auth.ts`, `src/components/LoginGate.tsx` | 14–29, 60–102, 385–428 | Users opening the link inside LINE, Discord, Messenger, Instagram, X, or TikTok hit blocked popups or failed redirects without actionable guidance. | High | Fixed | Added in-app browser detection with a warning banner instructing users to open in Chrome/Safari, avoided broken redirects inside in-app webviews, and expanded Thai messages for `missing-initial-state`, `invalid-credential`, `user-disabled`, `too-many-requests`, and `unauthorized-continue-uri`. |
| Unauthorized Domain Recovery UX | `src/components/LoginGate.tsx` | 127–128, 405–428 | When `auth/unauthorized-domain` occurred, owners had to manually type the hostname shown in the alert. | Medium | Fixed | Added a one-tap copy-domain button inside the error card displaying the exact hostname (`window.location.hostname`). |
| Discord OAuth Preview Reload Loop | `src/lib/auth.ts`, `src/contexts/AppContext.tsx`, `src/components/LoginGate.tsx` | 126–142, 2353–2365, 434–443 | Clicking Discord on static/preview hosts without Cloudflare Pages Functions navigated to fallback HTML and silently reloaded the app; Discord button also lacked a busy state. | Medium | Fixed | Added `probeDiscordAuthAvailable()` before navigating so unsupported hosts show a clear message, and added `'discord'` busy state to prevent double-taps. |
| Daily Quota Loss on Failed Writes | `src/contexts/AppContext.tsx` | 3341–3512 | `voteWish`, `voteDiscordRequest`, and `sendDevHeart` deducted daily quota before writing votes/hearts, permanently consuming user quota if the second write failed. | Medium | Fixed | Added `rollbackDailyQuotaUse()` to restore `dailyQuotaDate` and `dailyQuotaCount` in both database and local cache whenever the vote/heart write fails. |
| Safe DB Key & Avatar Checks | `src/contexts/AppContext.tsx`, `src/lib/auth.ts` | 913, 1055, 38–46 | `syncUserToFirebase` did not check `isSafeDbKey(u.id)`, and Firebase `photoURL` values were stored into app state without running through `sanitizeSafeImageSrc`. | Low | Fixed | Guarded `syncUserToFirebase` with `isSafeDbKey(u.id)` and length-limited `name`, and sanitized Firebase/Discord avatar URLs with `sanitizeSafeImageSrc`. |
| Unvalidated Database Fields | `database.rules.json`, `src/components/FirebaseAdminLinkCard.tsx` | 38–52, 81–86 | `users/$uid` lacked validation on `name`, `provider`, `dailyQuotaDate`, and `dailyQuotaCount`, and `game_requests/$wishId` lacked validation on `source` and `threadId`. | Low | Fixed | Added matching `.validate` rules in both `database.rules.json` and the in-app Rules generator template. |
| Mascot Dialogue Modulo | `src/components/LoginGate.tsx` | 158 | Mascot line rotation used hardcoded `% 3` instead of `% lines.length`. | Low | Fixed | Updated to `lines.length` and included it in effect dependencies. |
| Firebase Authorized Domains (Live) | Firebase Console (`bgt-temp`) | — | Live login screenshot on `https://bgt-duz.pages.dev` failed with `auth/unauthorized-domain`. | High | Needs Follow-Up | Add `bgt-duz.pages.dev` (plus any preview `*.run.app` domains) in Firebase Console → `bgt-temp` → Authentication → Settings → Authorized domains, and verify Google & Facebook providers are enabled. |
| Cloudflare Pages & Discord OAuth Secrets | Cloudflare Pages / Discord Developer Portal | — | Discord login and announcements require live server secrets and exact Redirect URI configuration. | High | Needs Follow-Up | Verify `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `FIREBASE_SERVICE_ACCOUNT`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `SITE_URL` on Cloudflare Pages, and ensure `https://bgt-duz.pages.dev/api/auth/discord/callback` is registered in Discord Developer Portal. |
| Live Rules Deployment | `database.rules.json` | 1–172 | Updated validation rules must be published in Firebase Console to take effect on `bgt-temp`. | High | Needs Follow-Up | Publish updated rules from `database.rules.json` (or via the in-app Rules generator card) in Firebase Console → Realtime Database → Rules. |
| Guest Heart & Hype Counters | `database.rules.json` | 3–6, 95–97 | `bgt_hearts` and `translation_projects/$projId/hypeCount` intentionally permit unauthenticated increments (capped per write) to support guest clicks. | Low | Needs Follow-Up | Optional hardening: require sign-in or add server-side rate limiting if counter spam occurs. |
| Placeholder Discord Channel IDs | `src/lib/discordAnnounce.ts` | 36–54 | Four preset Discord announcement channels still use placeholder IDs (`CHANNEL_ID_WEB_HUB`, `CHANNEL_ID_PROGRESS`, `CHANNEL_ID_UPDATES`, `CHANNEL_ID_GENERAL`). | Low | Needs Follow-Up | Replace with real 17–20 digit Discord channel IDs when ready to announce into those channels. |
| Cross-Device Mobile Redirect Storage | `src/lib/auth.ts` | 280–305 | Cross-domain `signInWithRedirect` (`bgt-duz.pages.dev` using `bgt-temp.firebaseapp.com`) can lose session state on modern mobile Chrome/Safari due to browser storage partitioning. | Medium | Needs Follow-Up | Best long-term fix: host a same-origin `/__/auth` proxy or custom Firebase Auth domain matching `bgt-duz.pages.dev` (or connect a custom domain). |

### Safeguards Verified
| Area | File | How It's Protected |
| --- | --- | --- |
| Server-Side Discord OAuth | `functions/api/auth/discord/_shared.ts`, `callback.ts` | Uses Authorization Code flow, `state` cookie verification, `HttpOnly` encrypted session cookies, and server-side Firebase custom token minting. |
| Discord Announcement Endpoint | `functions/api/discord/announce.ts` | Verifies admin Firebase ID tokens cryptographically, enforces same-origin checks, and restricts outgoing image URLs to public `https://` hosts (blocking private network addresses). |
| Image & Link Rendering | `src/components/SmartImage.tsx`, `src/components/Modals.tsx` | All user-supplied images and links pass through `sanitizeSafeImageSrc` / `sanitizeExternalImageUrl` / `sanitizeTrustedGameUrl`. |
| Static Decoration SVGs | `src/components/AvatarFrame.tsx` | Renders inline SVG strictly from the trusted static `AVATAR_DECORATIONS` constant array. |
| Donation Slip Rewards | `src/contexts/AppContext.tsx` | Supporter achievement unlocks only inside verified `adminApproveSlip`, not on unapproved slip submission. |
| Automated Logic Tests | `src/lib/*.test.ts` | Unit tests for rules, i18n, quiz, and quiz performance pass 100%. |

## PoC Verification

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
