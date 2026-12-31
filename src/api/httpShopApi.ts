import { ApiError, call } from './http';
import { checkOffline, savePins, type SavedPins } from './offlinePins';
import type { ShopApi, Staff } from './shopTypes';

const get = <T,>(path: string) => call<T>('shop', 'GET', `/shop${path}`);
const post = <T,>(path: string, body?: object) => call<T>('shop', 'POST', `/shop${path}`, body);
const part = encodeURIComponent;

/** The shopkeeper screens on real data. */
export const httpShopApi: ShopApi = {
  customers: () => get('/customers'),
  customerByPhone: (phone) => get(`/customers/by-phone/${part(phone)}`),
  entries: () => get('/entries'),
  issues: () => get('/issues'),
  staff: () => get('/staff'),
  addBill: ({ id, phone, bill, at, by }) => post('/bills', { id, phone, bill, at, by }),
  findCode: (code) => get(`/codes/${part(code)}`),
  approveCode: ({ id, bill, by }) => post(`/redemptions/${part(id)}/approve`, { bill, by }),
  correct: (input) => post('/corrections', input),
  replyToIssue: ({ id, text }) => post(`/issues/${part(id)}/reply`, { text }),
  checkPin: async (pin) => {
    try {
      return await post<Staff | null>('/counter/pin', { pin });
    } catch (e) {
      // Without signal, staff can still open the counter and add bills.
      const staff = e instanceof ApiError ? null : await checkOffline(pin);
      if (staff) return staff;
      throw e;
    }
  },
  lock: async () => {
    await post('/counter/lock');
    savePins(await get<SavedPins>('/counter/pins'));
  },
  leave: () => post('/counter/leave'),
  addStaff: (name) => post('/staff', { name }),
  newPin: (id) => post(`/staff/${part(id)}/pin`),
  removeStaff: (id) => call('shop', 'DELETE', `/shop/staff/${part(id)}`),
};
