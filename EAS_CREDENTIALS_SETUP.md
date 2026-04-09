# EAS Credentials Setup Guide

## Quick Start

This guide provides step-by-step instructions for setting up credentials to deploy the Mortgage Automator mobile app to TestFlight and Google Play Store using EAS Build.

## Prerequisites

- EAS CLI installed: `npm install -g eas-cli`
- Expo account: https://expo.dev
- Apple Developer account (for iOS)
- Google Play Console account (for Android)

## Step 1: Create Expo Account & Organization

1. Go to https://expo.dev and sign up
2. Create a new organization for your project
3. Note your organization name and username

## Step 2: Link Project to EAS

```bash
cd /home/ubuntu/mortgage-automator/packages/mobile

# Check if project is linked
eas project:info

# If not linked, create new project
eas project:create --name "Mortgage Automator Mobile"

# Save the project ID (you'll need it later)
```

## Step 3: Authenticate with EAS

```bash
eas login

# Enter your Expo username and password
# Or use: eas login --username <username> --password <password>

# Verify authentication
eas whoami
```

## Step 4: Configure iOS Credentials

### Option A: Automatic Credential Management (Recommended)

```bash
eas credentials --platform ios

# Follow the prompts:
# 1. Select "Production" or "Preview"
# 2. Choose "Let EAS handle the credentials"
# 3. EAS will create certificates automatically
```

### Option B: Manual Certificate Setup

#### Create Apple Developer Account

1. Go to https://developer.apple.com
2. Sign in with your Apple ID
3. Enroll in Apple Developer Program ($99/year)
4. Go to Certificates, Identifiers & Profiles

#### Create App ID

1. Go to Identifiers > App IDs
2. Click "+" to create new App ID
3. Select "App"
4. Enter:
   - **App Name**: Mortgage Automator
   - **Bundle ID**: com.lendautomate.mobile
5. Click "Continue" and "Register"

#### Create Distribution Certificate

1. Go to Certificates > All
2. Click "+" to create new certificate
3. Select "Apple Distribution"
4. Follow the prompts to create CSR (Certificate Signing Request)
5. Download the certificate
6. Double-click to install in Keychain

#### Create Provisioning Profile

1. Go to Profiles > All
2. Click "+" to create new profile
3. Select "App Store"
4. Select the App ID you created
5. Select the Distribution Certificate
6. Enter Profile Name: "Mortgage Automator Distribution"
7. Download the profile

#### Upload to EAS

```bash
eas credentials --platform ios

# Select "Production"
# Choose "Manually manage credentials"
# Upload your certificate and provisioning profile
```

## Step 5: Configure Android Credentials

### Option A: Automatic Key Generation (Recommended)

```bash
eas credentials --platform android

# Follow the prompts:
# 1. Select "Production"
# 2. Choose "Let EAS handle the credentials"
# 3. EAS will generate keystore automatically
```

### Option B: Manual Keystore Setup

#### Create Google Play Console Account

1. Go to https://play.google.com/console
2. Sign in with your Google account
3. Pay $25 one-time registration fee
4. Create new app: "Mortgage Automator"

#### Generate Keystore

If you don't have an existing keystore:

```bash
keytool -genkey -v -keystore mortgage-automator.keystore \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias mortgage-automator

# When prompted, enter:
# Keystore password: [create a strong password]
# Key password: [same as keystore password]
# First and Last Name: Your Name
# Organization: Your Company
# City: Your City
# State: Your State
# Country: US (or your country code)
```

#### Upload to Google Play Console

1. Go to Google Play Console > Your app > Setup > App signing
2. Choose "Let Google Play manage your app signing key"
3. Upload the keystore you created

#### Upload to EAS

```bash
eas credentials --platform android

# Select "Production"
# Choose "Manually manage credentials"
# Upload your keystore file
# Enter keystore password and key alias
```

## Step 6: Update app.json

Ensure your `app.json` has correct identifiers:

