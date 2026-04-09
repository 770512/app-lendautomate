# Mobile App Deployment Guide

## Prerequisites

- Node.js 18+ and pnpm installed
- Expo CLI: `npm install -g eas-cli`
- Apple Developer Account (for iOS)
- Google Play Developer Account (for Android)
- EAS Account (free tier available)

## Step 1: Configure EAS

### Initialize EAS Project

```bash
cd packages/mobile
eas init --id YOUR_EAS_PROJECT_ID
```

### Update eas.json

Configure your build profiles in `eas.json`:

```json
{
  "cli": {
    "version": ">= 5.0.0"
  },
  "build": {
    "preview": {
      "distribution": "internal",
      "ios": {
        "buildType": "release"
      },
      "android": {
        "buildType": "release"
      }
    },
    "production": {
      "distribution": "store",
      "ios": {
        "buildType": "release"
      },
      "android": {
        "buildType": "release"
      }
    }
  }
}
```

## Step 2: Configure App Credentials

### iOS Configuration

```bash
# Set up iOS credentials
eas credentials configure --platform ios

# Follow prompts to:
# 1. Create or select Apple Developer account
# 2. Generate provisioning profiles
# 3. Create signing certificates
```

### Android Configuration

```bash
# Set up Android credentials
eas credentials configure --platform android

# Follow prompts to:
# 1. Create or select Google Play account
# 2. Generate upload key
# 3. Configure keystore
```

## Step 3: Build for TestFlight/Play Store Beta

### Build iOS for TestFlight

```bash
# Build for TestFlight (internal testing)
eas build --platform ios --profile preview

# Wait for build to complete (typically 10-15 minutes)
# You'll receive a link to TestFlight
```

### Build Android for Play Store Beta

```bash
# Build for Play Store internal testing
eas build --platform android --profile preview

# Wait for build to complete (typically 5-10 minutes)
# You'll receive a link to Google Play Console
```

## Step 4: Submit to TestFlight

### Create TestFlight Beta Group

1. Go to [App Store Connect](https://appstoreconnect.apple.com)
2. Select your app
3. Go to TestFlight → iOS Builds
4. Select the latest build
5. Click "Add for Testing"
6. Create a new beta group or add to existing group
7. Send invitations to loan officers

### Monitor TestFlight Feedback

- Check crash logs in Xcode Organizer
- Review tester feedback in App Store Connect
- Monitor performance metrics

## Step 5: Submit to Google Play Beta

### Create Play Store Beta Group

1. Go to [Google Play Console](https://play.google.com/console)
2. Select your app
3. Go to Release → Internal testing
4. Upload the latest Android build
5. Create a beta group or add to existing group
6. Send invitations to loan officers

### Monitor Play Store Feedback

- Check crash logs in Google Play Console
- Review tester feedback and ratings
- Monitor performance metrics

## Step 6: Gather Feedback

### Feedback Collection

- Set up in-app feedback form
- Monitor crash reports
- Track feature requests
- Collect performance metrics

### Key Metrics to Monitor

- Crash rate (target: <1%)
- Session length
- Feature usage
- Offline sync success rate
- Document upload success rate
- Push notification delivery rate

## Step 7: Production Release

### Prepare for Production

```bash
# Build for production
eas build --platform ios --profile production
eas build --platform android --profile production
```

### Submit to App Stores

```bash
# Submit iOS to App Store
eas submit --platform ios --latest

# Submit Android to Play Store
eas submit --platform android --latest
```

### App Store Review

- iOS: 1-3 days review time
- Android: 2-4 hours review time

## Troubleshooting

### Build Failures

**Issue**: Build fails with "Provisioning profile not found"
- **Solution**: Run `eas credentials configure --platform ios` and regenerate profiles

**Issue**: Build fails with "Keystore not found"
- **Solution**: Run `eas credentials configure --platform android` and regenerate keystore

### Deployment Issues

**Issue**: App crashes on launch
- **Solution**: Check crash logs in Xcode Organizer or Google Play Console
- Verify FCM configuration and API keys
- Check database connectivity

**Issue**: Offline sync not working
- **Solution**: Verify SQLite database is initialized
- Check network status detection
- Review sync engine logs

## Environment Variables

Set these in your `.env.production`:

```
REACT_APP_API_URL=https://api.lendautomate.com
REACT_APP_FCM_SERVER_KEY=YOUR_FCM_SERVER_KEY
REACT_APP_FCM_SENDER_ID=YOUR_FCM_SENDER_ID
```

## Continuous Deployment

### GitHub Actions Workflow

Create `.github/workflows/mobile-deploy.yml`:

```yaml
name: Mobile App Deployment

on:
  push:
    branches: [main]
    paths:
      - 'packages/mobile/**'

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: pnpm install
      - run: eas build --platform ios --profile preview
      - run: eas build --platform android --profile preview
```

## Support

For issues or questions:
- Check EAS documentation: https://docs.expo.dev/eas/
- Review Expo forums: https://forums.expo.dev/
- Contact EAS support: support@expo.dev
