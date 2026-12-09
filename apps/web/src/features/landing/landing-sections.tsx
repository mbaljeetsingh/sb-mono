import { StartScoring } from './landing-parts';

const STEPS = [
  {
    title: 'Add the players',
    body: 'Pick the sport and the format: singles or doubles, one game or best of five.',
  },
  {
    title: 'Tap each rally',
    body: 'The court shows who serves and from which side, and calls game and match point. Undo is one tap.',
  },
  {
    title: 'Share the watch link',
    body: "Send it to the players' families, put it on the venue TV, or hand scoring to another phone with a QR code.",
  },
];

/** Setup to first serve, in the order it happens. */
export function StepsSection() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8 lg:py-28">
      <h2 className="max-w-[14ch] text-4xl leading-none font-extrabold tracking-tighter sm:text-6xl">
        Ready before the first serve
      </h2>
      <ol className="mt-14 grid border-t-2 border-[#10142a] md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="border-[#10142a] pt-7 not-first:mt-7 not-first:border-t-2 md:pr-8 md:not-first:mt-0 md:not-first:border-t-0 md:not-first:border-l-2 md:not-first:pl-8"
          >
            <span className="text-6xl leading-none font-extrabold tracking-tighter text-[#1e5c47]">
              {index + 1}
            </span>
            <h3 className="mt-4 text-2xl font-bold tracking-tight">
              {step.title}
            </h3>
            <p className="mt-2 max-w-[34ch] text-[17px] leading-relaxed text-[#5b6078]">
              {step.body}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The OBS overlay, shown where it ends up: over the stream. */
export function StreamSection() {
  return (
    <section className="bg-[#1e5c47] text-[#f6f3ec]">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:py-28">
        <div>
          <h2 className="text-4xl leading-none font-extrabold tracking-tighter sm:text-6xl">
            On your stream in one paste
          </h2>
          <p className="mt-5 max-w-[36ch] text-lg leading-relaxed text-[#cfe2d9]">
            Copy the overlay link into OBS or Streamlabs as a browser source.
            It's transparent and updates the moment the scorer taps.
          </p>
          <ul className="mt-6 list-disc space-y-2 pl-5 text-[#cfe2d9]">
            <li>Several overlay designs to choose from</li>
            <li>One link that follows each new match on a court</li>
            <li>Scoring carries on when the venue wifi drops</li>
          </ul>
        </div>
        <figure className="relative aspect-video overflow-hidden rounded-xl bg-[linear-gradient(170deg,#2c7a5d,#17463a_70%)] shadow-[0_30px_60px_rgba(4,25,18,0.5)]">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_18%,rgba(255,255,255,0.5)_18%_18.4%)]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-[8%] top-1/2 border-t-[3px] border-dashed border-white/70"
          />
          <img
            src="/landing/overlay.png"
            alt="The score overlay in the corner of a stream: Priya Nair 9, Lin Wei 8"
            width={1280}
            height={720}
            className="absolute inset-0 size-full"
          />
          <figcaption className="absolute top-3 left-3.5 rounded-md bg-black/35 px-2 py-1 text-xs text-[#e6efe9]">
            Browser source, 1280×720
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

const SPORTS = [
  { name: 'Badminton', rules: 'BWF rally scoring' },
  { name: 'Table tennis', rules: 'ITTF, with the doubles order' },
  { name: 'Pickleball', rules: 'USA Pickleball side-out' },
  { name: 'Tennis', rules: 'ITF games, sets and tiebreaks' },
  { name: 'Padel', rules: 'FIP, golden or star point' },
  { name: 'Squash', rules: 'PAR to 11' },
];

/** Each sport with the rulebook it follows. */
export function SportsSection() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8 lg:py-28">
      <h2 className="text-4xl leading-none font-extrabold tracking-tighter sm:text-5xl">
        The real rules, for each sport
      </h2>
      <ul className="mt-11 grid border-t-2 border-[#10142a] sm:grid-cols-2 lg:grid-cols-3">
        {SPORTS.map((sport) => (
          <li
            key={sport.name}
            className="flex items-baseline justify-between gap-4 border-b border-[#d6d3c8] py-5 pr-6"
          >
            <span className="text-2xl font-bold tracking-tight">
              {sport.name}
            </span>
            <span className="text-right text-sm text-[#5b6078]">
              {sport.rules}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The closing pitch and the footer links. */
export function FreeSection() {
  return (
    <footer className="bg-[#121833] text-[#f6f3ec]">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-10">
          <div>
            <h2 className="max-w-[16ch] text-4xl leading-none font-extrabold tracking-tighter sm:text-5xl">
              Free, and open source
            </h2>
            <p className="mt-4 max-w-[44ch] text-[17px] leading-relaxed text-[#c9cbe0]">
              Score without an account. Sign in when you want your matches kept
              across devices. The code is public under AGPL-3.0.
            </p>
          </div>
          <StartScoring />
        </div>
        <nav className="mt-14 flex flex-wrap gap-6 border-t border-[#2a3157] pt-8 text-sm text-[#9ea2c2]">
          <a
            href="https://github.com/mbaljeetsingh/sb-mono"
            className="hover:text-[#f6f3ec]"
          >
            GitHub
          </a>
          <a href="/privacy" className="hover:text-[#f6f3ec]">
            Privacy
          </a>
          <a href="/terms" className="hover:text-[#f6f3ec]">
            Terms
          </a>
        </nav>
      </div>
    </footer>
  );
}
