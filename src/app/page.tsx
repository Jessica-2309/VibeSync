import {
  ArrowDown,
  ArrowRight,
  AudioLines,
  Headphones,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";

const moods = [
  { label: "In the zone", detail: "Deep focus, no distractions", icon: Sparkles },
  { label: "Slow morning", detail: "A softer start to the day", icon: Sun },
  { label: "After hours", detail: "Let the day drift away", icon: Moon },
];

export default function HomePage() {
  return (
    <main>
      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[680px] bg-[radial-gradient(ellipse_at_50%_0%,rgba(107,62,185,0.2),transparent_65%)]"
        />
        <div className="mx-auto flex min-h-[620px] max-w-6xl flex-col items-center justify-center px-6 pb-24 pt-20 text-center sm:min-h-[700px] sm:px-10">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-violet-100/80">
            <AudioLines aria-hidden="true" className="size-4 text-accent" />
            A little more in tune with you
          </div>
          <h1 className="max-w-4xl text-balance text-5xl font-semibold tracking-[-0.055em] sm:text-7xl lg:text-8xl">
            Find your mood.
            <br />
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-violet-400 bg-clip-text text-transparent">
              Feel your music.
            </span>
          </h1>
          <p className="mt-7 max-w-xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Every moment has a sound. VibeSync helps you find the music that
            feels like right now.
          </p>
          <a
            className="mt-10 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-[#160e22] transition hover:bg-violet-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            href="#moods"
          >
            Explore the vibe
            <ArrowRight aria-hidden="true" className="size-4" />
          </a>

          <div
            aria-hidden="true"
            className="mt-20 flex h-16 items-center gap-2.5 opacity-70"
          >
            {[22, 38, 28, 54, 36, 64, 42, 26, 50, 34, 60, 30, 46, 22, 38].map(
              (height, index) => (
                <span
                  className="w-1.5 rounded-full bg-gradient-to-t from-violet-700 to-fuchsia-300"
                  key={index}
                  style={{ height }}
                />
              ),
            )}
          </div>
          <a
            aria-label="Scroll to explore moods"
            className="mt-8 rounded-full p-2 text-muted-foreground transition hover:text-foreground"
            href="#moods"
          >
            <ArrowDown aria-hidden="true" className="size-5" />
          </a>
        </div>
      </section>

      <section
        className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-28 sm:px-10"
        id="moods"
      >
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-accent">A place to begin</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              What feels like you?
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted-foreground">
            Pick a starting point. Your soundtrack is still yours to discover.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {moods.map(({ label, detail, icon: Icon }, index) => (
            <article
              className="group rounded-2xl border border-border bg-card p-6 transition hover:-translate-y-1 hover:border-violet-400/40"
              key={label}
            >
              <div className="mb-10 flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-xl bg-violet-400/10 text-accent">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="text-xs text-muted-foreground">0{index + 1}</span>
              </div>
              <h3 className="text-lg font-medium">{label}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
            </article>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Mood discovery is coming soon.
        </p>
      </section>

      <section className="border-t border-border" id="about">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-violet-400/10 text-accent">
              <Headphones aria-hidden="true" className="size-5" />
            </span>
            <p className="text-sm text-muted-foreground">
              A soundtrack for wherever you are.
            </p>
          </div>
          <span className="text-xs text-muted-foreground">VibeSync</span>
        </div>
      </section>
    </main>
  );
}
