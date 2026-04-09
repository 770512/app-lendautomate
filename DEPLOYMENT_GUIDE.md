# Mortgage Automator Mobile App - Deployment Guide

## Overview

This guide provides step-by-step instructions for deploying the Mortgage Automator React Native mobile app to TestFlight (iOS) and Google Play Store (Android) beta channels using EAS Build.

## Prerequisites

### Required Accounts & Credentials

1. **Expo/EAS Account**
   - Sign up at https://expo.dev
   - Create a new organization for your project
   - Note your Expo username and access token

2. **Apple Developer Account**
   - Required for iOS TestFlight deployment
   - Annual fee: $99 USD
   - Sign up at https://developer.apple.com
   - Create an App ID: `com.lendautomate.mobile`
   - Create provisioning profiles for development and distribution

3. **Google Play Console Account**
   - Required for Android Play Store deployment
   - One-time fee: $25 USD
   - Sign up at https://play.google.com/console
   - Create an app: `Mortgage Automator`
   - Generate signing key for app signing

4. **Code Signing Certificates**
   - iOS: Apple distribution certificate and provisioning profile
   - Android: Keystore file with signing key

### Software Requirements

- Node.js v18+ (we use v22.13.0)
- pnpm v8+
- EAS CLI v5.0.0+
- macOS for iOS builds (or use EAS cloud builds)

## Installation & Setup

### 1. Install EAS CLI

```bash
npm install -g eas-cli
eas --version  # Should show v5.0.0+
```

### 2. Authenticate with Expo

```bash
eas login
# Enter your Expo username and password
# Or use: eas login --username <username> --password <password>
```

### 3. Link Project to EAS

```bash
cd /home/ubuntu/mortgage-automator/packages/mobile
eas project:info
# If not linked, run: eas project:create
```

### 4. Configure Apple Developer Credentials

#### Option A: Automatic Credential Management (Recommended)

```bash
eas credentials
# Select: iOS
# Select: Production
# Follow prompts to create/upload certificates
```

#### Option B: Manual Certificate Setup

1. Go to Apple Developer Portal
2. Create App ID: `com.lendautomate.mobile`
3. Create Distribution Certificate
4. Create Provisioning Profile for App Store
5. Download and save locally
6. Upload to EAS:
   ```bash
   eas credentials --platform ios
   ```

### 5. Configure Android Signing Key

#### Option A: Automatic Key Generation (Recommended)

```bash
eas credentials
# Select: Android
# Select: Production
# Follow prompts to generate keystore
```

#### Option B: Manual Keystore Setup

