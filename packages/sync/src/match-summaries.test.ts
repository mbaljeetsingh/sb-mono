import { type RacquetEvent, summarizeMatch } from '@sb/engine';
import type { Json } from '@sb/shared';
import { describe, expect, it } from 'vite-plus/test';
import { fetchMatchSummaries } from './match-summaries';
import type { SyncSupabaseClient } from './remote/client';
import { eventFromRow } from './remote/events';

type Row = {
  match_id: string;
  id: string;
  ts: string;
  type: string;
  payload: { [key: string]: Json };
};

/** Just enough of the events query, cutting every response at 1000 rows
 *  the way the API does. */
function fakeClient(rows: Row[]) {
  const calls: { ids: string[]; from: number }[] = [];
  const client = {
    from: () => {
      let ids: string[] = [];
      const query = {
        select: () => query,
        in: (_column: string, values: string[]) => {
          ids = values;
          return query;
        },
        order: () => query,
        range: async (from: number, to: number) => {
          calls.push({ ids, from });
          const data = rows
            .filter((row) => ids.includes(row.match_id))
            .sort((a, b) =>
              a.match_id === b.match_id
                ? a.id.localeCompare(b.id)
                : a.match_id.localeCompare(b.match_id)
            )
            .slice(from, Math.min(to + 1, from + 1000));
          return { data, error: null };
        },
      };
      return query;
    },
  };
  return { client: client as unknown as SyncSupabaseClient, calls };
}

const pad = (n: number) => String(n).padStart(6, '0');

/** A long badminton log: the start, then rallies shared out so the match
 *  is still going after them. */
function longMatch(matchId: string, rallies: number): Row[] {
  const rows: Row[] = [
    {
      match_id: matchId,
      id: `${matchId}-${pad(0)}`,
      ts: new Date(0).toISOString(),
      type: 'match.start',
      payload: { serverSide: 'A', serverCourt: 'right', isDoubles: false },
    },
  ];
  for (let i = 1; i <= rallies; i += 1) {
    rows.push({
      match_id: matchId,
      id: `${matchId}-${pad(i)}`,
      ts: new Date(i).toISOString(),
      type: i % 2 ? 'point' : 'point.undo',
      payload: i % 2 ? { side: 'A' } : {},
    });
  }
  return rows;
}

describe('fetchMatchSummaries', () => {
  it('reads every event of every match, past the API row limit', async () => {
    const matches = Array.from({ length: 25 }, (_, i) => ({
      id: `m${pad(i)}`,
      sport_preset: 'badminton-21',
      config: { gamesToWin: 2 },
      is_doubles: false,
    }));
    const rows = matches.flatMap((match) => longMatch(match.id, 120));
    const { client, calls } = fakeClient(rows);

    const summaries = await fetchMatchSummaries(client, matches);

    for (const match of matches) {
      const events = rows
        .filter((row) => row.match_id === match.id)
        .map((row) => eventFromRow(row) as RacquetEvent);
      expect(summaries.get(match.id)).toEqual(summarizeMatch(match, events));
    }
    // 25 matches in two requests of at most 20 ids; the first (20 x 121
    // rows) takes three pages.
    expect(calls.every((call) => call.ids.length <= 20)).toBe(true);
    expect(calls.filter((call) => call.ids.length === 20)).toHaveLength(3);
  });
});
