#!/bin/bash

# Mobile App Deployment Script
# Builds and submits the mobile app to TestFlight and Play Store

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}🚀 Mobile App Deployment Script${NC}"
echo "=================================="

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"

if ! command -v eas &> /dev/null; then
    echo -e "${RED}❌ EAS CLI not found. Install with: npm install -g eas-cli${NC}"
    exit 1
fi

if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js not found${NC}"
    exit 1
fi

if ! command -v pnpm &> /dev/null; then
    echo -e "${RED}❌ pnpm not found${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Prerequisites met${NC}"

# Parse arguments
PLATFORM=${1:-"all"}
PROFILE=${2:-"preview"}

if [ "$PLATFORM" != "ios" ] && [ "$PLATFORM" != "android" ] && [ "$PLATFORM" != "all" ]; then
    echo -e "${RED}Invalid platform. Use: ios, android, or all${NC}"
    exit 1
fi

if [ "$PROFILE" != "preview" ] && [ "$PROFILE" != "production" ]; then
    echo -e "${RED}Invalid profile. Use: preview or production${NC}"
    exit 1
fi

# Install dependencies
echo -e "${YELLOW}Installing dependencies...${NC}"
pnpm install
echo -e "${GREEN}✓ Dependencies installed${NC}"

# Build iOS
if [ "$PLATFORM" = "ios" ] || [ "$PLATFORM" = "all" ]; then
    echo -e "${YELLOW}Building iOS app for $PROFILE...${NC}"
    eas build --platform ios --profile "$PROFILE"
    echo -e "${GREEN}✓ iOS build complete${NC}"
fi

# Build Android
if [ "$PLATFORM" = "android" ] || [ "$PLATFORM" = "all" ]; then
    echo -e "${YELLOW}Building Android app for $PROFILE...${NC}"
    eas build --platform android --profile "$PROFILE"
    echo -e "${GREEN}✓ Android build complete${NC}"
fi

# Submit to stores (preview profile)
if [ "$PROFILE" = "preview" ]; then
    echo -e "${YELLOW}Submitting to beta channels...${NC}"
    
    if [ "$PLATFORM" = "ios" ] || [ "$PLATFORM" = "all" ]; then
        echo -e "${YELLOW}Submitting iOS to TestFlight...${NC}"
        eas submit --platform ios --latest
        echo -e "${GREEN}✓ iOS submitted to TestFlight${NC}"
    fi
    
    if [ "$PLATFORM" = "android" ] || [ "$PLATFORM" = "all" ]; then
        echo -e "${YELLOW}Submitting Android to Play Store beta...${NC}"
        eas submit --platform android --latest --track internal
        echo -e "${GREEN}✓ Android submitted to Play Store beta${NC}"
    fi
fi

echo -e "${GREEN}✅ Deployment complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Check TestFlight/Play Store for your builds"
echo "2. Create beta groups and invite testers"
echo "3. Monitor crash logs and feedback"
echo "4. Iterate based on tester feedback"
