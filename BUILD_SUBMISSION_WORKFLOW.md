# Build & Submission Workflow

## Complete Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    MORTGAGE AUTOMATOR BUILD WORKFLOW                    │
└─────────────────────────────────────────────────────────────────────────┘

PHASE 1: SETUP (15 minutes)
┌──────────────────────────────────────────────────────────────────────────┐
│                                                                          │
│  1. Create Expo Account          2. Install EAS CLI       3. Login      │
│     https://expo.dev                npm install -g          eas login    │
│     ✓ Sign up                       eas-cli                ✓ Enter creds │
│     ✓ Verify email                 ✓ Verify install       ✓ Confirmed   │
│                                                                          │
│  4. Link Project                 5. Verify Setup                        │
│     eas project:create              eas project:info                    │
│     ✓ Project created              ✓ Project ID shown                   │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
                                    ↓
PHASE 2: BUILD (30 minutes)
┌──────────────────────────────────────────────────────────────────────────┐
│                                                                          │
│  Build iOS                       Build Android                          │
│  ─────────────────────────────   ─────────────────────────────────      │
│  eas build --platform ios        eas build --platform android           │
│  --profile production            --profile production                   │
│  --wait                          --wait                                 │
│                                                                          │
│  ↓ (10-15 min)                   ↓ (10-15 min)                          │
│                                                                          │
│  ✓ .ipa file generated           ✓ .aab file generated                  │
│  ✓ Download link provided        ✓ Download link provided              │
│                                                                          │
│  Download from:                  Download from:                        │
│  • Expo dashboard                • Expo dashboard                       │
│  • Terminal link                 • Terminal link                        │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
                    ↓                                ↓
PHASE 3: SUBMIT TO APP STORES (40 minutes)
┌─────────────────────────────────┐  ┌──────────────────────────────────┐
│   APPLE APP STORE (20 min)      │  │  GOOGLE PLAY STORE (20 min)      │
├─────────────────────────────────┤  ├──────────────────────────────────┤
│                                 │  │                                  │
│ 1. Go to App Store Connect      │  │ 1. Go to Google Play Console     │
│    appstoreconnect.apple.com    │  │    play.google.com/console       │
│                                 │  │                                  │
│ 2. Create new app               │  │ 2. Create new app                │
│    • Name: Mortgage Automator   │  │    • Name: Mortgage Automator    │
│    • Bundle ID:                 │  │    • Package:                    │
│      com.lendautomate.mobile    │  │      com.lendautomate.mobile     │
│                                 │  │                                  │
│ 3. Fill app details             │  │ 3. Fill app details              │
│    • Category: Finance          │  │    • Category: Finance           │
│    • Description                │  │    • Description                 │
│    • Screenshots                │  │    • Screenshots                 │
│    • App icon                   │  │    • App icon                    │
│                                 │  │                                  │
│ 4. Upload .ipa build            │  │ 4. Upload .aab build             │
│    TestFlight → Builds          │  │    Testing → Internal testing    │
│                                 │  │                                  │
│ 5. Add testers                  │  │ 5. Add testers                   │
│    TestFlight → Internal        │  │    Testers → Create list         │
│                                 │  │                                  │
│ 6. Send invitations             │  │ 6. Send invitations              │
│    Testers receive email        │  │    Testers receive email         │
│                                 │  │                                  │
└─────────────────────────────────┘  └──────────────────────────────────┘
        ↓                                       ↓
┌─────────────────────────────────┐  ┌──────────────────────────────────┐
│   TESTFLIGHT TESTING            │  │  PLAY STORE TESTING              │
├─────────────────────────────────┤  ├──────────────────────────────────┤
│                                 │  │                                  │
│ ✓ Testers install via TestFlight│  │ ✓ Testers install via Play Store │
│ ✓ Test on real devices          │  │ ✓ Test on real devices           │
│ ✓ Submit crash reports          │  │ ✓ Submit crash reports           │
│ ✓ Provide feedback              │  │ ✓ Provide feedback               │
│                                 │  │                                  │
│ Monitor in:                     │  │ Monitor in:                      │
│ App Store Connect →             │  │ Google Play Console →            │
│ TestFlight → Feedback           │  │ Testing → Feedback               │
│                                 │  │                                  │
└─────────────────────────────────┘  └──────────────────────────────────┘
        ↓                                       ↓
