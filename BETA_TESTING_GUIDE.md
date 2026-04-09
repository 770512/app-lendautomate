# Mortgage Automator Mobile App - Beta Testing Guide

## Welcome to Beta Testing! 🎉

Thank you for helping us test the Mortgage Automator mobile app! This guide will help you get started and provide feedback on your experience.

## Installation

### iOS (TestFlight)

1. **Receive Invitation**
   - Check your email for TestFlight invitation
   - Click the link to open in App Store

2. **Install App**
   - Open TestFlight app on your iPhone/iPad
   - Go to "Apps" tab
   - Find "Mortgage Automator"
   - Tap "Install" button

3. **Launch App**
   - App will download and install
   - Tap "Open" to launch
   - Grant permissions when prompted

### Android (Play Store)

1. **Receive Invitation**
   - Check your email for Play Store invitation
   - Click the link to open in Play Store

2. **Install App**
   - Open Play Store app on your Android device
   - Search for "Mortgage Automator"
   - Tap "Install" button

3. **Launch App**
   - App will download and install
   - Tap "Open" to launch
   - Grant permissions when prompted

## Initial Setup

### 1. Login

- **Email**: Use your work email address
- **Password**: Use your Mortgage Automator credentials
- **OAuth**: Or use OAuth login if configured

### 2. Grant Permissions

The app requests the following permissions:

| Permission | Purpose | Required |
|-----------|---------|----------|
| Camera | Capture property photos | Yes (for Loan Officers) |
| Photo Library | Select photos from gallery | Yes (for Loan Officers) |
| Notifications | Receive deal alerts | Yes |
| Location | Optional location tagging | No |

### 3. Configure Profile

- Set your role (Loan Officer or Collections Agent)
- Configure notification preferences
- Set quiet hours for alerts

## Feature Testing Checklist

### 1. Deal Pipeline (Loan Officers)

**Test the following:**

- [ ] View deals in Kanban view
  - [ ] Drag deals between columns
  - [ ] See deal count per column
  - [ ] View deal details on tap

- [ ] Switch to List view
  - [ ] See all deals in list format
  - [ ] Sort by different fields
  - [ ] Filter by status

- [ ] Search deals
  - [ ] Search by borrower name
  - [ ] Search by deal ID
  - [ ] Save search filters

- [ ] View deal statistics
  - [ ] Total deals count
  - [ ] Pipeline breakdown chart
  - [ ] Recent activity feed

**Expected Behavior:**
- Smooth scrolling and animations
- Quick response to user actions
- No crashes or freezes

### 2. Deal Details (Loan Officers)

**Test the following:**

- [ ] View Overview tab
  - [ ] Borrower information
  - [ ] Loan details
  - [ ] Property information

- [ ] View Conditions tab
  - [ ] Condition list
  - [ ] Mark conditions complete
  - [ ] Add notes to conditions

- [ ] View Documents tab
  - [ ] Upload documents
  - [ ] Download documents
  - [ ] Share documents
  - [ ] View document preview

- [ ] View Notes tab
  - [ ] Add text notes
  - [ ] Capture photos
  - [ ] Select from gallery
  - [ ] View note history

- [ ] View Timeline tab
  - [ ] See all deal events
  - [ ] View event details
  - [ ] Scroll through timeline

- [ ] View Activity tab
  - [ ] See recent activity
  - [ ] Filter by activity type
  - [ ] View timestamps

**Expected Behavior:**
- All tabs load quickly
- Photos display properly
- No data loss on navigation

### 3. Offline Functionality

**Test the following:**

- [ ] Enable airplane mode
  - [ ] App continues to work
  - [ ] Can view cached deals
  - [ ] Can add notes offline
  - [ ] Can capture photos offline

- [ ] Disable airplane mode
  - [ ] App syncs automatically
  - [ ] Sync status shows progress
  - [ ] Data merges correctly
  - [ ] No data loss

- [ ] Network interruption
  - [ ] Toggle WiFi on/off
  - [ ] App handles gracefully
  - [ ] Sync retries automatically
  - [ ] User sees sync status

**Expected Behavior:**
- No crashes when losing connection
- Sync completes successfully
- No duplicate data

### 4. Push Notifications

**Test the following:**

- [ ] Receive deal alerts
  - [ ] New deal assigned
  - [ ] Deal status changed
  - [ ] Condition completed
  - [ ] Document uploaded

- [ ] Notification Center
  - [ ] View all notifications
  - [ ] Filter by type
  - [ ] Mark as read
  - [ ] Delete notifications

- [ ] Notification Settings
  - [ ] Enable/disable alerts
  - [ ] Set quiet hours
  - [ ] Configure DND mode

**Expected Behavior:**
- Notifications arrive promptly
- Tapping notification opens deal
- Settings persist

### 5. Collections Agent Features

**Test the following:**

- [ ] View Delinquent Loans
  - [ ] See list of delinquent loans
  - [ ] Filter by DPD (Days Past Due)
  - [ ] Sort by amount owed
  - [ ] View borrower contact info

- [ ] Log Collection Call
  - [ ] Select call outcome
  - [ ] Enter promised payment
  - [ ] Set follow-up date
  - [ ] Add call notes

- [ ] Collections Dashboard
  - [ ] View performance metrics
  - [ ] See contact rate
  - [ ] View promise-to-pay rate
  - [ ] See recovery rate

**Expected Behavior:**
- Data saves correctly
- Metrics update in real-time
- No crashes

