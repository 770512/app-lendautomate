# Monorepo Structure — Mortgage Automator

This document describes the monorepo structure for Mortgage Automator, which includes the web platform, mobile app, and shared packages.

## Directory Structure

```
mortgage-automator/
├── packages/
│   ├── mobile/                  # React Native mobile app (Expo)
│   │   ├── src/
│   │   │   ├── components/      # Reusable UI components
│   │   │   ├── screens/         # Screen components (LO, Collections, Auth)
│   │   │   ├── hooks/           # Custom React hooks
│   │   │   ├── services/        # API services, storage, sync
│   │   │   ├── utils/           # Utility functions
│   │   │   ├── types/           # TypeScript type definitions
│   │   │   ├── db/              # SQLite database setup
│   │   │   ├── sync/            # Offline sync engine
│   │   │   ├── theme/           # Design tokens, theming
│   │   │   ├── navigation/      # Navigation configuration
│   │   │   ├── contexts/        # React contexts
│   │   │   ├── App.tsx          # Root component
│   │   │   └── main.tsx         # Entry point
│   │   ├── assets/              # Images, icons, fonts
│   │   ├── app.json             # Expo configuration
│   │   ├── eas.json             # EAS Build configuration
│   │   ├── package.json         # Dependencies
│   │   ├── tsconfig.json        # TypeScript configuration
│   │   ├── jest.config.js       # Testing configuration
│   │   ├── babel.config.js      # Babel configuration
│   │   └── README.md            # Mobile app documentation
│   │
│   ├── shared/                  # Shared utilities and types
│   │   ├── src/
│   │   │   ├── constants.ts     # Shared constants
│   │   │   ├── types.ts         # Shared types (if needed)
│   │   │   └── index.ts         # Public API
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── README.md
│   │
│   └── api-client/              # tRPC API client
│       ├── src/
│       │   ├── client.ts        # tRPC client setup
│       │   ├── hooks.ts         # tRPC hooks
│       │   └── index.ts         # Public API
│       ├── package.json
│       ├── tsconfig.json
│       └── README.md
│
├── client/                      # React web app (existing)
│   ├── src/
│   ├── public/
│   └── package.json
│
├── server/                      # Express backend (existing)
│   ├── routers/
│   ├── db.ts
│   └── ...
│
├── drizzle/                     # Database migrations
├── scripts/                     # Utility scripts
├── docs/                        # Documentation
│
├── pnpm-workspace.yaml          # Monorepo configuration
├── package.json                 # Root package.json
├── tsconfig.json                # Root TypeScript configuration
├── .eslintrc.json               # Root ESLint configuration
├── .prettierrc.json             # Root Prettier configuration
└── README.md                    # Root documentation
```

## Package Descriptions

### `packages/mobile`

React Native mobile app built with Expo for iOS and Android. Provides native mobile experiences for Loan Officers and Collections Agents.

**Key Features:**
- Deal pipeline management (Kanban + List views)
- Deal detail with conditions, documents, notes
- Collection call logging
- Offline-first architecture with SQLite
- Push notifications
- Background sync

**Technology Stack:**
- React Native 0.73+
- Expo 50+
- TypeScript 5+
- Zustand (state management)
- tRPC (API client)
- SQLite (local storage)
- Jest (testing)

**Scripts:**
```bash
cd packages/mobile
pnpm dev              # Start development server
pnpm dev:ios          # Start iOS simulator
pnpm dev:android      # Start Android emulator
pnpm build:ios        # Build for iOS
pnpm build:android    # Build for Android
pnpm test             # Run tests
pnpm lint             # Run linter
```

### `packages/shared`

Shared utilities, constants, and types used across web and mobile apps.

**Exports:**
- Deal status constants
- Condition types
- DPD tiers
- Collection outcomes
- Document types
- User roles
- Notification channels
- Alert severity levels
- Pagination constants
- Timeout constants
- Cache duration constants

**Technology Stack:**
- TypeScript 5+
- Zod (validation)

**Scripts:**
```bash
cd packages/shared
pnpm build        # Build TypeScript
pnpm type-check   # Check types
```

### `packages/api-client`

tRPC API client for type-safe communication with the backend. Shared between web and mobile apps.

**Exports:**
- tRPC client setup
- React Query hooks
- Type definitions from server router

**Technology Stack:**
- tRPC 10+
- React Query 5+
- SuperJSON (serialization)
- TypeScript 5+

**Scripts:**
```bash
cd packages/api-client
pnpm build        # Build TypeScript
pnpm type-check   # Check types
```

