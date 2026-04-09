# Complete Guide: Expo Account Setup & EAS Build Generation

## Overview

This guide walks you through creating an Expo account, setting up EAS (Expo Application Services), and generating your first production builds for iOS and Android that you can submit to Apple and Google Play Console.

**Total Time**: 30-45 minutes
**Prerequisites**: Node.js installed, Apple Developer and Google Play Console accounts

---

## Part 1: Create Expo Account (5 minutes)

### Step 1: Go to Expo Website

1. Open your browser and navigate to **https://expo.dev**
2. Click the **"Sign Up"** button in the top-right corner

### Step 2: Create Account

You have two options:

**Option A: Sign up with Email**
1. Click **"Sign up with email"**
2. Enter your email address
3. Create a strong password (minimum 8 characters)
4. Click **"Create account"**
5. Check your email for verification link
6. Click the verification link to confirm

**Option B: Sign up with GitHub**
1. Click **"Continue with GitHub"**
2. Authorize Expo to access your GitHub account
3. Complete the signup process

### Step 3: Verify Email

1. Check your email inbox for verification from Expo
2. Click the verification link
3. Your account is now active!

### Step 4: Create Organization (Optional but Recommended)

1. Log in to https://expo.dev
2. Click your profile icon (top-right)
3. Select **"Organizations"**
4. Click **"Create organization"**
5. Enter organization name: **"Mortgage Automator"** (or your company name)
6. Click **"Create"**

**Why create an organization?**
- Organize multiple projects
- Share projects with team members
- Manage billing separately
- Professional structure

---

## Part 2: Install EAS CLI & Link Project (10 minutes)

### Step 1: Install EAS CLI

Open your terminal and run:

```bash
npm install -g eas-cli
```

Verify installation:

```bash
eas --version
```

You should see output like: `eas-cli/18.5.0 linux-x64 node-v22.13.0`

### Step 2: Authenticate with Expo

Run the login command:

```bash
eas login
```

You'll be prompted to enter your credentials:
- **Username**: Your Expo username (not email)
- **Password**: Your Expo password

After successful login, you'll see:
```
✓ Logged in as [your-username]
```

### Step 3: Navigate to Mobile App Directory

```bash
cd /home/ubuntu/mortgage-automator/packages/mobile
```

### Step 4: Link Project to EAS

Check if project is already linked:

```bash
eas project:info
```

If you see an error about project not linked, create a new EAS project:

```bash
eas project:create --name "Mortgage Automator Mobile"
```

This will:
1. Create a new project in your Expo organization
2. Generate a project ID
3. Update your `app.json` with the project ID

**Save the Project ID** - you'll need it later!

### Step 5: Verify Project Link

Run again to confirm:

```bash
eas project:info
```

You should see output like:
```
Project information:
  Project ID: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
  Project name: Mortgage Automator Mobile
  Slug: mortgage-automator-mobile
  Owner: [your-username]
```

---

## Part 3: Configure Build Profiles (5 minutes)

### Step 1: Review Current eas.json

The `eas.json` file in `/home/ubuntu/mortgage-automator/packages/mobile/` should look like this:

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
        "simulator": true
      }
    },
    "production": {
      "android": {
        "buildType": "app-bundle"
      },
      "ios": {
        "simulator": false
      }
    }
  }
}
```

**What each profile does:**
- **preview**: For testing (APK for Android, simulator for iOS)
- **production**: For app store submission (app-bundle for Android, archive for iOS)

### Step 2: Update app.json

Ensure your `app.json` has correct identifiers. Open `/home/ubuntu/mortgage-automator/packages/mobile/app.json` and verify:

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

**Important**: These identifiers must match your Apple App ID and Google Play package name!

---

## Part 4: Generate Builds (15-30 minutes)

### Step 1: Install Dependencies

```bash
cd /home/ubuntu/mortgage-automator/packages/mobile
pnpm install
```

### Step 2: Build for iOS

Run the iOS build:

```bash
eas build --platform ios --profile production --wait
```

**What happens:**
1. EAS uploads your code to their cloud servers
2. Builds the app in the cloud (takes 10-15 minutes)
3. Generates an `.ipa` file (iOS app package)
4. Displays download link when complete

**Output will look like:**
```
✓ Build finished
  iOS App: https://expo.dev/artifacts/xxxxxxxx
```

**Save this link!** You'll use it to download the build.

### Step 3: Build for Android

Run the Android build:

```bash
eas build --platform android --profile production --wait
```

**What happens:**
1. EAS uploads your code to their cloud servers
2. Builds the app in the cloud (takes 10-15 minutes)
3. Generates an `.aab` file (Android app bundle)
4. Displays download link when complete

**Output will look like:**
```
✓ Build finished
  Android App: https://expo.dev/artifacts/xxxxxxxx
