import { Link } from '@tanstack/react-router';
import { buttonVariants } from '@/components/ui/button';
import { SPORTS } from '@/lib/sports';
import type { CourtSearch } from './court-search';

// The gallery's scene picker. Plain links, so every scene has a URL a
// screenshot script or a screen agent can open directly.

type Option = { label: string; patch: Partial<CourtSearch>; isOn: boolean };

export function GalleryOptions({ search }: { search: CourtSearch }) {
  const groups: Option[][] = [
    SPORTS.map((s) => ({
      label: s.label,
      patch: { sport: s.id },
      isOn: search.sport === s.id,
    })),
    [
      { label: 'Singles', patch: { doubles: false }, isOn: !search.doubles },
      { label: 'Doubles', patch: { doubles: true }, isOn: search.doubles },
    ],
    [
      {
        label: 'Scoring',
        patch: { mode: 'scoring' },
        isOn: search.mode === 'scoring',
      },
      {
        label: 'Setup',
        patch: { mode: 'setup' },
        isOn: search.mode === 'setup',
      },
    ],
    [
      {
        label: 'In play',
        patch: { moment: 'play' },
        isOn: search.moment === 'play',
      },
      {
        label: 'Game point',
        patch: { moment: 'game-point' },
        isOn: search.moment === 'game-point',
      },
    ],
    [
      {
        label: 'Ends as started',
        patch: { swapped: false },
        isOn: !search.swapped,
      },
      { label: 'Ends changed', patch: { swapped: true }, isOn: search.swapped },
    ],
  ];
  return (
    <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Scene">
      {groups.map((group) => (
        <div key={group[0]!.label} className="flex flex-wrap gap-1">
          {group.map((option) => (
            <Link
              key={option.label}
              to="/dev/court"
              search={{ ...search, ...option.patch }}
              className={buttonVariants({
                variant: option.isOn ? 'default' : 'outline',
                size: 'sm',
              })}
            >
              {option.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
