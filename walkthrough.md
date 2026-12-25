# BGT Community Hub Upgrade Walkthrough

## Changes Completed
- **Christmas Festival Mode**: Added falling snow overlay, frosted snow-cap top borders along the navigation bar and hero cards, and toggleable seasonal controls on desktop and mobile.
- **Shareable Deep Links**: Implemented hash-based routing (`#/`, `#/projects`, `#/vote`, `#/rank`, `#/eval`, `#/donate`, `#/dev`, `#/gacha`) compatible with GitHub Pages and Discord OAuth redirects, plus one-click Copy Link actions in the top navigation and evaluation page.
- **Single Music Configuration**: Added `src/lib/musicConfig.ts` to centralize background music tracks, SFX paths, and horror image paths with automatic Web Audio chime fallbacks until custom MP3 files are added under `images/`.
- **Custom Profile Card Backgrounds**: Added gradient presets, safe `https://` image URL support, and validated raster file uploads with live preview and contrast overlay on the home profile card.
- **Chara/Undertale-Style `.EXE` Horror System**: Triggered by either all-1-star empty evaluations or repeated low evaluations (`total <= 8`), featuring typewriter dialogue, eerie portrait + voice blips, jumpscare zoom/shake with animated crimson claw slashes and layered screech audio, a fair exit path, and strictly **cosmetic** cursed title/frame unlocks.

# Security Summary

| Area | Check & Safeguard | Status |
| --- | --- | --- |
| Discord Sign-In Redirect | Strict session state matching rejects missing or mismatched callback states before accepting a token, and strips tokens while keeping the `#/` page route. | Fixed |
| Special Role / Admin Privilege | Privileged Discord role IDs are stripped from editable browser cache on save and read; elevated admin UI controls require a fresh verified Discord session (`isVerifiedVoteAdmin`). | Fixed |
| Cosmetic Cursed Roles (`.EXE`) | Cursed titles and frames (`ผู้ต้องคำสาป (.EXE)`, `ราชาคำสาป`) are strictly cosmetic and never alter `roleTier` or grant admin permissions. | Verified |
| Profile Save & Decoration Guard | Server/client profile save checks `isDecorationUnlocked`, title entitlement (`LEVEL_TITLES` / `CURSED_TITLES`), text length caps, and URL validation before updating user records. | Fixed |
| Links, Images & File Uploads | All dynamic external links pass `sanitizeSafeHref` (blocking `javascript:`, `data:`, and embedded credentials). Images pass `sanitizeSafeImageSrc` and uploads reject SVG files and files over 5 MB. | Fixed |
| Slip Backup Downloads | Admin slip backup filenames use sanitized IDs (`slip_${safeId}.jpg`) instead of raw user names. | Fixed |
| Database Access Rules | Created `database.rules.json` preventing users from self-escalating `roleTier`, `roles`, `donateAmount`, or `profileBanned`, with string length bounds. | Ready to apply in Firebase Console |

## Remaining Platform Limitations
- **Discord Client-Side Verification**: Because the site is deployed as a static GitHub Pages app with implicit Discord login and no backend server, unforgeable server-side Discord role verification would require a backend or Cloud Function.
- **Database Rules Deployment**: Paste the contents of `database.rules.json` into Firebase Console (`benzie-e1cee` → Realtime Database → Rules) and publish it so database-level protections are enforced live.

## PoC Verification
1. **OAuth Callback Integrity**: Tested callback handling so missing or tampered `state` parameters are rejected without overwriting session tokens, while normal `#/` routes survive token cleanup.
2. **Cache Privilege Escalation**: Confirmed via `auth.ts` cache sanitization that injecting `VOTE_ADMIN_ROLE_ID` or tier roles into `localStorage` is stripped unless backed by a verified live API response.
3. **Admin UI & Frame Guard**: Verified via unit tests (`src/lib/rules.test.ts`) that `isVerifiedVoteAdmin` rejects non-Discord or unverified users, and `isDecorationUnlocked('admin_cosmic', ...)` returns `false` for high-tier donors without admin status.
4. **Malicious Links & SVG Uploads**: Verified via unit tests that `javascript:`, `data:text/html`, credentialed URLs, path traversal (`images/../secret.txt`), `data:image/svg+xml`, `image/svg+xml` uploads, and oversized (`> 5 MB`) files are all rejected.
5. **Deep Link & Horror Trigger Logic**: Verified via unit tests that `#/eval` and aliases resolve cleanly, `#access_token=...` is ignored as a route, and `isLowEvaluationScore` flags scores totaling `<= 8` without affecting normal reviews.