```

**Save this link!** You'll use it to download the build.

### Step 4: Download Builds

You have two options to download:

**Option A: Download from Expo Dashboard**
1. Go to https://expo.dev
2. Log in with your credentials
3. Click your project "Mortgage Automator Mobile"
4. Go to "Builds" tab
5. Find your latest builds
6. Click download icon for each build

**Option B: Download from Build Links**
1. Copy the download links from the terminal output
2. Paste into your browser
3. Files will download automatically

**Files you'll get:**
- `mortgage-automator-mobile-0.1.0.ipa` (iOS)
- `mortgage-automator-mobile-0.1.0.aab` (Android)

---

## Part 5: Submit to Apple App Store (20 minutes)

### Prerequisites

- Apple Developer account (https://developer.apple.com)
- $99 annual membership
- App Store Connect access

### Step 1: Create App in App Store Connect

1. Go to https://appstoreconnect.apple.com
2. Log in with your Apple ID
3. Click **"My Apps"**
4. Click **"+"** button to create new app
5. Select **"New App"**

### Step 2: Fill in App Information

| Field | Value |
|-------|-------|
| Platform | iOS |
| Name | Mortgage Automator |
| Bundle ID | com.lendautomate.mobile |
| SKU | com.lendautomate.mobile |
| User Access | Full Access |

Click **"Create"**

### Step 3: Fill in App Details

1. Go to **"App Information"** tab
2. Fill in required fields:
   - **Category**: Finance
   - **Subtitle**: Mobile Lending Platform
   - **Description**: Comprehensive mobile app for loan officers and collections agents

3. Go to **"Pricing and Availability"**
   - Set **Price**: Free
   - Select **Availability**: All regions

### Step 4: Add App Icon & Screenshots

1. Go to **"App Preview and Screenshots"**
2. Add app icon (1024x1024 PNG)
3. Add screenshots for iPhone (5.5" and 6.5" displays)
4. Add preview video (optional)

### Step 5: Upload Build

1. Go to **"TestFlight"** tab
2. Click **"Build"** under "iOS Builds"
3. Click **"+"** to add new build
4. Select your `.ipa` file you downloaded
5. Upload and wait for processing (5-10 minutes)

### Step 6: Configure TestFlight Testing

1. Go to **"Internal Testing"**
2. Click **"+"** to add testers
3. Enter email addresses of your testers
4. Click **"Add"**
5. Testers will receive invitation email

### Step 7: Submit for App Store Review (Optional)

When ready for production:
1. Go to **"Submission"** tab
2. Fill in all required information
3. Click **"Submit for Review"**
4. Apple reviews (typically 24-48 hours)

---

## Part 6: Submit to Google Play Store (20 minutes)

### Prerequisites

- Google Play Console account (https://play.google.com/console)
- $25 one-time registration fee
- Google Play Developer account

### Step 1: Create App in Google Play Console

1. Go to https://play.google.com/console
2. Log in with your Google account
3. Click **"Create app"**
4. Enter app name: **"Mortgage Automator"**
5. Select **"Apps"** (not games)
6. Click **"Create app"**

### Step 2: Fill in App Details

1. Go to **"App content"**
2. Fill in required information:
   - **App name**: Mortgage Automator
   - **Short description**: Mobile lending platform
   - **Full description**: Comprehensive mobile app for loan officers and collections agents
   - **Category**: Finance
   - **Content rating**: Complete questionnaire

### Step 3: Add App Icon & Screenshots

1. Go to **"Store listing"**
2. Upload app icon (512x512 PNG)
3. Add feature graphic (1024x500 PNG)
4. Add screenshots (5-8 screenshots, 1080x1920 PNG)
5. Add app preview video (optional)

### Step 4: Set Up App Signing

1. Go to **"Setup"** > **"App signing"**
2. Select **"Let Google Play manage your app signing key"**
3. Google will generate and manage your signing key

### Step 5: Upload Build

1. Go to **"Release"** > **"Testing"** > **"Internal testing"**
2. Click **"Create new release"**
3. Click **"Upload"** and select your `.aab` file
4. Add release notes: **"Initial beta release for testing"**
5. Click **"Review release"**
6. Click **"Start rollout to Internal testing"**

### Step 6: Add Internal Testers

1. Go to **"Testers"** section
2. Click **"Create new list"**
3. Enter list name: **"Beta Testers"**
4. Add tester email addresses
5. Click **"Save"**

### Step 7: Send Invitations

1. Go back to **"Internal testing"** release
2. Click **"Manage testers"**
3. Select your tester list
4. Testers will receive email invitation

### Step 8: Submit for Production (Optional)

When ready for production:
1. Go to **"Release"** > **"Production"**
2. Click **"Create new release"**
3. Upload your `.aab` file
4. Add release notes
5. Click **"Review release"**
6. Click **"Start rollout to Production"**
7. Google reviews (typically 2-4 hours)

---

## Part 7: Monitor Your Builds

### Check Build Status

```bash
eas build:list
```

Shows all your builds with status (completed, in progress, failed)

### View Build Details

```bash
eas build:view <build-id>
```

Shows detailed information about a specific build

### View Build Logs

```bash
eas build:log <build-id>
```

Shows build logs if there are any errors

### Monitor TestFlight Testers

1. Go to App Store Connect
2. Click **"TestFlight"**
3. View tester feedback and crash reports

### Monitor Play Store Testers

1. Go to Google Play Console
2. Click **"Testing"** > **"Internal testing"**
3. View tester feedback and crash reports

---

## Troubleshooting

### Build Failed: "Code signing error"

**Solution:**
```bash
# Clear cached credentials
eas credentials --platform ios --clear

