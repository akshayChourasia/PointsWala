import { useQuery } from '@tanstack/react-query';
import { useAction } from './hooks';
import { httpShopApi } from './httpShopApi';
import { LIVE } from './live';
import { shopMock } from './shopMock';
import type { ShopApi } from './shopTypes';

export const shopApi: ShopApi = LIVE ? httpShopApi : shopMock;

export const useCustomers = () => useQuery({ queryKey: ['counter', 'customers'], queryFn: shopApi.customers });
/** Looks a full number up. Staff are sent only the latest customers, so the list may not have it. */
export const useCustomerByPhone = (phone: string) =>
  useQuery({ queryKey: ['counter', 'customer', phone], queryFn: () => shopApi.customerByPhone(phone), enabled: /^[6-9]\d{9}$/.test(phone) });
export const useShopEntries = () => useQuery({ queryKey: ['counter', 'entries'], queryFn: shopApi.entries });
export const useShopIssues = () => useQuery({ queryKey: ['counter', 'issues'], queryFn: shopApi.issues });
export const useStaff = () => useQuery({ queryKey: ['counter', 'staff'], queryFn: shopApi.staff });

export const useFindCode = () => useAction(shopApi.findCode);
export const useApproveCode = () => useAction(shopApi.approveCode);
export const useCorrect = () => useAction(shopApi.correct);
export const useReplyToIssue = () => useAction(shopApi.replyToIssue);
export const useLock = () => useAction<void, void>(shopApi.lock);
export const useLeave = () => useAction<void, void>(shopApi.leave);
export const useCheckPin = () => useAction(shopApi.checkPin);
export const useAddStaff = () => useAction(shopApi.addStaff);
export const useNewPin = () => useAction(shopApi.newPin);
export const useRemoveStaff = () => useAction(shopApi.removeStaff);
