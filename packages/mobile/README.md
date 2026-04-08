# Mortgage Automator Mobile App

React Native mobile application for Mortgage Automator platform, built with Expo for iOS and Android.

## Overview

This is a sub-project within the Mortgage Automator monorepo. It provides native mobile experiences for Loan Officers (field-based deal management) and Collections Agents (delinquency management).

## Project Structure

```
packages/mobile/
├── src/
│   ├── components/          # Reusable UI components
│   ├── screens/             # Screen components (LO, Collections, Auth)
│   ├── hooks/               # Custom React hooks
│   ├── services/            # API services, storage, sync
│   ├── utils/               # Utility functions
│   ├── types/               # TypeScript type definitions
│   ├── db/                  # SQLite database setup
│   ├── sync/                # Offline sync engine
│   ├── theme/               # Design tokens, theming
│   ├── navigation/          # Navigation configuration
│   ├── contexts/            # React contexts
│   ├── App.tsx              # Root component
│   └── main.tsx             # Entry point
├── assets/                  # Images, icons, fonts
├── app.json                 # Expo configuration
├── eas.json                 # EAS Build configuration
├── package.json             # Dependencies
├── tsconfig.json            # TypeScript configuration
├── jest.config.js           # Testing configuration
└── babel.config.js          # Babel configuration
```

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm 8+
- Expo CLI: `npm install -g expo-cli`
- iOS: Xcode (for iOS development)
- Android: Android Studio (for Android development)

### Installation

1. Install dependencies from the root directory:
```bash
cd ../..
pnpm install
```

2. Navigate to the mobile directory:
```bash
cd packages/mobile
```

3. Start the development server:
```bash
pnpm dev
```

### Development Scripts

- `pnpm dev` — Start Expo development server
- `pnpm dev:ios` — Start and open iOS simulator
- `pnpm dev:android` — Start and open Android emulator
- `pnpm build` — Build for production
- `pnpm build:ios` — Build iOS app with EAS
- `pnpm build:android` — Build Android app with EAS
- `pnpm test` — Run tests
- `pnpm test:watch` — Run tests in watch mode
- `pnpm test:coverage` — Generate coverage report
- `pnpm lint` — Run ESLint
- `pnpm format` — Format code with Prettier
- `pnpm type-check` — Check TypeScript types

## Architecture

### State Management

The app uses **Zustand** for global state management with the following stores:

- `authStore` — User authentication and session
- `dealStore` — Deal pipeline and selected deal
- `loanStore` — Delinquent loans and selected loan
- `syncStore` — Offline queue and sync status
- `uiStore` — Navigation, modals, toasts

### Offline-First Design

The app is built with offline-first principles using SQLite for local storage:

- All data is cached locally in SQLite
- Mutations are queued when offline
- Automatic sync when network is available
- Conflict resolution using last-write-wins strategy

### API Integration

The app uses **tRPC** for type-safe API communication:

- Reuses existing backend API from the web platform
- Automatic serialization/deserialization with SuperJSON
- Request queuing and retry logic

### Navigation

React Navigation is used for navigation with the following structure:

```
RootNavigator
├── AuthStack (Login, Signup)
└── AppStack
    ├── LoanOfficerTabs
    │   ├── DealPipeline
    │   ├── DealDetail
    │   └── Profile
    └── CollectionAgentTabs
        ├── DelinquentLoans
        ├── LoanDetail
        └── Profile
```

## Features

### Loan Officer Features

- Deal pipeline with Kanban and List views
- Deal detail with conditions, documents, notes, timeline
- Add notes with photo capture
- Upload documents
- Mark conditions as satisfied
- Update deal status
- Offline access to assigned deals

### Collections Agent Features

- Delinquent loans list with filtering
- Loan detail with payment history and collection notes
- Log collection calls with outcomes
- Record payment arrangements
- Update collection status
- Offline access to assigned loans

### Cross-Platform Features

- Push notifications for key events
- Background sync
- Local data caching
- Network status detection
- Secure token storage

## Testing

The app uses **Jest** and **React Native Testing Library** for testing:

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Generate coverage report
pnpm test:coverage
```

Test files are located in `__tests__` directories alongside source files.

## Build & Deployment

### Development Build

```bash
pnpm dev:ios      # iOS simulator
pnpm dev:android  # Android emulator
```

### Production Build

Using EAS Build (Expo Application Services):

```bash
# Build for iOS
pnpm build:ios

# Build for Android
pnpm build:android
```

### App Store Submission

1. iOS: Submit to Apple App Store via App Store Connect
2. Android: Submit to Google Play Store via Play Console

## Environment Variables

Create a `.env` file in the mobile directory:

```env
EXPO_PUBLIC_API_URL=https://api.lendautomate.com
EXPO_PUBLIC_OAUTH_CLIENT_ID=your-client-id
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-firebase-project
```

## Contributing

1. Create a feature branch from `main`
2. Make your changes and write tests
3. Run `pnpm lint` and `pnpm format`
4. Submit a pull request

## Performance Targets

- Bundle size: <50MB (APK), <50MB (IPA)
- Average response time: <100ms
- Crash rate: <2%
- App store rating: 4.5+

## Known Issues

- None currently documented

## Future Roadmap

- Phase 2: Underwriter and Fund Manager features
- Phase 3: Borrower portal mobile app
- Phase 4: Advanced search with AI
- Phase 5: Offline map integration

## Support

For issues or questions, please refer to the main project documentation or contact the development team.

## License

MIT
