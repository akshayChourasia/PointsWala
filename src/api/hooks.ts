import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApp } from '@/store';
import { httpApi } from './httpApi';
import { LIVE } from './live';
import { mockApi } from './mock';
import type { Api } from './types';

const api: Api = LIVE ? httpApi : mockApi;

export const useShops = () => useQuery({ queryKey: ['shops'], queryFn: api.shops, staleTime: Infinity });
export const useWallets = () => useQuery({ queryKey: ['wallets'], queryFn: api.wallets });
export const useEntries = () => useQuery({ queryKey: ['entries'], queryFn: api.entries });
export const useIssues = () => useQuery({ queryKey: ['issues'], queryFn: api.issues });
/** The sign-in screen shows sample alerts too. Real ones need a sign-in. */
export const useAlerts = () => {
  const signedIn = useApp((s) => s.signedIn);
  return useQuery({ queryKey: ['alerts'], queryFn: api.alerts, enabled: signedIn || !LIVE });
};

export const useWaitingRedemption = () =>
  useQuery({
    queryKey: ['redemption', 'waiting'],
    queryFn: api.waitingRedemption,
    refetchInterval: (q) => (q.state.data ? 2000 : false),
  });

/** Checks every second while the code waits, so the screen changes as soon as the shop confirms. */
export const useRedemption = (id: string) =>
  useQuery({
    queryKey: ['redemption', id],
    queryFn: () => api.redemption(id),
    refetchInterval: (q) => (q.state.data?.status === 'waiting' ? 1000 : false),
  });

export function useAction<In, Out>(fn: (input: In) => Promise<Out>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => client.invalidateQueries() });
}

export const useCreateRedemption = () =>
  useAction((v: { shopId: string; points: number }) => api.createRedemption(v.shopId, v.points));
export const useCancelRedemption = () => useAction(api.cancelRedemption);
export const useSetName = () => useAction(api.setName);
export const useCreateIssue = () => useAction(api.createIssue);
export const useMarkAlertsRead = () => useAction<void, void>(api.markAlertsRead);
