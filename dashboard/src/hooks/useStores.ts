import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchStores,
  createStore,
  deleteStore,
  retryStore,
  fetchAuditLog,
  type Store,
} from '../api/stores';

export function useStores() {
  return useQuery<Store[]>({
    queryKey: ['stores'],
    queryFn: fetchStores,
    refetchInterval: 5000, // Poll every 5 seconds
  });
}

export function useCreateStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, engine }: { name: string; engine: string }) =>
      createStore(name, engine),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stores'] });
    },
  });
}

export function useDeleteStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteStore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stores'] });
    },
  });
}

export function useRetryStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => retryStore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stores'] });
    },
  });
}

export function useAuditLog() {
  return useQuery({
    queryKey: ['audit-log'],
    queryFn: fetchAuditLog,
    refetchInterval: 10000,
  });
}
