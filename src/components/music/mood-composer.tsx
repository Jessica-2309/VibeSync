"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { examplePrompts } from "@/constants/mood-prompts";

export function MoodComposer() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length >= 3) {
      router.push(`/recommendations?query=${encodeURIComponent(trimmed)}`);
    }
  }

  return (
    <div className="w-full max-w-3xl">
      <form
        className="mood-composer rounded-[1.65rem] border border-white/10 bg-[#15131d]/90 p-2 shadow-[0_30px_100px_-40px_rgba(135,78,255,.48)] backdrop-blur-xl sm:p-3"
        onSubmit={submit}
      >
        <label className="sr-only" htmlFor="mood-query">
          Describe the mood or moment you want music for
        </label>
        <textarea
          autoComplete="off"
          className="min-h-28 w-full resize-y bg-transparent px-4 py-4 text-left text-base leading-7 text-white outline-none placeholder:text-white/35 focus-visible:ring-0 sm:min-h-32 sm:px-5 sm:text-lg"
          id="mood-query"
          maxLength={1000}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="A quiet rainy evening after a long week..."
          value={query}
        />
        <div className="flex flex-col gap-3 border-t border-white/[0.07] px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex items-center gap-2 text-xs text-white/40">
            <Sparkles aria-hidden="true" className="size-4 text-violet-300" />
            A feeling, a place, a moment
          </div>
          <Button
            className="h-11 justify-center gap-2 rounded-xl bg-violet-300 px-5 text-sm font-semibold text-[#160d20] hover:bg-violet-200"
            disabled={query.trim().length < 3}
            type="submit"
          >
            Discover my vibe
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <span className="mr-1 text-xs text-white/35">Try</span>
        {examplePrompts.map((prompt) => (
          <button
            className="rounded-full border border-white/[0.09] bg-white/[0.035] px-3 py-1.5 text-xs text-white/65 transition hover:border-violet-300/40 hover:bg-violet-300/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
            key={prompt}
            onClick={() => setQuery(prompt)}
            type="button"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
