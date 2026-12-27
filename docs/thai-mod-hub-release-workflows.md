# Thai Mod Hub — GitHub Actions Release Workflows (Tag `latest`)

ลิงก์ดาวน์โหลดตรงถาวรบนหน้าเว็บ BGT (`Noisaki/BGT`) ทั้ง 4 แพลตฟอร์ม ชี้ไปยัง GitHub Releases แท็ก `latest` ของรีโป `Noisaki/thai-mod-hub-assets`:

| แพลตฟอร์ม | ชื่อไฟล์ที่ต้องตรงเป๊ะ | ลิงก์ถาวร |
| :--- | :--- | :--- |
| Windows | `Thai_Mod_Hub_Windows.exe` | `https://github.com/Noisaki/thai-mod-hub-assets/releases/latest/download/Thai_Mod_Hub_Windows.exe` |
| macOS | `Thai_Mod_Hub_macOS.zip` | `https://github.com/Noisaki/thai-mod-hub-assets/releases/latest/download/Thai_Mod_Hub_macOS.zip` |
| Linux | `Thai_Mod_Hub_Linux` | `https://github.com/Noisaki/thai-mod-hub-assets/releases/latest/download/Thai_Mod_Hub_Linux` |
| Android | `Thai_Mod_Hub_Android_APK.apk` | `https://github.com/Noisaki/thai-mod-hub-assets/releases/latest/download/Thai_Mod_Hub_Android_APK.apk` |

---

## ขั้นตอนตั้งค่าครั้งเดียวก่อนใช้ Workflow

1. สร้าง **Fine-grained Personal Access Token** ใน GitHub (`Settings → Developer settings → Personal access tokens → Fine-grained tokens`)
   - **Repository access:** เลือกเฉพาะ `Noisaki/thai-mod-hub-assets`
   - **Permissions:** `Contents` → **Read and write**
2. นำ Token ไปเพิ่มเป็น Repository Secret ชื่อ **`ASSETS_REPO_TOKEN`** ในทั้ง 2 รีโป:
   - `Noisaki/thai-mod-hub-source` → Settings → Secrets and variables → Actions → New repository secret
   - `Noisaki/thai-mod-hub-android` → Settings → Secrets and variables → Actions → New repository secret

> **ข้อดีของการใช้ `gh release upload latest <file> --clobber`:**
> เวลารีโป Desktop กับ Android บิลด์แยกกัน แต่ละระบบจะอัปเดตเฉพาะไฟล์ของตัวเองใน Release แท็ก `latest` โดย**ไม่ลบไฟล์ของแพลตฟอร์มอื่นทิ้ง** และ URL `/releases/latest/download/...` จะใช้งานได้ตลอดโดยไม่ต้องแก้ลิงก์อีกครับ

---

## 1) `Noisaki/thai-mod-hub-source` (Windows / macOS / Linux)

คัดลอกไปใส่ไว้ในไฟล์ `.github/workflows/release-desktop.yml` ของรีโป `Noisaki/thai-mod-hub-source`:

