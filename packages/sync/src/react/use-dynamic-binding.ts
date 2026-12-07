import type { DynamicBindingSnapshot } from '../dynamic-binding';
import { useSyncClient } from './provider';
import { useSharedStore } from './use-shared-store';

const IDLE: DynamicBindingSnapshot = { matchId: null, loaded: false };

/** Which match a dynamic overlay URL (/d/{id}) is bound to, live. */
export function useDynamicBinding(
  dynamicId: string | null | undefined
): DynamicBindingSnapshot {
  const { dynamicBindings } = useSyncClient();
  return useSharedStore(dynamicBindings, dynamicId, IDLE);
}
