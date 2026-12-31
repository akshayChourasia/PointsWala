import type { Metadata, Viewport } from 'next';
import { Home } from '@/site/Home';

export const metadata: Metadata = {
  title: 'PointsWala: earn points at the shops on your street',
  description: 'Say your phone number when you pay at a local shop, collect points there, and get money off a later bill. दुकानों पर पॉइंट कमाएँ और छूट पाएँ।',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#ffc933' };

export default function HomePage() {
  return <Home />;
}
