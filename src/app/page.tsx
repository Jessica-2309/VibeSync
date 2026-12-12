import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  AudioLines,
  Compass,
  Headphones,
  MoonStar,
  Sparkles,
  SunMedium,
  Zap,
} from "lucide-react";
import { MoodComposer } from "@/components/music/mood-composer";
import type { CSSProperties } from "react";
import { examplePrompts } from "@/constants/mood-prompts";

const moods = [
  { label: "Rainy evening", detail: "Soft edges and slower rhythms", icon: MoonStar, prompt: examplePrompts[0] },
  { label: "Deep focus", detail: "Settle in and find your flow", icon: Sparkles, prompt: examplePrompts[2] },
  { label: "Weekend energy", detail: "A little more lift, a little more life", icon: SunMedium, prompt: examplePrompts[3] },
  { label: "Move with it", detail: "Soundtrack your next session", icon: Zap, prompt: examplePrompts[4] },
];

export default function HomePage() {
  return (
    <main>
      <section className="hero-section relative isolate overflow-hidden">
        <div aria-hidden="true" className="hero-grid absolute inset-0 -z-20" />
        <div aria-hidden="true" className="ambient-orb ambient-orb-one" />
        <div aria-hidden="true" className="ambient-orb ambient-orb-two" />
        <div className="mx-auto flex min-h-[740px] max-w-7xl flex-col items-center px-5 pb-20 pt-24 text-center sm:min-h-[820px] sm:px-8 sm:pt-28">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-violet-200/15 bg-violet-200/[0.06] px-4 py-2 text-xs font-medium tracking-wide text-violet-100/80">
            <AudioLines aria-hidden="true" className="size-4 text-violet-300" />
            A soundtrack, tuned to you
          </div>
          <h1 className="max-w-5xl text-balance text-5xl font-semibold leading-[1.04] tracking-[-0.065em] sm:text-7xl lg:text-[88px]">
            Your mood.
            <br />
            <span className="hero-gradient-text">Your music.</span>
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-base leading-7 text-white/55 sm:text-lg">
            Describe the moment. Discover the soundtrack.
          </p>
          <div className="mt-10 w-full sm:mt-12">
            <MoodComposer />
          </div>
          <div aria-hidden="true" className="hero-wave mt-16 flex h-12 items-center gap-1.5 opacity-75">
            {[16, 24, 35, 18, 30, 43, 26, 50, 32, 18, 40, 26, 48, 20, 34, 17, 43, 26].map((height, index) => (
              <span className="waveform-bar" key={index} style={{ "--bar-height": `${height}px`, animationDelay: `${index * -90}ms` } as CSSProperties} />
            ))}
          </div>
          <a
            aria-label="Scroll to featured moods"
            className="mt-9 rounded-full border border-white/10 p-2.5 text-white/45 transition hover:border-violet-300/30 hover:text-white"
            href="#moods"
          >
            <ArrowDown aria-hidden="true" className="size-4" />
          </a>
        </div>
      </section>

      <section
        className="mx-auto max-w-7xl scroll-mt-24 px-5 pb-24 sm:px-8 sm:pb-32"
        id="moods"
      >
        <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Find your frequency</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
              Start with a feeling
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-white/45">
            Choose a mood as a starting point, then let the music take shape around it.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {moods.map(({ label, detail, icon: Icon, prompt }, index) => (
            <a
              className="mood-card group relative min-h-52 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121119] p-6 transition duration-300 hover:-translate-y-1 hover:border-violet-300/30 hover:bg-[#171420] focus-visible:outline-2 focus-visible:outline-violet-300"
              href={`/recommendations?query=${encodeURIComponent(prompt)}`}
              key={label}
            >
              <div className="mb-9 flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-xl border border-violet-300/10 bg-violet-300/[0.08] text-violet-200">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="font-mono text-xs text-white/25">0{index + 1}</span>
              </div>
              <h3 className="text-lg font-medium text-white">{label}</h3>
              <p className="mt-2 text-sm leading-6 text-white/45">{detail}</p>
              <ArrowRight aria-hidden="true" className="absolute bottom-6 right-6 size-4 text-violet-200/0 transition group-hover:text-violet-200" />
            </a>
          ))}
        </div>
      </section>

      <section className="border-y border-white/[0.06] bg-[#0d0c12]" id="about">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">A little more in tune</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">Your moment, translated into music.</h2>
            <p className="mt-4 text-sm leading-7 text-white/45 sm:text-base">
              From a feeling to a thoughtfully ordered playlist, VibeSync connects your words to real tracks in its music catalog.
            </p>
          </div>
          <div className="mt-12 grid gap-8 sm:grid-cols-3 sm:gap-6">
            {[
              { step: "01", title: "Describe the moment", text: "Tell us what you feel, where you are, or what you’re doing.", icon: Compass },
              { step: "02", title: "We read the mood", text: "Your words become a mood profile and a musical search.", icon: Sparkles },
              { step: "03", title: "Find your soundtrack", text: "Real catalog tracks are retrieved, ranked, and shaped into a mix.", icon: Headphones },
            ].map(({ step, title, text, icon: Icon }) => (
              <article className="border-t border-white/10 pt-5" key={step}>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-violet-300">{step}</span>
                  <Icon aria-hidden="true" className="size-4 text-white/35" />
                </div>
                <h3 className="mt-6 text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-white/45">{text}</p>
              </article>
            ))}
          </div>
          <div className="mt-12 text-center">
            <Link className="inline-flex items-center gap-2 text-sm text-violet-200 transition hover:text-white" href="/how-it-works">
              Explore how it works <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
