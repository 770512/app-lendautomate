# Build & Submission - Quick Reference Card

## 🚀 Quick Start (Copy & Paste)

### 1. Setup (Run Once)
```bash
# Install tools
npm install -g eas-cli pnpm

# Navigate to project
cd /path/to/mortgage-automator/packages/mobile

# Login to Expo
eas login
# Username: vivghai
# Password: ShriSai123$

# Create/link EAS project
eas project:info
# If not linked: eas project:create --name "Mortgage Automator Mobile"

# Install dependencies
cd /path/to/mortgage-automator
pnpm install
```

### 2. Generate Builds (30 minutes)
```bash
# Navigate to mobile directory
cd /path/to/mortgage-automator/packages/mobile

# Build iOS (10-15 minutes)
eas build --platform ios --profile production --wait

# Build Android (10-15 minutes)
eas build --platform android --profile production --wait

# Or build both simultaneously
eas build --platform all --profile production --wait
```

### 3. Download Builds
- iOS: `.ipa` file (45-55 MB)
- Android: `.aab` file (40-50 MB)
- Download from Expo dashboard or terminal links

### 4. Submit to App Stores
- **iOS**: Upload `.ipa` to App Store Connect via Transporter
- **Android**: Upload `.aab` to Google Play Console
- See COMPLETE_BUILD_SUBMISSION_GUIDE.md for detailed steps

---

## 📋 Pre-Build Checklist

- [ ] Expo account created (vivghai)
- [ ] EAS CLI installed (`eas --version`)
- [ ] Logged in to Expo (`eas whoami`)
- [ ] Project linked (`eas project:info`)
- [ ] Dependencies installed (`pnpm install`)
- [ ] app.json has correct identifiers:
  - iOS: `com.lendautomate.mobile`
  - Android: `com.lendautomate.mobile`
- [ ] eas.json is valid
- [ ] Version updated in app.json (if rebuilding)

---

## 🔧 Useful Commands

```bash
# Authentication
eas login                          # Login to Expo
eas logout                         # Logout
eas whoami                         # Check current user

# Project Management
eas project:info                   # View project details
eas project:create --name "Name"   # Create new project

# Building
eas build --platform ios --profile production --wait
eas build --platform android --profile production --wait
eas build --platform all --profile production --wait

# Monitoring
eas build:list                     # List all builds
eas build:view <build-id>          # View build details
eas build:log <build-id>           # View build logs (if failed)

# Credentials
eas credentials --platform ios     # View/manage iOS credentials
eas credentials --platform android # View/manage Android credentials
eas credentials --clear            # Clear credentials
```

---

## 📱 App Store Submission Checklist

### App Store Connect (iOS)
- [ ] Create app in App Store Connect
- [ ] Fill in app metadata (name, description, category)
- [ ] Add app icon (1024×1024 PNG)
- [ ] Add screenshots (2-5 per device size)
- [ ] Upload .ipa via Transporter
- [ ] Add internal testers
- [ ] Send invitations

### Google Play Console (Android)
- [ ] Create app in Google Play Console
- [ ] Fill in app metadata (name, description, category)
- [ ] Add app icon (512×512 PNG)
- [ ] Add feature graphic (1024×500 PNG)
- [ ] Add screenshots (4-6, 1080×1920 PNG)
- [ ] Upload .aab file
- [ ] Add internal testers
- [ ] Send invitations

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| Build fails | `eas build:log <build-id>` to see error details |
| Not logged in | `eas login` and enter credentials |
| Project not linked | `eas project:create --name "Mortgage Automator Mobile"` |
| Version already exists | Update version in app.json and rebuild |
| Upload fails | Verify file format (.ipa for iOS, .aab for Android) |
| Transporter won't upload | Verify bundle ID matches: `com.lendautomate.mobile` |

---

## 📂 Important Files

| File | Location | Purpose |
|------|----------|---------|
| app.json | `packages/mobile/app.json` | App metadata & config |
| eas.json | `packages/mobile/eas.json` | Build profiles |
| icon.png | `packages/mobile/assets/icon.png` | App icon |
| iOS build | `Mortgage-Automator-0.1.0.ipa` | Upload to App Store |
| Android build | `Mortgage-Automator-0.1.0.aab` | Upload to Play Store |

---

## 🔑 Account Credentials

| Service | Username | Notes |
|---------|----------|-------|
| Expo | vivghai | For EAS builds |
| Apple Developer | [Your Apple ID] | For App Store |
| Google Play | [Your Google Account] | For Play Store |

---

## ⏱️ Timeline

| Step | Time | Status |
|------|------|--------|
| Setup (one-time) | 15 min | ⏳ |
| Build iOS | 15 min | ⏳ |
| Build Android | 15 min | ⏳ |
| Submit to App Store | 20 min | ⏳ |
| Submit to Play Store | 20 min | ⏳ |
| **Total** | **90 min** | |

---

## 📚 Full Documentation

For detailed step-by-step instructions, see:
- **COMPLETE_BUILD_SUBMISSION_GUIDE.md** - Full guide with screenshots
- **EXPO_ACCOUNT_SETUP_GUIDE.md** - Detailed Expo setup
- **BUILD_SUBMISSION_WORKFLOW.md** - Visual workflow diagram

---

## 🆘 Support

- **Expo Docs**: https://docs.expo.dev
- **EAS Build**: https://docs.expo.dev/eas-update/introduction
- **App Store Connect**: https://appstoreconnect.apple.com
- **Google Play Console**: https://play.google.com/console

---

**Last Updated**: April 9, 2026
**Version**: 1.0
