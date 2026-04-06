import { useContext } from 'react';

/**
 * Validates that a context is available and provides helpful error messages
 * during development if the provider is missing.
 * 
 * @param context - The React context to validate
 * @param providerName - Human-readable name of the provider (e.g., "HelpProvider")
 * @returns The context value if available
 * @throws Error with helpful message if provider is missing
 */
export function useContextValidation<T>(
  context: React.Context<T | null> | React.Context<T | undefined>,
  providerName: string
): T {
  const value = useContext(context as React.Context<T | null>);

  if (!value) {
    const errorMessage = `${providerName} Error: useContext returned null or undefined.
    
This usually means the component using this context is not wrapped with ${providerName}.

To fix this:
1. Ensure ${providerName} wraps the component in the provider hierarchy
2. Check that the provider is initialized in main.tsx or App.tsx
3. Verify the provider is not conditionally rendered

Provider Hierarchy Example:
<${providerName}>
  <YourComponent />
</${providerName}>`;

    console.error(errorMessage);
    throw new Error(errorMessage);
  }

  return value;
}

/**
 * Safe version of useContextValidation that returns null instead of throwing
 * Useful for optional contexts or graceful degradation
 */
export function useSafeContextValidation<T>(
  context: React.Context<T | null> | React.Context<T | undefined>,
  providerName: string
): T | null {
  const value = useContext(context as React.Context<T | null>);

  if (!value) {
    if (process.env.NODE_ENV === 'development') {
      console.warn(`${providerName} is not available. This component may not function correctly.`);
    }
    return null;
  }

  return value;
}

/**
 * Checks if a context provider is available without throwing
 * Useful for conditional rendering based on provider availability
 */
export function useIsContextAvailable<T>(
  context: React.Context<T | null> | React.Context<T | undefined>
): boolean {
  const value = useContext(context as React.Context<T | null>);
  return value !== null && value !== undefined;
}
