import { expect, it } from 'vitest';
import { redirectFor } from './guard';

const customer = { side: 'customer', signedIn: false, shopPhone: '', counterMode: false, operator: null } as const;
const shop = { ...customer, side: 'shop', shopPhone: '9' } as const;

it('keeps customers and shops on their own screens', () => {
  expect(redirectFor(customer, '/wallet/')).toBe('/');
  expect(redirectFor(customer, '/')).toBeNull();
  expect(redirectFor({ ...customer, signedIn: true }, '/counter/')).toBe('/wallet/');
  expect(redirectFor({ ...shop, shopPhone: '' }, '/counter/ledger/')).toBe('/counter/login/');
  expect(redirectFor(shop, '/wallet/')).toBe('/counter/');
  for (const path of ['/counter/ledger/', '/counter/lock/']) expect(redirectFor(shop, path)).toBeNull();
});

it('gives counter staff nothing but bills and discounts', () => {
  const locked = { ...shop, counterMode: true };
  const open = { ...locked, operator: {} };
  for (const path of ['/', '/counter/', '/counter/bill/', '/counter/more/']) expect(redirectFor(locked, path)).toBe('/counter/lock/');
  expect(redirectFor(locked, '/counter/lock/')).toBeNull();
  expect(redirectFor(open, '/counter/bill/')).toBeNull();
  for (const path of ['/counter/customers/', '/counter/ledger/', '/counter/staff/', '/counter/fix/', '/counter/lock/']) expect(redirectFor(open, path)).toBe('/counter/');
});
