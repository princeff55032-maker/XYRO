# XYRO Member App (Android & iOS)

Standalone Capacitor wrapper for the **XYRO Member Portal** (`https://xyro-murex.vercel.app/member`), including digital QR check-in passes, workout/diet splits, attendance history, and Razorpay renewals.

## Setup & Build

```bash
cd mobile-app
npm install
npx cap add android
npx cap add ios
npx cap sync
```

### Android (Google Play Store)
```bash
npx cap open android
```
In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (.aab)**.

### iOS (Apple App Store, requires macOS + Xcode)
```bash
npx cap open ios
```
In Xcode: Select **Any iOS Device**, then **Product → Archive** to upload to App Store Connect.

### App Icon
Copy your square 1024x1024 XYRO `X` logo (`../src-tauri/icons/icon.png` or higher-res asset) into `mobile-app/assets/icon.png` and run `npx @capacitor/assets generate` to populate Android/iOS launcher icons and splash screens.
