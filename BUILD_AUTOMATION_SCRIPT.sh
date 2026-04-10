#!/bin/bash

# Mortgage Automator - Automated Build & Submission Script
# This script automates the entire build process from setup to ready-for-submission

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_DIR="/home/ubuntu/mortgage-automator"
MOBILE_DIR="$PROJECT_DIR/packages/mobile"
EXPO_USERNAME="vivghai"
BUILD_DIR="$HOME/mortgage-automator-builds"

# Functions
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

# Main script
main() {
    print_header "Mortgage Automator - Automated Build Script"
    
    # Step 1: Check prerequisites
    print_step "Checking prerequisites..."
    
    if ! command -v node &> /dev/null; then
        print_error "Node.js not found. Install from https://nodejs.org"
        exit 1
    fi
    print_success "Node.js installed: $(node --version)"
    
    if ! command -v npm &> /dev/null; then
        print_error "npm not found"
        exit 1
    fi
    print_success "npm installed: $(npm --version)"
    
    if ! command -v pnpm &> /dev/null; then
        print_step "Installing pnpm..."
        npm install -g pnpm
    fi
    print_success "pnpm installed: $(pnpm --version)"
    
    if ! command -v eas &> /dev/null; then
        print_step "Installing EAS CLI..."
        npm install -g eas-cli
    fi
    print_success "EAS CLI installed: $(eas --version)"
    
    # Step 2: Navigate to project
    print_step "Navigating to project directory..."
    cd "$MOBILE_DIR"
    print_success "In directory: $(pwd)"
    
    # Step 3: Check Expo authentication
    print_step "Checking Expo authentication..."
    if ! eas whoami &> /dev/null; then
        print_step "Not logged in. Please log in to Expo..."
        eas login
    fi
    print_success "Logged in as: $(eas whoami)"
    
    # Step 4: Verify project is linked
    print_step "Verifying EAS project link..."
    if ! eas project:info &> /dev/null; then
        print_step "Project not linked. Creating new EAS project..."
        eas project:create --name "Mortgage Automator Mobile"
    fi
    print_success "Project linked: $(eas project:info | grep 'Project ID')"
    
    # Step 5: Install dependencies
    print_step "Installing dependencies..."
    cd "$PROJECT_DIR"
    pnpm install
    print_success "Dependencies installed"
    
    # Step 6: Create build directory
    print_step "Creating build directory..."
    mkdir -p "$BUILD_DIR"
    print_success "Build directory: $BUILD_DIR"
    
    # Step 7: Build iOS
    print_header "Building iOS App"
    print_step "Starting iOS build (this takes 10-15 minutes)..."
    cd "$MOBILE_DIR"
    
    ios_build_id=$(eas build --platform ios --profile production --json 2>&1 | grep -o '"id":"[^"]*' | cut -d'"' -f4)
    
    if [ -z "$ios_build_id" ]; then
        print_error "Failed to get iOS build ID"
        exit 1
    fi
    
    print_success "iOS build started: $ios_build_id"
    print_step "Waiting for iOS build to complete..."
    
    # Wait for iOS build
    while true; do
        status=$(eas build:view "$ios_build_id" --json 2>&1 | grep -o '"status":"[^"]*' | cut -d'"' -f4)
        
        if [ "$status" = "FINISHED" ]; then
            print_success "iOS build completed!"
            break
        elif [ "$status" = "ERRORED" ]; then
            print_error "iOS build failed"
            eas build:log "$ios_build_id"
            exit 1
        else
            echo -e "${YELLOW}  Status: $status${NC}"
            sleep 30
        fi
    done
    
    # Download iOS build
    print_step "Downloading iOS build..."
    ios_url=$(eas build:view "$ios_build_id" --json 2>&1 | grep -o '"artifactUrl":"[^"]*' | cut -d'"' -f4)
    
    if [ -z "$ios_url" ]; then
        print_error "Could not get iOS download URL"
        exit 1
    fi
    
    curl -L -o "$BUILD_DIR/Mortgage-Automator-0.1.0.ipa" "$ios_url"
    print_success "iOS build downloaded: $BUILD_DIR/Mortgage-Automator-0.1.0.ipa"
    
    # Step 8: Build Android
    print_header "Building Android App"
    print_step "Starting Android build (this takes 10-15 minutes)..."
    
    android_build_id=$(eas build --platform android --profile production --json 2>&1 | grep -o '"id":"[^"]*' | cut -d'"' -f4)
    
    if [ -z "$android_build_id" ]; then
        print_error "Failed to get Android build ID"
        exit 1
    fi
    
    print_success "Android build started: $android_build_id"
    print_step "Waiting for Android build to complete..."
    
    # Wait for Android build
    while true; do
        status=$(eas build:view "$android_build_id" --json 2>&1 | grep -o '"status":"[^"]*' | cut -d'"' -f4)
        
        if [ "$status" = "FINISHED" ]; then
            print_success "Android build completed!"
            break
        elif [ "$status" = "ERRORED" ]; then
            print_error "Android build failed"
            eas build:log "$android_build_id"
            exit 1
        else
            echo -e "${YELLOW}  Status: $status${NC}"
            sleep 30
        fi
    done
    
    # Download Android build
    print_step "Downloading Android build..."
    android_url=$(eas build:view "$android_build_id" --json 2>&1 | grep -o '"artifactUrl":"[^"]*' | cut -d'"' -f4)
    
    if [ -z "$android_url" ]; then
        print_error "Could not get Android download URL"
        exit 1
    fi
    
    curl -L -o "$BUILD_DIR/Mortgage-Automator-0.1.0.aab" "$android_url"
    print_success "Android build downloaded: $BUILD_DIR/Mortgage-Automator-0.1.0.aab"
    
    # Step 9: Summary
    print_header "Build Complete!"
    
    echo -e "${GREEN}Build files ready for submission:${NC}\n"
    echo -e "  ${BLUE}iOS Build:${NC}"
    echo -e "    File: $BUILD_DIR/Mortgage-Automator-0.1.0.ipa"
    echo -e "    Size: $(du -h "$BUILD_DIR/Mortgage-Automator-0.1.0.ipa" | cut -f1)"
    echo -e "    Build ID: $ios_build_id\n"
    
    echo -e "  ${BLUE}Android Build:${NC}"
    echo -e "    File: $BUILD_DIR/Mortgage-Automator-0.1.0.aab"
    echo -e "    Size: $(du -h "$BUILD_DIR/Mortgage-Automator-0.1.0.aab" | cut -f1)"
    echo -e "    Build ID: $android_build_id\n"
    
    echo -e "${YELLOW}Next Steps:${NC}\n"
    echo -e "  1. Follow COMPLETE_BUILD_SUBMISSION_GUIDE.md for app store submission"
    echo -e "  2. Upload iOS .ipa file to App Store Connect using Transporter"
    echo -e "  3. Upload Android .aab file to Google Play Console"
    echo -e "  4. Add testers and send invitations"
    echo -e "  5. Monitor feedback and metrics\n"
    
    print_success "Build process completed successfully!"
}

# Run main function
main "$@"
