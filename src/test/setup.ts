import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  try {
    localStorage.clear();
  } catch {
    // Some tests make storage throw on purpose.
  }
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
