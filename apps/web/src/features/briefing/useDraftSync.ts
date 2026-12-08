import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { DRAFTS_KEY } from './draftQueries.ts';

export const DRAFT_CHANNEL = 'studio-cockpit.briefing-drafts';

export interface DraftMessage {
  draftId: string;
  revision: number;
}

export function useDraftSync(): (message: DraftMessage) => void {
  const queryClient = useQueryClient();
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') {
      return undefined;
    }
    const channel = new BroadcastChannel(DRAFT_CHANNEL);
    channelRef.current = channel;
    channel.onmessage = () => {
      void queryClient.invalidateQueries({ queryKey: DRAFTS_KEY });
    };
    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [queryClient]);

  return useCallback((message: DraftMessage) => {
    channelRef.current?.postMessage({ draftId: message.draftId, revision: message.revision });
  }, []);
}
