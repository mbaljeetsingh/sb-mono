import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from '@/components/ui/toast';
import {
  type ClubLink,
  clubLinksQuery,
  joinClub,
  joinClubAsNew,
  setClubRole,
  type ClubRole,
  unlinkClubPlayer,
} from '@/data/club-members';
import { queryKeys } from '@/data/query-keys';
import { errorMessage } from '@/lib/errors';
import { useAuthStore } from '@/stores/auth';

export type ClubLinks = ReturnType<typeof useClubLinks>;

/** The club's names linked to accounts, and linking or unlinking one. */
export function useClubLinks(clubId: string) {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const queryClient = useQueryClient();
  const query = useQuery(clubLinksQuery(clubId, userId));
  const [isBusy, setBusy] = useState(false);
  const links = query.data ?? [];
  const byPlayer = new Map<string, ClubLink>(
    links.map((link) => [link.playerId, link])
  );

  const refresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: queryKeys.clubs.linksAll(clubId),
    });
    if (userId) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.clubs.memberships(userId),
      });
    }
  };

  /** Link the signed-in account to a name; true once it is. */
  const link = async (
    playerId: string,
    key: string | null,
    done: string
  ): Promise<boolean> => {
    setBusy(true);
    try {
      await joinClub(clubId, key, playerId);
      toast.success(done);
      return true;
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't link your name"));
      return false;
    } finally {
      await refresh();
      setBusy(false);
    }
  };

  /** Join with a new name: it goes on the club's list, linked. */
  const joinAsNew = async (
    name: string,
    key: string | null,
    done: string
  ): Promise<boolean> => {
    setBusy(true);
    try {
      await joinClubAsNew(clubId, key, name);
      toast.success(done);
      return true;
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't add your name"));
      return false;
    } finally {
      await Promise.all([
        refresh(),
        queryClient.invalidateQueries({
          queryKey: queryKeys.clubs.detail(clubId),
        }),
      ]);
      setBusy(false);
    }
  };

  /** The owner makes a linked player an admin, or a player again. */
  const setRole = async (playerId: string, role: ClubRole, done: string) => {
    setBusy(true);
    try {
      await setClubRole(clubId, playerId, role);
      toast.success(done);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't change the role"));
    } finally {
      await refresh();
      setBusy(false);
    }
  };

  const unlink = async (playerId: string, done: string) => {
    setBusy(true);
    try {
      await unlinkClubPlayer(clubId, playerId);
      toast.success(done);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't unlink the name"));
    } finally {
      await refresh();
      setBusy(false);
    }
  };

  return {
    userId,
    links,
    byPlayer,
    /** The name linked to the signed-in account, if any. */
    me: links.find((l) => l.isMe),
    isLoading: query.isPending,
    isBusy,
    link,
    joinAsNew,
    setRole,
    unlink,
  };
}
