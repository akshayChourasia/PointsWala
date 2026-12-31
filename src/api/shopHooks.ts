import { useQuery } from '@tanstack/react-query';
import { useAction } from './hooks';
import { shopMock } from './shopMock';
import type { ShopApi } from './shopTypes';

export const shopApi: ShopApi = shopMock;

export const useCustomers = () => useQuery({ queryKey: ['counter', 'customers'], queryFn: shopApi.customers });
export const useShopEntries = () => useQuery({ queryKey: ['counter', 'entries'], queryFn: shopApi.entries });
export const useShopIssues = () => useQuery({ queryKey: ['counter', 'issues'], queryFn: shopApi.issues });
export const useStaff = () => useQuery({ queryKey: ['counter', 'staff'], queryFn: shopApi.staff });

export const useFindCode = () => useAction(shopApi.findCode);
export const useApproveCode = () => useAction(shopApi.approveCode);
export const useCorrect = () => useAction(shopApi.correct);
export const useReplyToIssue = () => useAction(shopApi.replyToIssue);
export const useCheckPin = () => useAction(shopApi.checkPin);
export const useAddStaff = () => useAction(shopApi.addStaff);
export const useNewPin = () => useAction(shopApi.newPin);
export const useRemoveStaff = () => useAction(shopApi.removeStaff);
