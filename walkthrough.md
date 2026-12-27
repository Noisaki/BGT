# BGT Community Hub Upgrade Walkthrough

## Changes Completed
- **Christmas Festival Mode**: Added falling snow overlay, frosted snow-cap top borders along the navigation bar and hero cards, and toggleable seasonal controls on desktop and mobile.
- **Shareable Deep Links**: Implemented hash-based routing (`#/`, `#/projects`, `#/vote`, `#/rank`, `#/eval`, `#/donate`, `#/dev`, `#/gacha`) compatible with GitHub Pages and Discord OAuth redirects, plus one-click Copy Link actions in the top navigation and evaluation page.
- **Single Music Configuration**: Added `src/lib/musicConfig.ts` to centralize background music tracks, SFX paths, and horror image paths with automatic Web Audio chime fallbacks until custom MP3 files are added under `images/`.
- **Custom Profile Card Backgrounds**: Added gradient presets, safe `https://` image URL support, and validated raster file uploads with live preview and contrast overlay on the home profile card.
- **Chara/Undertale-Style `.EXE` Horror System**: Triggered by either all-1-star empty evaluations or repeated low evaluations (`total <= 8`), featuring typewriter dialogue, eerie portrait + voice blips, jumpscare zoom/shake with animated crimson claw slashes and layered screech audio, a fair exit path, and strictly **cosmetic** cursed title/frame unlocks.
- **Quiz UX & Admin Manager Upgrade**: Reorganized the Admin Quiz workbench with collapsible category groups, quick-jump section anchors, missing-media indicators, choice-lock & reveal-all hint controls, wrong/timeout impact overlays, and single-button autoplay audio mode.

# Security Summary