```yaml
name: Build & Publish Desktop Release

on:
  push:
    branches: [main]
    tags: ['v*']
  workflow_dispatch:

concurrency:
  group: tmh-assets-release-desktop
  cancel-in-progress: false

jobs:
  build-and-upload:
    name: Build (${{ matrix.platform }})
    runs-on: ${{ matrix.os }}
    strategy:
      fail-fast: false
      matrix:
        include:
          - platform: windows
            os: windows-latest
            asset_name: Thai_Mod_Hub_Windows.exe
          - platform: macos
            os: macos-latest
            asset_name: Thai_Mod_Hub_macOS.zip
          - platform: linux
            os: ubuntu-latest
            asset_name: Thai_Mod_Hub_Linux

    steps:
      - name: Checkout source
        uses: actions/checkout@v4

      # ----------------------------------------------------------------
      # Replace or keep your existing build step below.
      # Make sure the final output file is copied/renamed to:
      #   dist-release/${{ matrix.asset_name }}
      # ----------------------------------------------------------------
      - name: Stage release binary
        shell: bash
        run: |
          mkdir -p dist-release
          # ตัวอย่าง PyInstaller:
          #   Windows: cp dist/*.exe dist-release/Thai_Mod_Hub_Windows.exe
          #   macOS:   ditto -c -k --sequesterRsrc --keepParent dist/*.app dist-release/Thai_Mod_Hub_macOS.zip
          #   Linux:   cp dist/Thai_Mod_Hub dist-release/Thai_Mod_Hub_Linux
          #
          # ตัวอย่าง Electron Builder:
          #   Windows: cp dist/*.exe dist-release/Thai_Mod_Hub_Windows.exe
          #   macOS:   cp dist/*.zip dist-release/Thai_Mod_Hub_macOS.zip
          #   Linux:   cp dist/*.AppImage dist-release/Thai_Mod_Hub_Linux

          if [ ! -f "dist-release/${{ matrix.asset_name }}" ]; then
            echo "::error::ไม่พบไฟล์ dist-release/${{ matrix.asset_name }} — กรุณาปรับขั้นตอน copy/rename ให้ตรงกับชื่อไฟล์บิลด์จริงของโปรเจกต์"
            exit 1
          fi

      - name: Ensure latest release exists & upload asset
        shell: bash
        env:
          GH_TOKEN: ${{ secrets.ASSETS_REPO_TOKEN }}
          TARGET_REPO: Noisaki/thai-mod-hub-assets
          TAG: latest
          ASSET_PATH: dist-release/${{ matrix.asset_name }}
        run: |
          if ! gh release view "$TAG" --repo "$TARGET_REPO" >/dev/null 2>&1; then
            gh release create "$TAG" \
              --repo "$TARGET_REPO" \
              --latest \
              --title "Thai Mod Hub (Latest)" \
              --notes "Automated rolling release for Windows, macOS, Linux, and Android."
          fi
          gh release upload "$TAG" "$ASSET_PATH" \
            --repo "$TARGET_REPO" \
            --clobber
          gh release edit "$TAG" \
            --repo "$TARGET_REPO" \
            --latest
```

---

## 2) `Noisaki/thai-mod-hub-android` (Android APK)

คัดลอกไปใส่ไว้ในไฟล์ `.github/workflows/release-android.yml` ของรีโป `Noisaki/thai-mod-hub-android`:

```yaml
name: Build & Publish Android APK

on:
  push:
    branches: [main]
    tags: ['v*']
  workflow_dispatch:

concurrency:
  group: tmh-assets-release-android
  cancel-in-progress: false

jobs:
  build-android:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout android repo
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4

      - name: Build APK
        run: |
          chmod +x ./gradlew
          ./gradlew assembleRelease

      - name: Rename APK for permanent release link
        run: |
          mkdir -p dist-release
          APK_FILE=$(find app/build/outputs/apk/release -name "*.apk" | head -n 1)
          if [ -z "$APK_FILE" ]; then
            echo "::error::ไม่พบไฟล์ .apk ใน app/build/outputs/apk/release"
            exit 1
          fi
          cp "$APK_FILE" dist-release/Thai_Mod_Hub_Android_APK.apk

      - name: Ensure latest release exists & upload APK
        env:
          GH_TOKEN: ${{ secrets.ASSETS_REPO_TOKEN }}
          TARGET_REPO: Noisaki/thai-mod-hub-assets
          TAG: latest
          ASSET_PATH: dist-release/Thai_Mod_Hub_Android_APK.apk
        run: |
          if ! gh release view "$TAG" --repo "$TARGET_REPO" >/dev/null 2>&1; then
            gh release create "$TAG" \
              --repo "$TARGET_REPO" \
              --latest \
              --title "Thai Mod Hub (Latest)" \
              --notes "Automated rolling release for Windows, macOS, Linux, and Android."
          fi
          gh release upload "$TAG" "$ASSET_PATH" \
            --repo "$TARGET_REPO" \
            --clobber
          gh release edit "$TAG" \
            --repo "$TARGET_REPO" \
            --latest
```

> หมายเหตุ: หากไฟล์บิลด์จริงใช้ `assembleDebug` แทน `assembleRelease` หรือยังไม่ได้ตั้งค่า Keystore signing ให้เปลี่ยนเป็น `./gradlew assembleDebug` และเปลี่ยนพาธค้นหาเป็น `app/build/outputs/apk/debug` ได้เลยครับ
