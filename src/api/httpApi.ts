import { call } from './http';
import type { Api } from './types';

const get = <T,>(path: string) => call<T>('customer', 'GET', path);
const post = <T,>(path: string, body?: object) => call<T>('customer', 'POST', path, body);

/** The customer screens on real data. */
export const httpApi: Api = {
  shops: () => call(null, 'GET', '/shops'),
  wallets: () => get('/wallets'),
  entries: () => get('/entries'),
  issues: () => get('/issues'),
  alerts: () => get('/alerts'),
  markAlertsRead: () => post('/alerts/read'),
  waitingRedemption: () => get('/redemptions/waiting'),
  redemption: (id) => get(`/redemptions/${encodeURIComponent(id)}`),
  createRedemption: (shopId, points) => post('/redemptions', { shopId, points }),
  cancelRedemption: (id) => post(`/redemptions/${encodeURIComponent(id)}/cancel`),
  createIssue: (input) => post('/issues', input),
  setName: (name) => call('customer', 'PATCH', '/me', { name }),
};
