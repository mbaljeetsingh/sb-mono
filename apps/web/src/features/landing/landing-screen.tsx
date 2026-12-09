import { LandingHero } from './landing-hero';
import {
  FreeSection,
  SportsSection,
  StepsSection,
  StreamSection,
} from './landing-sections';

/** `/` for a first visit: what Scoreboard does, and a way in. */
export function LandingScreen() {
  return (
    <div className="min-h-dvh bg-[#f6f3ec] font-sans text-[#10142a]">
      <LandingHero />
      <main>
        <StepsSection />
        <StreamSection />
        <SportsSection />
      </main>
      <FreeSection />
    </div>
  );
}
