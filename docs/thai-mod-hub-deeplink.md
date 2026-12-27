# คู่มือการรองรับ Deep Link `thaimodhub://install?game=<id>`

หน้าเว็บ BGT ส่งลิงก์รูปแบบเดียวกันทั้งคอมและมือถือ:

```text
thaimodhub://install?game=<game_id>
```

ตัวอย่าง:
- `thaimodhub://install?game=after_class`
- `thaimodhub://install?game=arcane_shop`

---

## 1. ฝั่ง PC (`Noisaki/thai-mod-hub-source`)

### แบบ A: Electron (หากแอปใช้ Electron)

วางโค้ดนี้ในไฟล์ `main.js` / `main.ts`:

```js
const { app, BrowserWindow } = require('electron');
const path = require('path');

const PROTOCOL = 'thaimodhub';
const SAFE_GAME_ID = /^[a-zA-Z0-9_-]{1,80}$/;

function parseGameIdFromUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== `${PROTOCOL}:` || parsed.hostname !== 'install') return null;
    const gameId = (parsed.searchParams.get('game') || '').trim();
    return SAFE_GAME_ID.test(gameId) ? gameId : null;
  } catch {
    return null;
  }
}

let pendingGameId = null;
let mainWindow = null;

function dispatchGameInstall(gameId) {
  if (!gameId) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    mainWindow.webContents.send('deeplink:install-game', gameId);
  } else {
    pendingGameId = gameId;
  }
}

// 1) ลงทะเบียน protocol thaimodhub:// กับ Windows / macOS
if (process.defaultApp && process.argv.length >= 2) {
  app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [path.resolve(process.argv[1])]);
} else {
  app.setAsDefaultProtocolClient(PROTOCOL);
}

// 2) ป้องกันการเปิดแอปซ้อน (Single Instance) และรับลิงก์จากหน้าเว็บ
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const deepLink = argv.find((arg) => arg.startsWith(`${PROTOCOL}://`));
    if (deepLink) dispatchGameInstall(parseGameIdFromUrl(deepLink));
  });

  app.on('open-url', (event, url) => {
    event.preventDefault();
    dispatchGameInstall(parseGameIdFromUrl(url));
  });

  app.whenReady().then(() => {
    // ตรวจสอบกรณีเปิดแอปครั้งแรกผ่าน Deep Link
    const startupLink = process.argv.find((arg) => arg.startsWith(`${PROTOCOL}://`));
    if (startupLink) pendingGameId = parseGameIdFromUrl(startupLink);

    mainWindow = new BrowserWindow({
      width: 1120,
      height: 760,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    mainWindow.loadFile('index.html');
    mainWindow.webContents.once('did-finish-load', () => {
      if (pendingGameId) {
        dispatchGameInstall(pendingGameId);
        pendingGameId = null;
      }
    });
  });
}
```

ใน `preload.js`:

```js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('thaiModHub', {
  onDeepLinkInstall: (callback) => {
    ipcRenderer.on('deeplink:install-game', (_event, gameId) => callback(gameId));
  },
});
```

---

### แบบ B: Python + Windows Registry (หากแอปใช้ Python / PyInstaller / CustomTkinter)

```python
import re
import sys
import winreg
from urllib.parse import urlparse, parse_qs

PROTOCOL = "thaimodhub"
SAFE_GAME_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{1,80}$")


def register_windows_protocol(exe_path: str | None = None) -> None:
    """ลงทะเบียน thaimodhub:// ใน HKCU (ไม่ต้องใช้สิทธิ์ Administrator)"""
    target = exe_path or sys.executable
    command = f'"{target}" "%1"' if getattr(sys, "frozen", False) else f'"{sys.executable}" "{sys.argv[0]}" "%1"'

    base_key = rf"Software\Classes\{PROTOCOL}"
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, base_key) as key:
        winreg.SetValueEx(key, "", 0, winreg.REG_SZ, "URL:Thai Mod Hub Protocol")
        winreg.SetValueEx(key, "URL Protocol", 0, winreg.REG_SZ, "")

    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, rf"{base_key}\shell\open\command") as cmd_key:
        winreg.SetValueEx(cmd_key, "", 0, winreg.REG_SZ, command)


def parse_deeplink_game_id(argv: list[str]) -> str | None:
    for arg in argv[1:]:
        if not arg.startswith(f"{PROTOCOL}://"):
            continue
        parsed = urlparse(arg)
        if parsed.scheme != PROTOCOL or parsed.netloc != "install":
            continue
        game_id = (parse_qs(parsed.query).get("game", [""])[0]).strip()
        if SAFE_GAME_ID_RE.match(game_id):
            return game_id
    return None


if __name__ == "__main__":
    register_windows_protocol()
    pending_game = parse_deeplink_game_id(sys.argv)
    # ถ้า pending_game มีค่า ให้เปิดหน้าเกมนั้นและเริ่มเตรียมติดตั้งอัตโนมัติ
    if pending_game:
        print(f"Open & install game: {pending_game}")
```

---

## 2. ฝั่ง Android (`Noisaki/thai-mod-hub-android`)

### 2.1 เพิ่ม `<intent-filter>` ใน `AndroidManifest.xml`

```xml
<activity
    android:name=".MainActivity"
    android:exported="true"
    android:launchMode="singleTop">

    <intent-filter>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.LAUNCHER" />
    </intent-filter>

    <!-- รับลิงก์ thaimodhub://install?game=<id> จากเบราว์เซอร์ -->
    <intent-filter>
        <action android:name="android.intent.action.VIEW" />
        <category android:name="android.intent.category.DEFAULT" />
        <category android:name="android.intent.category.BROWSABLE" />
        <data
            android:scheme="thaimodhub"
            android:host="install" />
    </intent-filter>
</activity>
```

### 2.2 รับค่าใน `MainActivity.kt` (Kotlin / Jetpack Compose)

```kotlin
package com.noisaki.thaimodhub

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.mutableStateOf

class MainActivity : ComponentActivity() {
    private val safeGameId = Regex("^[a-zA-Z0-9_-]{1,80}$")
    private val pendingInstallGameId = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleDeepLink(intent)

        setContent {
            val gameToInstall = pendingInstallGameId.value
            // ส่ง gameToInstall เข้าไปในหน้า App / ViewModel ของคุณ
            // เมื่อเริ่มเปิดหน้าต่างติดตั้งแล้วให้รีเซ็ตค่าเป็น null:
            // onConsumeInstall = { pendingInstallGameId.value = null }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleDeepLink(intent)
    }

    private fun handleDeepLink(intent: Intent?) {
        val data = intent?.data ?: return
        if (data.scheme != "thaimodhub" || data.host != "install") return
        val gameId = data.getQueryParameter("game")?.trim() ?: return
        if (safeGameId.matches(gameId)) {
            pendingInstallGameId.value = gameId
        }
    }
}
```