PHASE 4: PRODUCTION RELEASE (Optional)
┌─────────────────────────────────┐  ┌──────────────────────────────────┐
│   SUBMIT TO APP STORE           │  │  SUBMIT TO PLAY STORE            │
├─────────────────────────────────┤  ├──────────────────────────────────┤
│                                 │  │                                  │
│ When ready for production:      │  │ When ready for production:       │
│                                 │  │                                  │
│ 1. Go to Submission tab         │  │ 1. Go to Release → Production   │
│ 2. Fill required info           │  │ 2. Create new release            │
│ 3. Submit for review            │  │ 3. Upload .aab build             │
│ 4. Wait for approval            │  │ 4. Add release notes             │
│    (typically 24-48 hours)      │  │ 5. Start rollout                 │
│                                 │  │    (typically 2-4 hours)         │
│ 5. App goes live on App Store   │  │ 6. App goes live on Play Store   │
│                                 │  │                                  │
└─────────────────────────────────┘  └──────────────────────────────────┘
```

---

## Key Files & Commands

### Configuration Files
```
/home/ubuntu/mortgage-automator/packages/mobile/
├── app.json              ← App metadata (name, version, IDs)
├── eas.json              ← Build profiles (preview, production)
└── package.json          ← Dependencies
```

### Essential Commands
```bash
# Setup
eas login                                    # Login to Expo
eas project:create --name "App Name"        # Create EAS project
eas project:info                            # View project info

# Building
eas build --platform ios --profile production --wait
eas build --platform android --profile production --wait
eas build --platform all --profile production --wait

# Monitoring
eas build:list                               # List all builds
eas build:view <build-id>                   # View specific build
eas build:log <build-id>                    # View build logs
```

---

## Timeline

| Phase | Task | Time | Status |
|-------|------|------|--------|
| 1 | Create Expo account | 5 min | ⏳ TODO |
| 1 | Install EAS CLI | 2 min | ⏳ TODO |
| 1 | Login to EAS | 1 min | ⏳ TODO |
| 1 | Link project | 2 min | ⏳ TODO |
| 1 | Verify setup | 1 min | ⏳ TODO |
| 2 | Build iOS | 15 min | ⏳ TODO |
| 2 | Build Android | 15 min | ⏳ TODO |
| 3 | Create App Store app | 5 min | ⏳ TODO |
| 3 | Upload iOS build | 5 min | ⏳ TODO |
| 3 | Add iOS testers | 5 min | ⏳ TODO |
| 3 | Create Play Store app | 5 min | ⏳ TODO |
| 3 | Upload Android build | 5 min | ⏳ TODO |
| 3 | Add Android testers | 5 min | ⏳ TODO |
| **Total** | | **90 min** | |

---

## Success Criteria

✅ **Phase 1 Complete When:**
- Expo account created and verified
- EAS CLI installed and authenticated
- Project linked to EAS
- `eas project:info` shows project details

✅ **Phase 2 Complete When:**
- iOS build completed (`.ipa` file generated)
- Android build completed (`.aab` file generated)
- Both files downloaded successfully

✅ **Phase 3 Complete When:**
- App created in App Store Connect
- App created in Google Play Console
- Builds uploaded to TestFlight and Play Store
- Testers invited and received invitations

✅ **Phase 4 Complete When:**
- Beta testing feedback collected
- Issues resolved
- Apps submitted for production review
- Apps live on both stores

---

## Troubleshooting Quick Links

| Issue | Solution |
|-------|----------|
| Build fails | Check `eas build:log <build-id>` |
| Login fails | Run `eas logout` then `eas login` again |
| Project not linked | Run `eas project:create --name "App Name"` |
| App Store upload fails | Verify bundle ID matches app ID |
| Play Store upload fails | Verify package name matches app package |

---

## Next Steps

1. **Start with Phase 1**: Follow EXPO_QUICK_START.md
2. **Detailed guide**: See EXPO_ACCOUNT_SETUP_GUIDE.md
3. **Build apps**: Execute Phase 2 commands
4. **Submit to stores**: Follow Phase 3 instructions
5. **Monitor feedback**: Use Phase 4 monitoring

---

**Last Updated**: April 9, 2026
**Maintained By**: Mortgage Automator Team
