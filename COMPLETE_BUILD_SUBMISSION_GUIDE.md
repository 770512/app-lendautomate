# Complete Guide: Expo Setup → Build → App Store Submission

**Total Time**: 2-3 hours | **Difficulty**: Beginner-friendly | **Prerequisites**: Node.js, npm, pnpm

---

## Table of Contents

1. [Part 1: Expo Account & Project Setup](#part-1-expo-account--project-setup)
2. [Part 2: Configure Your Local Environment](#part-2-configure-your-local-environment)
3. [Part 3: Generate Production Builds](#part-3-generate-production-builds)
4. [Part 4: Submit to Apple App Store](#part-4-submit-to-apple-app-store)
5. [Part 5: Submit to Google Play Store](#part-5-submit-to-google-play-store)
6. [Part 6: Monitor & Manage Builds](#part-6-monitor--manage-builds)

---

# Part 1: Expo Account & Project Setup

## Step 1.1: Create Expo Account

**If you already have an Expo account, skip to Step 1.2**

1. Open browser and go to **https://expo.dev**
2. Click **"Sign Up"** button (top-right)
3. Choose sign-up method:
   - **Email**: Enter email, create password, verify email
   - **GitHub**: Click "Continue with GitHub", authorize, complete signup
4. Verify your email address (check inbox)
5. Log in to https://expo.dev

**Your Expo Account Details:**
- Username: `vivghai`
- Email: ___________________
- Password: ___________________

## Step 1.2: Create Organization (Recommended)

1. Log in to https://expo.dev
2. Click your profile icon (top-right corner)
3. Select **"Organizations"**
4. Click **"Create organization"** button
5. Enter organization name: **"Mortgage Automator"**
6. Click **"Create"**

**Organization Details:**
- Organization Name: Mortgage Automator
- Organization ID: ___________________

---

# Part 2: Configure Your Local Environment

## Step 2.1: Install Required Tools

Open terminal/command prompt and run:

```bash
# Install Node.js (if not already installed)
# Download from https://nodejs.org (v18 or higher)

# Verify Node.js installation
node --version
npm --version

# Install pnpm globally
npm install -g pnpm

# Verify pnpm installation
pnpm --version

# Install EAS CLI globally
npm install -g eas-cli

# Verify EAS CLI installation
eas --version
```

**Expected Output:**
```
node: v22.13.0
npm: 10.x.x
pnpm: 9.x.x
eas-cli: 18.5.0
```

## Step 2.2: Navigate to Project Directory

```bash
# Navigate to the mobile app directory
cd /path/to/mortgage-automator/packages/mobile

# Verify you're in the right directory
ls -la

# You should see: app.json, eas.json, package.json, etc.
```

## Step 2.3: Login to Expo

```bash
# Login to your Expo account
eas login

# When prompted:
# - Enter username: vivghai
# - Enter password: ShriSai123$

# Verify login was successful
eas whoami
```

**Expected Output:**
```
Logged in as vivghai
```

## Step 2.4: Create/Link EAS Project

Check if project is already linked:

```bash
eas project:info
```

**If project is NOT linked**, create a new EAS project:

```bash
eas project:create --name "Mortgage Automator Mobile"
```

**If project IS linked**, you'll see:
```
Project information:
  Project ID: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
  Project name: Mortgage Automator Mobile
  Slug: mortgage-automator-mobile
  Owner: vivghai
```

**Save your Project ID:**
- Project ID: ___________________

## Step 2.5: Install Project Dependencies

```bash
# Navigate to project root
cd /path/to/mortgage-automator

# Install all dependencies
pnpm install

# This may take 2-5 minutes
```

---

# Part 3: Generate Production Builds

## Step 3.1: Verify Build Configuration

Navigate to mobile app directory:

```bash
cd /path/to/mortgage-automator/packages/mobile
```

Check that `eas.json` exists and is valid:

```bash
cat eas.json
```

**Expected content:**
```json
{
  "cli": {
    "version": ">= 5.0.0"
  },
  "build": {
    "preview": {
      "android": { "buildType": "apk" },
      "ios": { "simulator": true }
    },
    "production": {
      "android": { "buildType": "app-bundle" },
      "ios": { "simulator": false }
    }
  }
}
```

Check that `app.json` has correct app identifiers:

```bash
cat app.json | grep -A 10 '"ios"'
cat app.json | grep -A 10 '"android"'
```

**Expected identifiers:**
```json
"ios": {
  "bundleIdentifier": "com.lendautomate.mobile",
  "buildNumber": "1"
},
"android": {
  "package": "com.lendautomate.mobile",
  "versionCode": 1
}
```

## Step 3.2: Build for iOS

```bash
# Build iOS app for production
eas build --platform ios --profile production --wait

# This will:
# 1. Upload code to EAS servers
# 2. Build the app (10-15 minutes)
# 3. Generate .ipa file
# 4. Display download link
```

**While building, you'll see:**
```
⏳ Building...
✓ Build finished
📱 iOS App: https://expo.dev/artifacts/xxxxxxxx
```

**Save the download link:**
- iOS Build URL: ___________________

**Download the .ipa file:**
```bash
# Copy the URL from above and download
# Or use curl:
curl -o Mortgage-Automator-0.1.0.ipa "https://expo.dev/artifacts/xxxxxxxx"
```

## Step 3.3: Build for Android

```bash
# Build Android app for production
eas build --platform android --profile production --wait

# This will:
# 1. Upload code to EAS servers
# 2. Build the app (10-15 minutes)
# 3. Generate .aab file
# 4. Display download link
```

**While building, you'll see:**
```
⏳ Building...
✓ Build finished
📱 Android App: https://expo.dev/artifacts/yyyyyyyy
```

**Save the download link:**
- Android Build URL: ___________________

**Download the .aab file:**
```bash
# Copy the URL from above and download
# Or use curl:
curl -o Mortgage-Automator-0.1.0.aab "https://expo.dev/artifacts/yyyyyyyy"
```

## Step 3.4: Verify Downloads

```bash
# Check that both files downloaded successfully
ls -lh Mortgage-Automator-0.1.0.*

# Expected output:
# -rw-r--r-- 1 user group 45M Apr 09 12:00 Mortgage-Automator-0.1.0.aab
# -rw-r--r-- 1 user group 52M Apr 09 12:00 Mortgage-Automator-0.1.0.ipa
```

**Build Files Ready:**
- ✅ iOS: `Mortgage-Automator-0.1.0.ipa` (45-55 MB)
- ✅ Android: `Mortgage-Automator-0.1.0.aab` (40-50 MB)

---

# Part 4: Submit to Apple App Store

## Prerequisites

- Apple Developer account (https://developer.apple.com)
- $99 annual membership
- App Store Connect access
- Mac computer (for uploading via Xcode) OR use Transporter app

## Step 4.1: Create App in App Store Connect

1. Go to **https://appstoreconnect.apple.com**
2. Log in with your Apple ID
3. Click **"My Apps"** (left sidebar)
4. Click **"+"** button (top-left)
5. Select **"New App"**

## Step 4.2: Fill in App Information

| Field | Value |
|-------|-------|
| Platform | iOS |
| Name | Mortgage Automator |
| Primary Language | English |
| Bundle ID | com.lendautomate.mobile |
| SKU | com.lendautomate.mobile |
| User Access | Full Access |

Click **"Create"**

## Step 4.3: Fill in App Metadata

### Go to "App Information" tab:

1. **Category**: Select **"Finance"**
2. **Subtitle**: Enter "Mobile Lending Platform"
3. **Description**: Enter comprehensive description:
   ```
   Mortgage Automator is a comprehensive mobile app designed for 
   loan officers and collections agents. Manage your deal pipeline, 
   track delinquent loans, and stay connected with offline-first 
   architecture and real-time push notifications.
   ```
4. **Keywords**: Enter "lending, mortgage, loan, collections"
5. **Support URL**: Enter your company website
6. **Privacy Policy URL**: Enter your privacy policy URL

### Go to "Pricing and Availability" tab:

1. **Price**: Select **"Free"**
2. **Availability**: Select **"All regions"** (or customize)
3. **App Availability**: Select **"Make available on the App Store"**

## Step 4.4: Add App Icon & Screenshots

### Go to "App Preview and Screenshots" tab:

1. **App Icon**: 
   - Size: 1024×1024 PNG
   - Upload your app icon
   - File: `packages/mobile/assets/icon.png`

2. **iPhone Screenshots** (5.5" display):
   - Size: 1242×2208 PNG
   - Add 2-5 screenshots showing key features
   - Upload screenshots

3. **iPhone Screenshots** (6.5" display):
   - Size: 1284×2778 PNG
   - Add 2-5 screenshots showing key features
   - Upload screenshots

**If you don't have screenshots:**
- Use the app simulator to capture screenshots
- Or use placeholder images for now (update later)

## Step 4.5: Add Build

### Go to "TestFlight" tab:

1. Click **"Build"** section
2. Click **"+"** button to add new build
3. You'll need to upload using **Transporter app** (Mac/Windows/Linux)

### Download & Use Transporter:

1. Download Transporter from App Store (Mac) or https://apps.apple.com/us/app/transporter/id1450874784
2. Open Transporter
3. Sign in with your Apple ID
4. Click **"+"** button
5. Select your `.ipa` file: `Mortgage-Automator-0.1.0.ipa`
6. Click **"Deliver"**
7. Wait for upload to complete (5-10 minutes)

### Verify Build Upload:

1. Go back to App Store Connect
2. Refresh the page
3. Your build should appear in the "Builds" section
4. Wait for processing (Apple processes builds, typically 5-10 minutes)

## Step 4.6: Configure TestFlight Testing

### Go to "TestFlight" tab:

1. Click **"Internal Testing"** section
2. Click **"+"** button to add testers
3. Enter email addresses of your testers (one per line)
4. Click **"Add"**
5. Testers will receive email invitation

**Add Testers:**
```
loan.officer1@company.com
loan.officer2@company.com
collections.agent1@company.com
collections.agent2@company.com
```

## Step 4.7: Submit for App Store Review (Optional)

When ready for production release:

1. Go to **"Submission"** tab
2. Fill in all required information:
   - **Version Release**: Select "Automatic release after review"
   - **Compliance**: Answer compliance questions
   - **Advertising**: Indicate if app uses advertising
3. Click **"Submit for Review"**
4. Apple reviews (typically 24-48 hours)

---

# Part 5: Submit to Google Play Store

## Prerequisites

- Google Play Console account (https://play.google.com/console)
- $25 one-time registration fee
- Google Play Developer account

## Step 5.1: Create App in Google Play Console

1. Go to **https://play.google.com/console**
2. Log in with your Google account
3. Click **"Create app"** button
4. Enter app name: **"Mortgage Automator"**
5. Select **"Apps"** (not games)
6. Click **"Create app"**

## Step 5.2: Fill in App Details

### Go to "Store listing" section:

1. **App name**: Mortgage Automator
2. **Short description** (80 characters max):
   ```
   Mobile lending platform for loan officers and collections agents
   ```
3. **Full description** (4000 characters max):
   ```
   Mortgage Automator is a comprehensive mobile app designed for 
   loan officers and collections agents. Manage your deal pipeline, 
   track delinquent loans, and stay connected with offline-first 
   architecture and real-time push notifications.
   
   Key Features:
   - Deal pipeline management with Kanban and list views
   - Offline-first architecture for field work
   - Real-time push notifications for deal updates
   - Document management and sharing
   - Collections agent tools for delinquency tracking
   - Performance analytics and reporting
   ```
4. **Category**: Select **"Finance"**
5. **Content rating**: Complete the content rating questionnaire

### Go to "Graphics" section:

1. **App icon**: 512×512 PNG
   - Upload: `packages/mobile/assets/icon.png`

2. **Feature graphic**: 1024×500 PNG
   - Upload a banner image showcasing the app

3. **Screenshots**: 1080×1920 PNG (minimum 2, maximum 8)
   - Add screenshots showing key features
   - Upload 4-6 screenshots

4. **Video preview** (optional):
   - Upload a 15-30 second video preview

## Step 5.3: Set Up App Signing

### Go to "Setup" → "App signing":

1. Select **"Let Google Play manage your app signing key"**
2. Google will automatically generate and manage your signing key
3. Click **"Save"**

## Step 5.4: Upload Build

### Go to "Release" → "Testing" → "Internal testing":

1. Click **"Create new release"** button
2. Click **"Upload"** button
3. Select your `.aab` file: `Mortgage-Automator-0.1.0.aab`
4. Wait for upload to complete (1-2 minutes)

### Add Release Notes:

1. Enter release notes:
   ```
   Initial beta release for testing
   
   Features:
   - Deal pipeline management
   - Offline sync
   - Push notifications
   - Document management
   - Collections tools
   ```
2. Click **"Review release"**

### Start Rollout:

1. Click **"Start rollout to Internal testing"**
2. Confirm the rollout
3. Build will be available to internal testers immediately

## Step 5.5: Add Internal Testers

### Go to "Testing" → "Internal testing":

1. Scroll to **"Testers"** section
2. Click **"Create new list"**
3. Enter list name: **"Beta Testers"**
4. Click **"Create"**

### Add Tester Emails:

1. Click on the tester list you created
2. Click **"Manage testers"**
3. Enter email addresses (one per line):
   ```
   loan.officer1@company.com
   loan.officer2@company.com
   collections.agent1@company.com
   collections.agent2@company.com
   ```
4. Click **"Save"**

### Send Invitations:

1. Testers will automatically receive email invitations
2. They can click the link to join the beta testing group
3. App will appear in their Play Store with "Install" button

## Step 5.6: Submit for Production (Optional)

When ready for production release:

1. Go to **"Release"** → **"Production"**
2. Click **"Create new release"**
3. Upload your `.aab` file
4. Add release notes
5. Click **"Review release"**
6. Click **"Start rollout to Production"**
7. Google reviews (typically 2-4 hours)
8. App goes live on Play Store

---

# Part 6: Monitor & Manage Builds

## Monitor EAS Builds

```bash
# View all your builds
eas build:list

# View specific build details
eas build:view <build-id>

# View build logs (if build failed)
eas build:log <build-id>

# View submission status
eas submit:list
```

## Monitor TestFlight Testers

1. Go to **App Store Connect**
2. Click **"TestFlight"**
3. View:
   - **Testers**: Who has installed the app
   - **Feedback**: Tester feedback and crash reports
   - **Crashes**: Crash logs and stack traces
   - **Metrics**: App usage metrics

## Monitor Play Store Testers

1. Go to **Google Play Console**
2. Click **"Testing"** → **"Internal testing"**
3. View:
   - **Testers**: Who has installed the app
   - **Feedback**: Tester reviews and ratings
   - **Crashes**: Crash reports from Firebase Crashlytics
   - **Metrics**: App usage and performance metrics

## Update App Version

To release a new build:

1. Update version in `app.json`:
   ```json
   {
     "version": "0.1.1",
     "ios": { "buildNumber": "2" },
     "android": { "versionCode": 2 }
   }
   ```

2. Commit changes:
   ```bash
   git add app.json
   git commit -m "Bump version to 0.1.1"
   ```

3. Build new version:
   ```bash
   eas build --platform all --profile production --wait
   ```

4. Upload to app stores following the same steps above

---

# Troubleshooting

## Build Failures

### "Build failed: Code signing error"
```bash
# Clear credentials and reconfigure
eas credentials --platform ios --clear
eas credentials --platform ios
```

### "Build failed: Dependency not found"
```bash
# Reinstall dependencies
pnpm install
pnpm store prune

# Rebuild
eas build --platform all --profile production --wait
```

### "Build failed: App version already exists"
- Update version in `app.json`
- Increment both version and buildNumber/versionCode
- Rebuild with new version

## Upload Failures

### "TestFlight: Build processing failed"
- Verify app icon is 1024×1024 PNG
- Verify bundle ID matches: `com.lendautomate.mobile`
- Try uploading again

### "Play Store: Upload failed"
- Verify .aab file is valid
- Check app signing configuration
- Try uploading again

### "Transporter: Upload rejected"
- Verify you're using the correct .ipa file
- Check file size (should be 45-55 MB)
- Try uploading again

## Authentication Issues

### "EAS login failed"
```bash
# Try logging out and back in
eas logout
eas login
```

### "Project not linked"
```bash
# Create new EAS project
eas project:create --name "Mortgage Automator Mobile"
```

---

# Quick Reference

## Essential Commands

```bash
# Setup
eas login                                    # Login to Expo
eas project:info                            # View project info
pnpm install                                # Install dependencies

# Building
eas build --platform ios --profile production --wait
eas build --platform android --profile production --wait
eas build --platform all --profile production --wait

# Monitoring
eas build:list                               # List all builds
eas build:view <build-id>                   # View build details
eas build:log <build-id>                    # View build logs
```

## Important URLs

| Service | URL |
|---------|-----|
| Expo Dashboard | https://expo.dev |
| App Store Connect | https://appstoreconnect.apple.com |
| Google Play Console | https://play.google.com/console |
| Transporter App | https://apps.apple.com/us/app/transporter/id1450874784 |

## File Locations

| File | Location |
|------|----------|
| app.json | `/packages/mobile/app.json` |
| eas.json | `/packages/mobile/eas.json` |
| iOS build | `Mortgage-Automator-0.1.0.ipa` |
| Android build | `Mortgage-Automator-0.1.0.aab` |

---

# Success Checklist

## Phase 1: Setup ✓
- [ ] Expo account created
- [ ] EAS CLI installed
- [ ] Logged in to Expo
- [ ] Project linked to EAS
- [ ] Dependencies installed

## Phase 2: Build ✓
- [ ] iOS build completed
- [ ] Android build completed
- [ ] Both files downloaded

## Phase 3: App Store ✓
- [ ] App created in App Store Connect
- [ ] Metadata filled in
- [ ] Build uploaded to TestFlight
- [ ] Testers added
- [ ] Invitations sent

## Phase 4: Play Store ✓
- [ ] App created in Google Play Console
- [ ] Metadata filled in
- [ ] Build uploaded to Play Store
- [ ] Testers added
- [ ] Invitations sent

## Phase 5: Testing ✓
- [ ] Testers received invitations
- [ ] Testers installed app
- [ ] Feedback collected
- [ ] Issues resolved

## Phase 6: Production ✓
- [ ] Submitted to App Store
- [ ] Submitted to Play Store
- [ ] Apps approved by stores
- [ ] Apps live on both stores

---

# Next Steps

1. **Follow this guide step-by-step** on your local machine
2. **Generate builds** using the commands in Part 3
3. **Submit to app stores** following Parts 4 and 5
4. **Invite beta testers** and collect feedback
5. **Monitor metrics** using the dashboards
6. **Submit for production** when ready

---

**Last Updated**: April 9, 2026
**Version**: 1.0
**Maintained By**: Mortgage Automator Team

**Questions?** Refer to:
- Expo Docs: https://docs.expo.dev
- EAS Build: https://docs.expo.dev/eas-update/introduction
- App Store Connect Help: https://help.apple.com/app-store-connect
- Google Play Console Help: https://support.google.com/googleplay/android-developer