```json
{
  "expo": {
    "name": "Mortgage Automator",
    "slug": "mortgage-automator-mobile",
    "version": "0.1.0",
    "ios": {
      "bundleIdentifier": "com.lendautomate.mobile",
      "buildNumber": "1"
    },
    "android": {
      "package": "com.lendautomate.mobile",
      "versionCode": 1
    }
  }
}
```

## Step 7: Verify Credentials

```bash
# View stored credentials
eas credentials --platform ios
eas credentials --platform android

# Test credentials by building
eas build --platform ios --profile production --wait
eas build --platform android --profile production --wait
```

## Step 8: Configure Build Profiles

Update `eas.json` with your build profiles:

```json
{
  "cli": {
    "version": ">= 5.0.0"
  },
  "build": {
    "preview": {
      "android": {
        "buildType": "apk"
      },
      "ios": {
        "buildType": "simulator"
      }
    },
    "production": {
      "android": {
        "buildType": "aab"
      },
      "ios": {
        "buildType": "archive"
      }
    }
  },
  "submit": {
    "production": {
      "ios": {
        "ascAppId": "1234567890"
      },
      "android": {
        "googlePlayId": "com.lendautomate.mobile"
      }
    }
  }
}
```

## Step 9: First Build

```bash
# Build preview (for testing)
eas build --platform all --profile preview

# Or build production (for app stores)
eas build --platform all --profile production

# Monitor build progress
eas build:list
eas build:view <build-id>
```

## Step 10: Submit to App Stores

### Submit to TestFlight

```bash
# Automatic submission
eas submit --platform ios --latest

# Or specify build ID
eas submit --platform ios --id <build-id>
```

Then in App Store Connect:
1. Go to TestFlight > Builds
2. Select your build
3. Add beta testers
4. Configure beta testing details

### Submit to Play Store

```bash
# Submit to internal testing
eas submit --platform android --latest --track internal

# Or submit to closed beta
eas submit --platform android --latest --track beta
```

Then in Google Play Console:
1. Go to Testing > Internal testing
2. View the uploaded build
3. Add testers
4. Configure release notes

## Troubleshooting

### "Credentials not found"

```bash
# Reconfigure credentials
eas credentials --platform ios --clear
eas credentials --platform ios
```

### "Build failed: Code signing error"

```bash
# Verify certificates are valid
eas credentials --platform ios

# Regenerate if needed
eas credentials --platform ios --clear
eas credentials --platform ios
```

### "Submission failed: Invalid bundle ID"

Ensure `app.json` matches:
- iOS: `bundleIdentifier` matches App ID in Apple Developer
- Android: `package` matches package name in Google Play Console

### "Keystore password incorrect"

```bash
# Reconfigure Android credentials
eas credentials --platform android --clear
eas credentials --platform android
```

## Security Best Practices

1. **Never commit credentials** to version control
2. **Use strong passwords** for keystore and certificates
3. **Backup credentials** securely (encrypted)
4. **Rotate certificates** annually
5. **Use EAS managed credentials** when possible
6. **Enable two-factor authentication** on Apple and Google accounts

## Useful Commands

```bash
# View all credentials
eas credentials

# Clear specific credentials
eas credentials --platform ios --clear

# View build history
eas build:list

# View specific build
eas build:view <build-id>

# View build logs
eas build:log <build-id>

# View submission history
eas submit:list

# View specific submission
eas submit:view <submission-id>
```

## Next Steps

1. Complete credential setup following this guide
2. Run first build: `eas build --platform all --profile production`
3. Submit to app stores: `eas submit --platform all --latest`
4. Invite beta testers in TestFlight and Play Store
5. Monitor builds and feedback

## Support

- **EAS Documentation**: https://docs.expo.dev/eas
- **Expo CLI Reference**: https://docs.expo.dev/eas/cli
- **Apple Developer Support**: https://developer.apple.com/support
- **Google Play Console Help**: https://support.google.com/googleplay

---

**Last Updated**: April 9, 2026
**Maintained By**: Mortgage Automator Team
