import "@testing-library/jest-dom";
declare global {
  namespace jest {
    interface Matchers<R> {
      toBeInTheDocument(): R;
      toHaveTextContent(text: string | RegExp): R;
      toBeVisible(): R;
      toBeDisabled(): R;
      toBeEnabled(): R;
      toHaveClass(...classNames: string[]): R;
      toHaveAttribute(attr: string, value?: string): R;
      toHaveStyle(css: Record<string, any>): R;
      toContainElement(element: HTMLElement | null): R;
      toBeChecked(): R;
      toHaveValue(value: string | string[] | number | null): R;
      toBeEmpty(): R;
      toBeEmptyDOMElement(): R;
      toHaveFocus(): R;
    }
  }
}
export {};
