# Expo Account Setup - Quick Start Checklist

## 🚀 Get Started in 5 Steps

### Step 1: Create Expo Account (5 minutes)
- [ ] Go to https://expo.dev
- [ ] Click "Sign Up"
- [ ] Create account with email or GitHub
- [ ] Verify email
- [ ] **Note your username**: ___________________

### Step 2: Install EAS CLI (2 minutes)
```bash
npm install -g eas-cli
eas --version
```
- [ ] Verify EAS CLI installed

### Step 3: Login to EAS (1 minute)
```bash
eas login
```
- [ ] Enter your Expo username and password
- [ ] Confirm login successful

### Step 4: Link Your Project (2 minutes)
```bash
cd /home/ubuntu/mortgage-automator/packages/mobile
eas project:create --name "Mortgage Automator Mobile"
```
- [ ] Project created successfully
- [ ] **Note your Project ID**: ___________________

### Step 5: Verify Setup (1 minute)
```bash
eas project:info
```
- [ ] See project information displayed

---

## ✅ You're Ready to Build!

Once you complete the 5 steps above, you can generate builds:

```bash
# Build iOS
eas build --platform ios --profile production --wait

# Build Android
eas build --platform android --profile production --wait

# Or both at once
eas build --platform all --profile production --wait
```

---

## 📚 Full Documentation

For detailed instructions, see: **EXPO_ACCOUNT_SETUP_GUIDE.md**

---

## 🆘 Need Help?

- **Expo Docs**: https://docs.expo.dev
- **EAS Build**: https://docs.expo.dev/eas-update/introduction
- **Community**: https://forums.expo.dev

---

**Time to Complete**: ~15 minutes
**Next Step**: Follow the full guide in EXPO_ACCOUNT_SETUP_GUIDE.md
