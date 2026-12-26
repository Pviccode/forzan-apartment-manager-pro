// Runs before every test file (see the `test` block in vite.config.js)
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Unmount whatever a test rendered, so tests never affect each other
afterEach(() => {
  cleanup();
});
