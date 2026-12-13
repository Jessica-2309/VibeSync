import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  AudioLines,
  BrainCircuit,
  Database,
  ListMusic,
  Search,
  Sparkles,
} from "lucide-react";

const stages = [
  {
    number: "01",
    title: "Natural-language input",
    subtitle: "You describe a moment",
    text: "A mood can be an emotion, an activity, a setting, or a mix of all three. Start with your own words.",
    detail: "Example: “A peaceful rainy evening after a long week.”",
    icon: AudioLines,
    tone: "violet",
  },
  {
    number: "02",
    title: "Mood interpretation",
    subtitle: "Words become a profile",
    text: "A deterministic local interpreter extracts mood, energy, valence, atmosphere, and listening context. It never picks songs.",
    detail: "Mood descriptions stay on your machine and are validated before search.",
    icon: BrainCircuit,
    tone: "blue",
  },
  {
    number: "03",
    title: "Embedding generation",
    subtitle: "Meaning gets a vector",
    text: "The query is represented using the same embedding model used to represent tracks, keeping both sides in a shared vector space.",
    detail: "Transformers.js runs all-MiniLM-L6-v2 locally with mean pooling and normalization.",
    icon: Sparkles,
    tone: "pink",
  },
  {
    number: "04",
    title: "pgvector retrieval",
    subtitle: "Search the real catalog",
    text: "PostgreSQL and pgvector find nearby track vectors with cosine distance. Only records in the catalog can be recommended.",
    detail: "No generated song names. No arbitrary chatbot picks.",
    icon: Database,
    tone: "cyan",
  },
  {
    number: "05",
    title: "Ranking engine",
    subtitle: "Relevance, with context",
    text: "Retrieved candidates are scored against available mood, energy, valence, genre, and context metadata. Missing measurements are not invented or penalized.",
    detail: "Weights are configurable; score evidence is visible in each explanation.",
    icon: Search,
    tone: "violet",
  },
  {
    number: "06",
    title: "Playlist generation",
    subtitle: "A mix shaped for the moment",
    text: "The most relevant tracks are assembled with duplicate prevention, soft artist and genre diversity, and gentle energy transitions.",
    detail: "A preview appears only when a valid source preview URL exists.",
    icon: ListMusic,
    tone: "blue",
  },
];

export default function HowItWorksPage() {
  return (
    <main className="relative overflow-hidden">
      <div aria-hidden="true" className="ambient-orb ambient-orb-one pointer-events-none" />
      <section className="mx-auto max-w-6xl px-5 pb-14 pt-16 sm:px-8 sm:pb-20 sm:pt-24">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Behind the soundtrack</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight tracking-[-0.055em] sm:text-6xl">
          From a feeling
          <span className="hero-gradient-text"> to a real playlist.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-white/50">
          VibeSync translates the moment you describe into a search across its music catalog, then ranks real tracks using available metadata.
        </p>

        <div className="mt-12 flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 sm:gap-3 sm:p-5">
          {stages.map(({ title, icon: Icon }, index) => (
            <div className="contents" key={title}>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#111018] px-3 py-2 text-xs text-white/70 sm:px-4 sm:text-sm">
                <Icon aria-hidden="true" className="size-3.5 text-violet-200 sm:size-4" />
                <span className="hidden sm:inline">{title}</span>
                <span className="sm:hidden">{String(index + 1).padStart(2, "0")}</span>
              </span>
              {index < stages.length - 1 && <ArrowRight aria-hidden="true" className="hidden size-4 text-white/20 xl:block" />}
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8 sm:pb-28">
        <div className="relative">
          <div aria-hidden="true" className="absolute bottom-10 left-[21px] top-8 hidden w-px bg-gradient-to-b from-violet-300/50 via-blue-300/25 to-transparent sm:block" />
          <div className="space-y-4 sm:space-y-6">
            {stages.map(({ number, title, subtitle, text, detail, icon: Icon }) => (
              <article className="relative grid gap-5 rounded-2xl border border-white/[0.07] bg-[#111018]/90 p-5 sm:grid-cols-[44px_1fr] sm:gap-7 sm:p-7" key={number}>
                <span className="relative z-10 flex size-11 items-center justify-center rounded-2xl border border-violet-200/15 bg-[#1a1525] text-violet-200">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-xs text-violet-300">{number}</span>
                    <span className="text-xs text-white/35">{subtitle}</span>
                  </div>
                  <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
                  <p className="mt-3 max-w-3xl text-sm leading-6 text-white/55">{text}</p>
                  <p className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/[0.035] px-3 py-2 text-xs leading-5 text-white/45">
                    <ArrowDown aria-hidden="true" className="size-3.5 shrink-0 text-violet-200/70" />
                    {detail}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
        <div className="mt-10 rounded-2xl border border-violet-200/10 bg-gradient-to-r from-violet-500/[0.09] to-blue-500/[0.06] p-6 sm:flex sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-200">Ready when you are</p>
            <h2 className="mt-2 text-xl font-semibold">The best place to start is how you feel.</h2>
          </div>
          <Link className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-violet-300 px-3 text-sm font-medium text-[#180f22] transition hover:bg-violet-200 sm:mt-0" href="/">Describe your moment <ArrowRight className="size-4" /></Link>
        </div>
      </section>
    </main>
  );
}
