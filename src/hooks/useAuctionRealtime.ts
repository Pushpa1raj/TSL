'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  getSavedMuteState,
  playAuctionSound,
  saveMuteState,
  subscribeMuteState,
} from '@/lib/sound';
import type { AuctionSnapshot } from '@/types/auction';

export interface RealtimeNotice {
  id: string;
  tone: 'info' | 'outbid' | 'sold' | 'unsold' | 'completed';
  title: string;
  message: string;
}

export function useAuctionRealtime(
  initialSnapshot: AuctionSnapshot,
  myTeamId?: string | null
) {
  const [prevInitial, setPrevInitial] = useState(initialSnapshot);
  const [snapshot, setSnapshot] = useState<AuctionSnapshot>(initialSnapshot);
  if (prevInitial !== initialSnapshot) {
    setPrevInitial(initialSnapshot);
    setSnapshot(initialSnapshot);
  }

  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'reconnecting' | 'offline'>(
    initialSnapshot.configured ? 'connected' : 'offline'
  );
  const [notice, setNotice] = useState<RealtimeNotice | null>(null);

  const muted = useSyncExternalStore(
    subscribeMuteState,
    getSavedMuteState,
    () => false
  );

  const prevStateRef = useRef(initialSnapshot.auctionState);
  const mutedRef = useRef(muted);
  const myTeamIdRef = useRef(myTeamId);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    prevStateRef.current = snapshot.auctionState;
  }, [snapshot.auctionState]);

  useEffect(() => {
    myTeamIdRef.current = myTeamId;
  }, [myTeamId]);

  const handleToggleMute = useCallback((next: boolean) => {
    saveMuteState(next);
  }, []);

  const applySnapshot = useCallback((next: AuctionSnapshot) => {
    const prev = prevStateRef.current;
    const curr = next.auctionState;

    if (curr && prev && curr.version !== prev.version) {
      const teamName = (id: string | null) =>
        next.teams.find((t) => t.id === id)?.name ?? 'A team';
      const playerName = (id: string | null) =>
        next.players.find((p) => p.id === id)?.name ?? 'Player';

      if (curr.status === 'sold' && prev.status !== 'sold') {
        playAuctionSound('sold', mutedRef.current);
        setNotice({
          id: `sold-${curr.version}`,
          tone: 'sold',
          title: 'SOLD!',
          message: `${playerName(curr.current_player_id)} sold to ${teamName(curr.highest_bid_team_id)}`,
        });
      } else if (curr.status === 'unsold' && prev.status !== 'unsold') {
        playAuctionSound('unsold', mutedRef.current);
        setNotice({
          id: `unsold-${curr.version}`,
          tone: 'unsold',
          title: 'UNSOLD',
          message: `${playerName(curr.current_player_id)} went unsold.`,
        });
      } else if (curr.status === 'completed' && prev.status !== 'completed') {
        playAuctionSound('completed', mutedRef.current);
        setNotice({
          id: `completed-${curr.version}`,
          tone: 'completed',
          title: 'Auction Complete',
          message: 'TSL Season 3 auction has been finalized.',
        });
      } else if (
        curr.current_highest_bid > prev.current_highest_bid &&
        curr.highest_bid_team_id
      ) {
        const wasLeading =
          Boolean(myTeamIdRef.current) &&
          prev.highest_bid_team_id === myTeamIdRef.current &&
          curr.highest_bid_team_id !== myTeamIdRef.current;

        if (wasLeading) {
          playAuctionSound('outbid', mutedRef.current);
          setNotice({
            id: `outbid-${curr.version}`,
            tone: 'outbid',
            title: 'You Were Outbid!',
            message: `${teamName(curr.highest_bid_team_id)} took the lead.`,
          });
        } else {
          playAuctionSound('bid', mutedRef.current);
        }
      }
    }

    prevStateRef.current = curr;
    setSnapshot(next);
  }, []);

  const refreshSnapshot = useCallback(async () => {
    try {
      const res = await fetch('/api/auction/snapshot', { cache: 'no-store' });
      if (!res.ok) return;
      const fresh = (await res.json()) as AuctionSnapshot;
      applySnapshot(fresh);
    } catch {
      // Network error will be retried on reconnect
    }
  }, [applySnapshot]);

  useEffect(() => {
    if (!initialSnapshot.configured) return;
    const supabase = createClient();
    if (!supabase) return;

    let refetchTimer: ReturnType<typeof setTimeout> | null = null;
    let hasConnectedOnce = false;
    const scheduleRefetch = () => {
      if (refetchTimer) clearTimeout(refetchTimer);
      refetchTimer = setTimeout(() => {
        refreshSnapshot();
      }, 60);
    };

    const channel = supabase
      .channel('tsl-season-3-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'auction_state' },
        scheduleRefetch
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'teams' },
        scheduleRefetch
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'players' },
        scheduleRefetch
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'bids' },
        scheduleRefetch
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'purchases' },
        scheduleRefetch
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'auction_events' },
        scheduleRefetch
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'auction_config' },
        scheduleRefetch
      )
      .subscribe((status: string) => {
        if (status === 'SUBSCRIBED') {
          setConnectionStatus('connected');
          if (hasConnectedOnce) {
            // Re-fetch authoritative state after a reconnect
            refreshSnapshot();
          } else {
            hasConnectedOnce = true;
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionStatus('reconnecting');
        } else if (status === 'CLOSED') {
          setConnectionStatus('offline');
        }
      });

    const onOnline = () => {
      setConnectionStatus('reconnecting');
      refreshSnapshot();
    };
    const onOffline = () => setConnectionStatus('offline');
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshSnapshot();
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      if (refetchTimer) clearTimeout(refetchTimer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
      supabase.removeChannel(channel);
    };
  }, [initialSnapshot.configured, refreshSnapshot]);

  return {
    snapshot,
    connectionStatus,
    muted,
    onToggleMute: handleToggleMute,
    notice,
    clearNotice: () => setNotice(null),
    refreshSnapshot,
  };
}