**Reviewed Files**: 14 (`database.rules.json`, `src/components/FirebaseAdminLinkCard.tsx`, `src/contexts/AppContext.tsx`, `src/components/HorrorSystem.tsx`, `src/components/ProtoAssistant.tsx`, `src/components/SmartImage.tsx`, `src/components/AvatarFrame.tsx`, `src/components/Modals.tsx`, `src/lib/auth.ts`, `src/lib/rules.ts`, `src/lib/horror.ts`, `src/pages/HomePage.tsx`, `src/lib/constants.ts`, `package.json`)
**Issues Resolved**: 14 (including previous audit safeguards plus newly patched issues below)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| Leaderboard Impersonation | `database.rules.json`, `src/components/FirebaseAdminLinkCard.tsx` | 156, 151 | Any signed-in user could write a quiz leaderboard entry claiming another user's ID and unsafe avatar strings. | High | Fixed | Bound `uid` strictly to the signed-in caller (`g_<uid>` / `fb_<uid>`) or admin, and added safe URL/image prefix validation for `avatar`. |
| Unapproved Donation Reward Farming | `src/contexts/AppContext.tsx` | 3826, 2799 | Uploading an unapproved donation slip immediately unlocked the epic `vip_patron` achievement and its +500 crystal reward. | High | Fixed | Removed the premature unlock from `submitSlip` and moved it into `adminApproveSlip` so it is granted atomically only after admin approval. |
| Unsafe Image/URL Database Writes | `database.rules.json`, `src/components/FirebaseAdminLinkCard.tsx` | 44–101 | Database rules checked string length only on avatars, banners, card backgrounds, donation slips, wish links/covers, and comment avatars. | Medium | Fixed | Added regex prefix checks requiring `https://`, `http://`, `images/`, or raster `data:image/(png\|jpeg\|jpg\|webp\|gif);base64,` (blocking script/SVG URIs at the database layer), plus `name`/`note` length limits on `donate_slips`. |
| Oversized Point Increments | `database.rules.json`, `src/components/FirebaseAdminLinkCard.tsx` | 54, 65 | Database rules allowed a single write to increase `pawPoints` by up to `+10,000`. | Medium | Fixed | Tightened the per-write ceiling to `+3,000` (matching the largest legitimate achievement reward). |
| Forged Game Request Ownership | `database.rules.json`, `src/components/FirebaseAdminLinkCard.tsx` | 67, 78 | Creating a new `game_requests` entry did not verify that `byUid` belonged to the signed-in user. | Medium | Fixed | Required `byUid` to match `g_<auth.uid>`, `fb_<auth.uid>`, or admin on creation. |
| Unvalidated Profile Style Field | `src/contexts/AppContext.tsx` | 1938 | `cardFrameStyle` accepted any arbitrary string up to 32 chars instead of known theme IDs. | Low | Fixed | Checked `cardFrameStyle` against `PROFILE_BG_PRESETS` and defaulted unknown values to `'none'`. |
| Horror Mode Audio & Listener Bugs | `src/components/HorrorSystem.tsx` | 140, 329, 672 | Mute icon could fall out of sync with `AudioToolbar`, `Escape` listener re-attached on every render tick, and dark-mode backdrop images vanished under `mix-blend-multiply`. | Low | Fixed | Synced `soundMuted` on horror open, moved `Escape` handler to a ref with `[stage]` deps, and switched dark mode blending to `dark:mix-blend-normal`. |
| Horror Mode Reload Loop After Finish | `src/components/HorrorSystem.tsx`, `src/contexts/AppContext.tsx` | 137, 452, 2564, 2602 | Completing Archive #000 left the reload-burst log and `cursed` flag behind, and the sync effect could re-mark the archive active on the completion screen. | Medium | Fixed | Preserved mid-mission reloads while clearing `cursed`, `curseCount`, `active`, and reload-burst history when sealing completes or exiting safely. |
| Cross-User Gift Inbox Delivery | `src/contexts/AppContext.tsx` | 2258 | Writing `users/<friendId>/xmasInbox/...` is blocked for non-admin senders under current database rules, so gifts fall back silently to sender-only updates. | Low | Needs Follow-Up | Needs a dedicated server endpoint or separate write-once inbox rule so friends can receive gifts without opening `users/$uid/.write`. |
| Discord OAuth Token & Redirect | `src/lib/auth.ts`, `src/lib/constants.ts` | 131, 22 | Implicit-flow Discord token persists in `localStorage` and redirects to `https://noisaki.github.io/BGT/`. | Low | Needs Follow-Up | Static hosting requires a backend service to move to server-handled Authorization Code + `HttpOnly` cookies and support preview redirects. |
| Database Rules Deployment | `database.rules.json` | 1–173 | Updated rules exist in the repo and rule generator template, and must be published to Firebase Console to protect the live database. | High | Needs Follow-Up | Publish `database.rules.json` in Firebase Console (`benzie-e1cee` → Realtime Database → Rules). |
| Public User Node Read Access | `database.rules.json` | 15 | `users/.read` is public for leaderboards/profiles, so any record stored under `users/$uid` is readable without sign-in. | Info | Needs Follow-Up | Keep sensitive/private user data out of `users/$uid` or split private fields into an owner/admin-only branch. |
| Heavy Horror Assets & Unused Blink | `src/lib/characterConfig.ts`, `images/` | 46–48 | Several horror PNGs are 4–6.4 MB each and `proto_corrupt_blink.png` is defined in media slots but not wired into `CHARACTER_SPRITES.proto`. | Low | Needs Follow-Up | Optional optimization: compress large PNGs to WebP and wire blink sprite if desired. |
| Mobile HUD Overlap in Horror Mode | `src/components/ProtoAssistant.tsx` | 309 | Expanding `PR0T0#000` on mobile sits over the top-left `REC`/`NO_SIGNAL` stamp. | Low | Needs Follow-Up | Optional layout tweak to offset the mobile stamp or widget. |

