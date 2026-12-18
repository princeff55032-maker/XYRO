# XYRO Member App (Android & iOS)

Standalone Capacitor wrapper for the **XYRO Member Portal** (`https://xyro-murex.vercel.app/member`), including digital QR check-in passes, workout/diet splits, attendance history, Razorpay renewals, and an offline fallback screen (`www/offline.html`).

## Option 1: Build Android `.apk` in GitHub Cloud (No Android Studio Required)

1. Push `mobile-app/` and `.github/workflows/build-android.yml` to `main`.
2. Open **GitHub → Actions → Build XYRO Member Android APK** (or click **Run workflow**).
3. Download **`xyro-member-android-apk`** from the workflow run artifacts, extract `app-debug.apk`, and install on any Android phone.

## Option 2: Build Locally in Android Studio / Xcode

```bash
cd mobile-app
npm install
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (.aab)** for Google Play Store.