## Workspace Configuration

The monorepo is configured with `pnpm-workspace.yaml`:

```yaml
packages:
  - 'packages/**'
  - '.'
```

This allows:
- All packages to share dependencies
- Cross-package imports using `@lend-automate/*` namespace
- Efficient dependency hoisting

## Dependency Management

### Shared Dependencies

The following dependencies are hoisted to the root `node_modules`:

- `react`
- `react-native`
- `typescript`
- `zustand`
- `@trpc/client`
- `@tanstack/react-query`

### Package-Specific Dependencies

Each package has its own `package.json` with specific dependencies:

- **mobile:** React Native, Expo, navigation, camera, notifications
- **shared:** Zod (validation)
- **api-client:** tRPC, React Query, SuperJSON

## Development Workflow

### Setting Up Development Environment

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Start development servers:**
   ```bash
   # Terminal 1: Backend
   cd . && pnpm dev

   # Terminal 2: Mobile
   cd packages/mobile && pnpm dev:ios
   ```

### Adding New Packages

1. Create a new directory under `packages/`:
   ```bash
   mkdir packages/new-package
   ```

2. Create `package.json` and `tsconfig.json`

3. Add to `pnpm-workspace.yaml` (automatic if in `packages/**`)

4. Install dependencies:
   ```bash
   pnpm install
   ```

### Cross-Package Imports

Import from other packages using the `@lend-automate/*` namespace:

```typescript
// In mobile app
import { DEAL_STATUSES } from '@lend-automate/shared';
import { trpc } from '@lend-automate/api-client';
```

### Running Commands Across Packages

Run a command in all packages:

```bash
pnpm -r run build
pnpm -r run test
pnpm -r run lint
```

Run a command in a specific package:

```bash
pnpm --filter @lend-automate/mobile run dev
pnpm --filter @lend-automate/shared run build
```

## TypeScript Configuration

The root `tsconfig.json` extends to all packages via `extends: "../../tsconfig.json"`.

Each package has its own `tsconfig.json` with package-specific paths:

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "baseUrl": "./src",
    "paths": {
      "@/*": ["./*"],
      "@lend-automate/shared": ["../../packages/shared/src"],
      "@lend-automate/api-client": ["../../packages/api-client/src"]
    }
  }
}
```

## Build & Deployment

### Mobile App Build

```bash
cd packages/mobile

# Development build
pnpm dev:ios
pnpm dev:android

# Production build with EAS
pnpm build:ios
pnpm build:android
```

### Shared Package Build

```bash
cd packages/shared
pnpm build
```

### API Client Build

```bash
cd packages/api-client
pnpm build
```

## Testing

### Mobile App Tests

```bash
cd packages/mobile
pnpm test              # Run all tests
pnpm test:watch       # Watch mode
pnpm test:coverage    # Coverage report
```

### Shared Package Tests

```bash
cd packages/shared
pnpm test
```

## CI/CD Integration

The monorepo is configured for CI/CD with GitHub Actions:

- Build all packages on PR
- Run tests on all packages
- Lint code
- Type check
- Build mobile app for iOS/Android

## Best Practices

1. **Keep packages focused:** Each package should have a single responsibility
2. **Use consistent naming:** Use `@lend-automate/*` namespace for all packages
3. **Document APIs:** Add README.md to each package
4. **Share types:** Use `packages/shared` for common types and constants
5. **Test thoroughly:** Write tests for all packages
6. **Version consistently:** Use semantic versioning across all packages
7. **Update dependencies:** Keep all packages up-to-date

## Troubleshooting

### Dependency Issues

If you encounter dependency issues, try:

```bash
# Clean install
rm -rf node_modules pnpm-lock.yaml
pnpm install

# Rebuild all packages
pnpm -r run build
```

### TypeScript Errors

If TypeScript errors occur:

```bash
# Type check all packages
pnpm -r run type-check

# Clear TypeScript cache
find . -name "dist" -type d -exec rm -rf {} +
```

### Module Resolution Issues

If imports fail:

1. Verify `tsconfig.json` paths are correct
2. Check `pnpm-workspace.yaml` includes the package
3. Ensure package is listed in `package.json` dependencies
4. Run `pnpm install` to update lock file

## Future Enhancements

- [ ] Add shared component library
- [ ] Add shared hooks library
- [ ] Add shared utilities library
- [ ] Add E2E testing package
- [ ] Add documentation site package
- [ ] Add design tokens package

---

**Last Updated:** April 8, 2026  
**Maintained by:** Development Team