1. Generate keystore (if you don't have one):
   ```bash
   keytool -genkey -v -keystore mortgage-automator.keystore \
     -keyalg RSA -keysize 2048 -validity 10000 \
     -alias mortgage-automator
   ```

2. Upload to EAS:
   ```bash
   eas credentials --platform android
   ```

## Building the App

### Build Configuration

The `eas.json` file defines build profiles:

```json
{
  "build": {
    "preview": {
      "android": { "buildType": "apk" },
      "ios": { "buildType": "simulator" }
    },
    "production": {
      "android": { "buildType": "aab" }
    }
  }
}
```

- **preview**: For testing (APK for Android, simulator for iOS)
- **production**: For store submission (AAB for Android)

### Build Commands

#### Build Preview (Testing)

```bash
cd /home/ubuntu/mortgage-automator/packages/mobile

# Build iOS preview
eas build --platform ios --profile preview

# Build Android preview
eas build --platform android --profile preview

# Build both
eas build --platform all --profile preview
```

#### Build for Production

```bash
# Build iOS for TestFlight
eas build --platform ios --profile production

# Build Android for Play Store
eas build --platform android --profile production

# Build both
eas build --platform all --profile production
```

### Monitor Build Progress

```bash
# View build status
eas build:list

# Watch specific build
eas build:view <build-id>

# Get build logs
eas build:log <build-id>
```

## Submitting to App Stores

### Submit to TestFlight (iOS)

```bash
# Automatic submission (recommended)
eas submit --platform ios --latest

# Or submit specific build
eas submit --platform ios --id <build-id>
```

**Manual Steps in App Store Connect:**
1. Go to TestFlight > Builds
2. Select the build
3. Add beta testers
4. Configure beta testing details
5. Submit for review (optional)

### Submit to Play Store (Android)

```bash
# Submit to internal testing track
eas submit --platform android --latest --track internal

# Or submit to closed beta
eas submit --platform android --latest --track beta

# Or submit to production
eas submit --platform android --latest --track production
```

**Manual Steps in Google Play Console:**
1. Go to Testing > Internal testing
2. View the uploaded build
3. Add testers via email
4. Configure release notes
5. Publish to track

## Automated Deployment Script

Use the provided deployment script to automate the build and submission process:

```bash
cd /home/ubuntu/mortgage-automator

# Build and submit preview (testing)
./packages/mobile/scripts/deploy.sh all preview

# Build and submit production
./packages/mobile/scripts/deploy.sh all production

# Build and submit iOS only
./packages/mobile/scripts/deploy.sh ios preview

# Build and submit Android only
./packages/mobile/scripts/deploy.sh android preview
```

## Testing the Builds

### iOS TestFlight Testing

1. **Add Testers:**
   - Go to App Store Connect > TestFlight > Testers
   - Click "+" to add internal or external testers
   - Enter email addresses
   - Send invitations

2. **Install on Device:**
   - Testers receive email with TestFlight link
   - Open link on iOS device
   - Tap "Install" to download app
   - App appears in TestFlight app

3. **Monitor Feedback:**
   - Testers can submit crash logs and feedback
   - View in App Store Connect > TestFlight > Feedback

### Android Play Store Testing

1. **Add Testers:**
   - Go to Google Play Console > Testing > Internal testing
   - Click "Manage testers"
   - Add tester email addresses
   - Send invitations

2. **Install on Device:**
   - Testers receive email with Play Store link
   - Open link on Android device
   - Tap "Join" to become tester
   - App appears in Play Store with "Install" button

3. **Monitor Feedback:**
   - Testers can submit reviews and crash reports
   - View in Google Play Console > Testing > Feedback

## Troubleshooting

### Build Failures

**Issue: "Credentials not found"**
```bash
# Solution: Configure credentials
eas credentials
```

**Issue: "Build timeout"**
```bash
# Solution: Check build logs
eas build:log <build-id>

# Common causes:
# - Slow internet connection
# - Large app size
# - Missing dependencies
```

**Issue: "Code signing failed"**
```bash
# Solution: Regenerate certificates
eas credentials --platform ios --clear
eas credentials --platform ios
```

### Submission Failures

**Issue: "App rejected by TestFlight"**
- Check App Store Connect for rejection reason
- Fix issues and rebuild
- Resubmit

**Issue: "Play Store submission failed"**
- Check Google Play Console for error
- Fix issues and rebuild
- Resubmit

## Version Management

Update version numbers before each build:

```json
// app.json
{
  "expo": {
    "version": "0.1.0",
    "ios": { "buildNumber": "1" },
    "android": { "versionCode": 1 }
  }
}
```

**Increment for each build:**
- Patch release: 0.1.0 → 0.1.1
- Minor release: 0.1.0 → 0.2.0
- Major release: 0.1.0 → 1.0.0

## Post-Deployment Checklist

- [ ] Credentials configured in EAS
- [ ] Build profiles updated in eas.json
- [ ] Version numbers incremented in app.json
- [ ] All dependencies installed (pnpm install)
- [ ] Code tested locally (npm test)
- [ ] Build successful (eas build:list)
- [ ] App submitted to TestFlight
- [ ] App submitted to Play Store
- [ ] Beta testers invited
- [ ] Monitoring setup for crash logs
- [ ] Feedback collection configured

## Monitoring & Analytics

### Crash Reporting

- **iOS**: Xcode Organizer or App Store Connect
- **Android**: Google Play Console or Firebase Crashlytics

### User Analytics

- **Firebase Analytics**: Configured in app
- **Segment**: Optional integration
- **Amplitude**: Optional integration

### Performance Monitoring

- **Sentry**: Error tracking
- **Firebase Performance**: App performance metrics
- **Datadog**: Infrastructure monitoring

## Next Steps

1. **Configure credentials** (Apple Developer + Google Play Console)
2. **Run first build**: `eas build --platform all --profile preview`
3. **Submit to beta channels**: `eas submit --platform all --latest`
4. **Invite testers**: Add email addresses in TestFlight/Play Store
5. **Monitor feedback**: Check crash logs and user feedback
6. **Iterate**: Fix issues and deploy new builds

## Support & Resources

- **EAS Documentation**: https://docs.expo.dev/eas
- **Expo CLI Reference**: https://docs.expo.dev/eas/cli
- **App Store Connect**: https://appstoreconnect.apple.com
- **Google Play Console**: https://play.google.com/console
- **React Native Docs**: https://reactnative.dev

## Deployment History

| Version | Platform | Build Date | Status | Notes |
|---------|----------|-----------|--------|-------|
| 0.1.0 | iOS | - | Pending | Initial build |
| 0.1.0 | Android | - | Pending | Initial build |

---

**Last Updated**: April 9, 2026
**Maintained By**: Mortgage Automator Team
