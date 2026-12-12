import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import AppLayout from './components/AppLayout';

createInertiaApp({
    title: (title) => (title ? `${title} - Antabay` : 'Antabay'),
    resolve: (name) =>
        resolvePageComponent<any>(`./pages/${name}.tsx`, import.meta.glob('./pages/**/*.tsx')),
    setup({ el, App, props }) {
        createRoot(el).render(<App {...props} />);
    },
});

createInertiaApp({
  title: (title) => (title ? `${title} - Antabay` : 'Antabay'),
  resolve: async (name) => {
    const page: any = await resolvePageComponent(
      `./pages/${name}.tsx`,
      import.meta.glob('./pages/**/*.tsx'),
    );
    if (page.default.layout === undefined) {
      page.default.layout = (p: ReactNode) => <AppLayout>{p}</AppLayout>;
    }
    return page;
  },
  setup({ el, App, props }) {
    createRoot(el).render(<App {...props} />);
  },
});