# Reconfigure credentials
eas credentials --platform ios
```

### Build Failed: "Dependency not found"

**Solution:**
```bash
# Reinstall dependencies
pnpm install

# Clear cache and rebuild
pnpm store prune
eas build --platform all --profile production --wait
```

### Build Failed: "App version already exists"

**Solution:**
1. Update version in `app.json`:
   ```json
   {
     "version": "0.1.1",
     "ios": { "buildNumber": "2" },
     "android": { "versionCode": 2 }
   }
   ```
2. Rebuild with new version

### TestFlight: "Build processing failed"

**Solution:**
1. Check app icon (must be 1024x1024 PNG)
2. Verify bundle ID matches
3. Try uploading again

### Play Store: "Upload failed"

**Solution:**
1. Verify `.aab` file is valid
2. Check app signing configuration
3. Try uploading again

---

## Quick Reference Commands

```bash
# Login to Expo
eas login

# Check project info
eas project:info

# List all builds
eas build:list

# View specific build
eas build:view <build-id>

# View build logs
eas build:log <build-id>

# Build iOS for production
eas build --platform ios --profile production --wait

# Build Android for production
eas build --platform android --profile production --wait

# Build both platforms
eas build --platform all --profile production --wait

# Build for testing (preview)
eas build --platform all --profile preview --wait

# Configure credentials
eas credentials

# View credentials
eas credentials --platform ios
eas credentials --platform android
```

---

## Next Steps After Builds Complete

1. **Download builds** from Expo dashboard or terminal links
2. **Create apps** in App Store Connect and Google Play Console
3. **Upload builds** to TestFlight and Play Store internal testing
4. **Add testers** and send invitations
5. **Monitor feedback** and crash reports
6. **Iterate** based on tester feedback
7. **Submit for production** when ready

---

## Support & Resources

| Resource | Link |
|----------|------|
| Expo Documentation | https://docs.expo.dev |
| EAS Build Guide | https://docs.expo.dev/eas-update/introduction |
| App Store Connect | https://appstoreconnect.apple.com |
| Google Play Console | https://play.google.com/console |
| Expo Community | https://forums.expo.dev |
| React Native Docs | https://reactnative.dev |

---

## Estimated Timeline

| Step | Time |
|------|------|
| Create Expo account | 5 min |
| Install EAS CLI & link project | 10 min |
| Configure build profiles | 5 min |
| Build iOS | 15 min |
| Build Android | 15 min |
| Submit to App Store | 20 min |
| Submit to Play Store | 20 min |
| **Total** | **90 min** |

---

## Common Questions

**Q: Do I need to pay for anything?**
A: Expo is free. You'll need Apple Developer ($99/year) and Google Play Console ($25 one-time) for app store submission.

**Q: Can I test on my device before submitting?**
A: Yes! Use TestFlight (iOS) and Play Store internal testing (Android) to test with real users before production.

**Q: How long does app review take?**
A: Apple: 24-48 hours. Google: 2-4 hours.

**Q: Can I update the app after submission?**
A: Yes, submit new builds with updated version numbers.

**Q: What if my build fails?**
A: Check the build logs with `eas build:log <build-id>` and review the troubleshooting section above.

---

**Last Updated**: April 9, 2026
**Maintained By**: Mortgage Automator Team
