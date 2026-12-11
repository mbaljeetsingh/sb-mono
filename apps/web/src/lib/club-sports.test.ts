import { describe, expect, it } from 'vite-plus/test';
import { readClubSports, typeableSports } from './club-sports';

describe('readClubSports', () => {
  it("keeps known sports once, in setup's order", () => {
    expect(
      readClubSports(['pickleball', 'cricket', 'badminton', 'pickleball'])
    ).toEqual(['badminton', 'pickleball']);
  });

  it('falls back to badminton', () => {
    expect(readClubSports([])).toEqual(['badminton']);
    expect(readClubSports(null)).toEqual(['badminton']);
  });
});

describe('typeableSports', () => {
  it('leaves out the set-scored sports', () => {
    expect(
      typeableSports(['badminton', 'tennis', 'pickleball', 'padel'])
    ).toEqual(['badminton', 'pickleball']);
  });
});
