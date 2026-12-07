import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initAnalytics } from '@/lib/analytics';
import { initNativeShell } from '@/lib/native-shell';
import { router } from './router';
import './index.css';

// Before the first render, so a cold-start deep link isn't missed.
initNativeShell(router);
void initAnalytics(router).catch((error: unknown) =>
  console.warn('analytics:', error)
);

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing from index.html');

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
