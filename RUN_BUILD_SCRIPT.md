# How to Run the Build Script - Simple Guide

## 📋 Prerequisites

Before running the script, make sure you have:

- ✅ Node.js installed (https://nodejs.org)
- ✅ Your project downloaded/cloned on your computer
- ✅ Your Expo account credentials ready:
  - Username: `vivghai`
  - Password: `ShriSai123$`

---

## 🚀 Step-by-Step Instructions

### Step 1: Create the Build Script

1. Open a text editor (Notepad, VS Code, etc.)
2. Copy the entire script below
3. Save as `build.sh` on your computer

**Script Content:**
```bash
#!/bin/bash

# Mortgage Automator - Automated Build Script
set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# ⚠️ UPDATE THIS PATH TO YOUR PROJECT LOCATION
PROJECT_DIR="/path/to/mortgage-automator"
MOBILE_DIR="$PROJECT_DIR/packages/mobile"
BUILD_DIR="$HOME/mortgage-automator-builds"

print_header() {
    echo -e "\n${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║${NC} $1"
    echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}\n"
}

print_step() {
    echo -e "${YELLOW}→${NC} $1"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

main() {
    print_header "Mortgage Automator - Build Script"
    
    # Check prerequisites
    print_step "Checking prerequisites..."
    
    if ! command -v node &> /dev/null; then
        print_error "Node.js not found. Install from https://nodejs.org"
        exit 1
    fi
    print_success "Node.js: $(node --version)"
    
    if ! command -v npm &> /dev/null; then
        print_error "npm not found"
        exit 1
    fi
    print_success "npm: $(npm --version)"
    
    if ! command -v pnpm &> /dev/null; then
        print_step "Installing pnpm..."
        npm install -g pnpm
    fi
    print_success "pnpm: $(pnpm --version)"
    
    if ! command -v eas &> /dev/null; then
        print_step "Installing EAS CLI..."
        npm install -g eas-cli
    fi
    print_success "EAS CLI: $(eas --version)"
    
    # Navigate to project
    print_step "Navigating to project..."
    cd "$MOBILE_DIR"
    print_success "In: $(pwd)"
    
    # Check Expo authentication
    print_step "Checking Expo authentication..."
    if ! eas whoami &> /dev/null; then
        print_step "Please log in to Expo..."
        eas login
    fi
    print_success "Logged in as: $(eas whoami)"
    
    # Verify project link
    print_step "Verifying EAS project..."
    if ! eas project:info &> /dev/null; then
        print_step "Creating new EAS project..."
        eas project:create --name "Mortgage Automator Mobile"
    fi
    print_success "Project linked"
    
    # Install dependencies
    print_step "Installing dependencies..."
    cd "$PROJECT_DIR"
    pnpm install
    print_success "Dependencies installed"
    
    # Create build directory
    mkdir -p "$BUILD_DIR"
    print_success "Build directory: $BUILD_DIR"
    
    # Build iOS
    print_header "Building iOS App"
    print_step "Starting iOS build (this takes 10-15 minutes)..."
    cd "$MOBILE_DIR"
    
    eas build --platform ios --profile production --wait
    print_success "iOS build complete!"
    
    # Build Android
    print_header "Building Android App"
    print_step "Starting Android build (this takes 10-15 minutes)..."
    
    eas build --platform android --profile production --wait
    print_success "Android build complete!"
    
    # Summary
    print_header "Build Complete!"
    echo -e "${GREEN}Build files ready for upload!${NC}\n"
    echo -e "  ${BLUE}iOS:${NC} .ipa file (upload to App Store Connect)"
    echo -e "  ${BLUE}Android:${NC} .aab file (upload to Google Play Console)\n"
    echo -e "${YELLOW}Check your Expo dashboard for download links${NC}\n"
    print_success "Build process completed successfully!"
}

main "$@"
```

### Step 2: Update the Project Path

**Important!** Edit the script and change this line:

```bash
PROJECT_DIR="/path/to/mortgage-automator"
```

To your actual project path:

**On Mac/Linux:**
```bash
PROJECT_DIR="/Users/yourname/mortgage-automator"
```

**On Windows (Git Bash):**
```bash
PROJECT_DIR="/c/Users/yourname/mortgage-automator"
```

**On Windows (PowerShell):**
```bash
PROJECT_DIR="C:\Users\yourname\mortgage-automator"
```

### Step 3: Make Script Executable (Mac/Linux only)

Open terminal and run:
```bash
chmod +x build.sh
```

### Step 4: Run the Script

**On Mac/Linux:**
```bash
./build.sh
```

**On Windows (Git Bash):**
```bash
bash build.sh
```

**On Windows (PowerShell):**
```bash
powershell -ExecutionPolicy Bypass -File build.sh
```

---

## ⏱️ What Happens Next

The script will automatically:

1. **Check Prerequisites** (1 min)
   - Verify Node.js, npm, pnpm, EAS CLI are installed
   - Install missing tools if needed

2. **Authenticate** (2 min)
   - Check if you're logged in to Expo
   - If not, prompt you to login with your credentials:
     - Username: `vivghai`
     - Password: `ShriSai123$`

3. **Link Project** (1 min)
   - Verify your EAS project is linked
   - Create new project if needed

4. **Install Dependencies** (3-5 min)
   - Install all npm packages

5. **Build iOS** (10-15 min)
   - Compile iOS app
   - Generate `.ipa` file
   - Upload to EAS servers

6. **Build Android** (10-15 min)
   - Compile Android app
   - Generate `.aab` file
   - Upload to EAS servers

7. **Complete** (1 min)
   - Show summary with file locations
   - Ready for app store submission

**Total Time: ~35-40 minutes**

---

## 📥 Download Your Build Files

After the script completes, download your files:

1. Go to **https://expo.dev**
2. Log in with your account (vivghai)
3. Click your project **"Mortgage Automator Mobile"**
4. Go to **"Builds"** tab
5. Find your latest builds
6. Download both files:
   - **iOS**: `Mortgage-Automator-0.1.0.ipa`
   - **Android**: `Mortgage-Automator-0.1.0.aab`

---

## ✅ Success Indicators

When the script completes successfully, you should see:

```
╔════════════════════════════════════════════════════════════╗
║ Build Complete!
╚════════════════════════════════════════════════════════════╝

Build files ready for upload!

  iOS: .ipa file (upload to App Store Connect)
  Android: .aab file (upload to Google Play Console)

Check your Expo dashboard for download links

✓ Build process completed successfully!
```

---

## 🐛 Troubleshooting

### "Node.js not found"
- Install Node.js from https://nodejs.org
- Restart your terminal after installation

### "eas login failed"
- Make sure you have internet connection
- Try logging out first: `eas logout`
- Then run the script again

### "Build failed"
- Check your internet connection
- Make sure you have enough disk space (at least 5GB)
- Try running the script again

### "Permission denied"
- Make sure you made the script executable: `chmod +x build.sh`
- Try running with `bash build.sh` instead

---

## 📚 Next Steps

After your builds are ready:

1. **Download the files** from Expo dashboard
2. **Follow COMPLETE_BUILD_SUBMISSION_GUIDE.md** for app store submission
3. **Upload to App Store Connect** (iOS .ipa)
4. **Upload to Google Play Console** (Android .aab)
5. **Add testers** and send invitations
6. **Monitor feedback** and metrics

---

## 🆘 Need Help?

- **Expo Docs**: https://docs.expo.dev
- **EAS Build**: https://docs.expo.dev/eas-update/introduction
- **Community**: https://forums.expo.dev

---

**Last Updated**: April 10, 2026
**Version**: 1.0
