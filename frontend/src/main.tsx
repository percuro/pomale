import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { router } from './app/router';
import { queryClient } from './app/query-client';
import { browserLocale, storedLocale } from './i18n/core';
import { I18nProvider } from './i18n/I18nProvider';
import { startAppearance } from './lib/appearance';
import { followTouch } from './lib/touch';
import './index.css';

startAppearance();
followTouch();

// The shortcuts at the icon are part of the manifest, and that has one language (vite.config.ts)
if ((storedLocale() ?? browserLocale()) === 'de') document.querySelector('link[rel="manifest"]')?.setAttribute('href', '/manifest.de.webmanifest');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