### 6. Document Management

**Test the following:**

- [ ] Upload Document
  - [ ] Select file from device
  - [ ] See upload progress
  - [ ] Document appears in list
  - [ ] Can download document

- [ ] Share Document
  - [ ] Share via email
  - [ ] Share via messaging
  - [ ] Recipient can access

- [ ] Download Document
  - [ ] Download to device
  - [ ] Open in app viewer
  - [ ] Save to device storage

**Expected Behavior:**
- Uploads complete successfully
- Downloads work offline
- No file corruption

### 7. Dashboard

**Test the following:**

- [ ] View Key Metrics
  - [ ] Total deals count
  - [ ] Pipeline breakdown
  - [ ] Performance charts
  - [ ] Recent activity

- [ ] Refresh Data
  - [ ] Pull to refresh
  - [ ] Data updates
  - [ ] Timestamps update

**Expected Behavior:**
- Charts display correctly
- Data is accurate
- Refresh works smoothly

## Performance Testing

### Responsiveness

- [ ] App launches in < 3 seconds
- [ ] Screens load in < 1 second
- [ ] Scrolling is smooth (60 fps)
- [ ] No lag when typing

### Battery Usage

- [ ] App doesn't drain battery quickly
- [ ] Background sync uses minimal power
- [ ] Notifications don't cause excessive wake-ups

### Data Usage

- [ ] App uses minimal cellular data
- [ ] Offline mode reduces data usage
- [ ] Sync is efficient

### Storage

- [ ] App size < 50 MB
- [ ] Cache doesn't grow excessively
- [ ] Can delete cache without issues

## Bug Reporting

### Report a Bug

1. **In-App Feedback**
   - Tap "Help" button
   - Select "Report a Bug"
   - Describe the issue
   - Attach screenshot if possible
   - Submit

2. **Via Email**
   - Send to: beta-feedback@lendautomate.com
   - Include:
     - Device model and OS version
     - App version
     - Steps to reproduce
     - Expected vs actual behavior
     - Screenshot or video

3. **Via Slack**
   - Post in #mobile-beta channel
   - Include same details as email

### Bug Report Template

```
Title: [Brief description of bug]

Device: iPhone 14 Pro / Samsung Galaxy S23
OS Version: iOS 17.2 / Android 13
App Version: 0.1.0

Steps to Reproduce:
1. ...
2. ...
3. ...

Expected Behavior:
[What should happen]

Actual Behavior:
[What actually happens]

Screenshot/Video:
[Attach if available]
```

## Feature Requests

### Suggest a Feature

1. **In-App Feedback**
   - Tap "Help" button
   - Select "Request a Feature"
   - Describe the feature
   - Explain the benefit
   - Submit

2. **Via Email**
   - Send to: beta-feedback@lendautomate.com
   - Subject: "Feature Request: [Title]"
   - Include use case and benefit

### Feature Request Template

```
Title: [Brief description of feature]

Use Case:
[Describe the problem this solves]

Proposed Solution:
[How the feature should work]

Benefit:
[Why this feature is important]

Priority:
[ ] Nice to have
[ ] Important
[ ] Critical
```

## Testing Schedule

### Week 1: Core Features
- [ ] Installation and setup
- [ ] Deal pipeline and details
- [ ] Basic offline functionality

### Week 2: Advanced Features
- [ ] Document management
- [ ] Push notifications
- [ ] Collections features

### Week 3: Performance & Polish
- [ ] Performance testing
- [ ] Edge case testing
- [ ] User experience feedback

### Week 4: Final Testing
- [ ] Regression testing
- [ ] Final bug fixes
- [ ] Release preparation

## Feedback Sessions

**Weekly Sync Calls**
- **Time**: Every Thursday at 2:00 PM EST
- **Duration**: 30 minutes
- **Topics**: Bug reviews, feature feedback, roadmap discussion
- **Link**: [Zoom link will be provided]

**Async Feedback**
- Submit feedback anytime via in-app form
- Response within 24 hours
- Prioritization based on impact

## FAQ

**Q: The app crashed. What should I do?**
A: Report the crash with steps to reproduce. Check your device storage (may need to free up space).

**Q: I lost my data when I went offline. Why?**
A: Data should sync automatically. If it doesn't, try:
1. Check internet connection
2. Force close and reopen app
3. Wait 30 seconds for sync
4. Report if issue persists

**Q: The app is slow. What can I do?**
A: Try:
1. Close other apps
2. Restart your device
3. Clear app cache (Settings > Apps > Mortgage Automator > Storage)
4. Reinstall app if issue persists

**Q: How do I update to the latest version?**
A: For TestFlight, updates are automatic. For Play Store, check for updates in app store.

**Q: Can I use the app on multiple devices?**
A: Yes, login on any device with your credentials. Data syncs across devices.

**Q: How long will beta testing last?**
A: Approximately 4 weeks. We'll notify you when moving to production.

## Support

**Need Help?**
- Email: beta-support@lendautomate.com
- Slack: #mobile-beta-support
- Phone: [Support number will be provided]

**Report Critical Issues**
- Email: critical-issues@lendautomate.com
- Include: Device, OS version, steps to reproduce, screenshot

## Thank You! 🙏

Your feedback is invaluable in making Mortgage Automator the best mobile app for loan officers and collections agents. Thank you for your time and effort in testing!

---

**Beta Testing Period**: April 9 - May 9, 2026
**App Version**: 0.1.0
**Last Updated**: April 9, 2026
