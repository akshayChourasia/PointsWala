import { createElement, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import '@/app/globals.css';
import { Shell } from '@/ui/Shell';
import { usePathname } from './navigation';

const files = import.meta.glob<ComponentType>('../src/app/**/page.tsx', { eager: true, import: 'default' });
const pages = new Map(Object.entries(files).map(([file, page]) => [file.slice('../src/app'.length, -'page.tsx'.length), page]));

function Current() {
  const page = pages.get(usePathname());
  return page ? createElement(page) : null;
}

createRoot(document.getElementById('root')!).render(<Shell><Current /></Shell>);
