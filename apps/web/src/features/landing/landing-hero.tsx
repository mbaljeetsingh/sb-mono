import { GetTheApp } from '@/components/get-the-app';
import { LandingNav, StartScoring } from './landing-parts';

/** The court on the scorer's phone in front of the board it drives. */
export function LandingHero() {
  return (
    <header className="overflow-hidden bg-[radial-gradient(1200px_600px_at_75%_30%,#1b2347,#121833)] text-[#f6f3ec]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <LandingNav />
        <div className="grid items-center gap-12 pt-10 pb-20 lg:grid-cols-[1fr_1.15fr] lg:pt-14 lg:pb-24">
          <div>
            <h1 className="text-5xl leading-[0.95] font-extrabold tracking-tighter text-balance sm:text-6xl lg:text-7xl">
              Score from the court. Everyone watches live.
            </h1>
            <p className="mt-6 max-w-[32ch] text-lg leading-relaxed text-[#c9cbe0] sm:text-xl">
              Tap each rally on your phone. The score follows the rules for you
              and shows up on every phone, TV and stream following the match.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <StartScoring />
              <span className="text-[15px] text-[#9ea2c2]">
                Free, no sign-up
              </span>
            </div>
            <GetTheApp className="mt-7" />
          </div>
          <HeroDevices />
        </div>
      </div>
    </header>
  );
}

function HeroDevices() {
  return (
    <div className="relative mx-auto w-full max-w-xl pb-16 lg:pb-0">
      <figure className="rounded-2xl border-[10px] border-[#070a17] shadow-[0_40px_80px_rgba(3,6,20,0.6)]">
        <img
          src="/landing/tv-board.png"
          alt="The live score on a TV: Priya Nair 9, Lin Wei 8, with the court and the run of play"
          width={1280}
          height={720}
          className="block w-full rounded"
        />
      </figure>
      <figure className="absolute -bottom-2 -left-2 w-[34%] rounded-[1.75rem] border-[7px] border-[#070a17] bg-[#070a17] shadow-[0_30px_60px_rgba(3,6,20,0.7)] sm:-left-10 lg:-bottom-24">
        <img
          src="/landing/scorer-court.png"
          alt="The scorer's phone: the court, who serves and who receives"
          width={390}
          height={844}
          className="block w-full rounded-[1.25rem]"
        />
      </figure>
    </div>
  );
}