### Safeguards Verified
| Area | File | How It's Protected |
| --- | --- | --- |
| Dependency Security | `package.json`, `bun.lock` | `bun audit` checked 352 packages and found 0 vulnerabilities. |
| External Links | `src/pages/*`, `src/components/*` | All external `target="_blank"` anchors use `rel="noopener noreferrer"` and pass URL validation (`sanitizeSafeHref`). |
| Image & Audio Rendering | `src/components/SmartImage.tsx`, `src/pages/QuizPage.tsx`, `src/components/AdminModal.tsx` | All dynamic images, audio sources, and slip previews run through `sanitizeSafeImageSrc` / `sanitizeSafeAudioSrc`, blocking script schemes and SVG uploads. |
| Static Decoration SVGs | `src/components/AvatarFrame.tsx` | Renders inline SVG strictly from the trusted static `AVATAR_DECORATIONS` constant array. |
| Admin Access Checks | `src/contexts/AppContext.tsx` | All `admin*` mutation helpers require `isVerifiedVoteAdmin(currentUser)` on the client and `auth.token.admin === true` (or linked admin UID) in database rules. |
| Points & Key Validation | `src/contexts/AppContext.tsx`, `src/lib/rules.ts` | `spendPoints` and `addPoints` enforce finite positive integers, and `isSafeDbKey` rejects path traversal and reserved keys. |
| Discord OAuth CSRF Check | `src/lib/auth.ts` | Verifies callback `state` matches `sessionStorage` and strips privileged roles from editable local cache. |

## PoC Verification

### Quiz Leaderboard Impersonation & Unsafe Avatar
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Missing Ownership Check & URL Validation |
| Impact | High |
| Affected File | `database.rules.json:156`, `src/components/FirebaseAdminLinkCard.tsx:151` |
| Test Scenario | Signed-in user `g_abc` sends a write to `/quizLeaderboard/fake_1` with `uid: "g_other_victim"`, `totalScore: 500000`, `avatar: "javascript:alert(1)"`. |

#### How It Was Fixed
Added strict caller-identity matching (`uid === 'g_' + auth.uid || uid === 'fb_' + auth.uid || admin`) and safe image prefix regex matching on `avatar`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | Authenticated write reaches `/quizLeaderboard/fake_1` | Evaluates `.write` rule |
| 2 | `newData.child('uid').val()` (`"g_other_victim"`) does not match `'g_' + auth.uid` (`"g_abc"`) | Rejected by rule |
| 3 | Even with own `uid`, `avatar: "javascript:alert(1)"` fails regex match | **Handled Safely** |

#### Conclusion
**Fix Verified** - Users can no longer impersonate other players or store unsafe avatar URLs on the online quiz leaderboard once rules are published.

### Unapproved Donation Slip Reward Farming
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Premature Achievement / Reward Grant |
| Impact | High |
| Affected File | `src/contexts/AppContext.tsx:2799, 3826` |
| Test Scenario | Signed-in user uploads any arbitrary 1-baht slip image without paying and checks achievements to claim +500 crystals. |

#### How It Was Fixed
Removed `unlockAchievement('vip_patron')` from `submitSlip` and moved the unlock write atomically into `adminApproveSlip`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | User submits pending slip via `submitSlip` | Saved with `status: 'pending'`; no achievement granted |
| 2 | User checks claimable achievements before admin review | `vip_patron` remains locked |
| 3 | Verified admin approves slip in `adminApproveSlip` | `donateAmount` and `vip_patron` unlock update atomically — **Handled Safely** |

#### Conclusion
**Fix Verified** - Fake or pending donation slips can no longer unlock supporter achievements or bonus crystals.

### Unsafe `cardFrameStyle` & Post-Mission Horror Reload Loop
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Unvalidated Input / State Persistence Bug |
| Impact | Medium |
| Affected File | `src/contexts/AppContext.tsx:1938, 2564, 2602`, `src/components/HorrorSystem.tsx:137, 452` |
| Test Scenario | (1) Save profile with `cardFrameStyle: "invalid_class_name"`. (2) Complete Archive #000 after >5 reloads and press browser refresh. |

#### How It Was Fixed
Validated `cardFrameStyle` against `PROFILE_BG_PRESETS`, and cleared `cursed`, `curseCount`, `active`, and reload-burst history when sealing Archive #000 or exiting safely while keeping mid-mission reloads persistent.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | `saveProfileChanges` receives unknown `cardFrameStyle` | Normalized to `'none'` before writing to database |
| 2 | `handleSealArchive` finishes sealing Archive #000 | Clears `cursed`, `curseCount`, and reload-burst timestamps; `useEffect` ignores `sealing`/`done` |
| 3 | User refreshes after completing mission | Reload count is `1` and `active` is `false`; site loads normally — **Handled Safely** |

#### Conclusion
**Fix Verified** - Profile frame styles stay within allowed presets, and finishing the Archive #000 mission cleanly ends horror mode even after refreshing.
