import Link from "next/link";
import { AudioLines, BookOpenText, Library } from "lucide-react";
import type { ReactNode } from "react";

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-white/[0.06] bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link
            aria-label="VibeSync home"
            className="inline-flex items-center gap-2.5 font-semibold tracking-tight"
            href="/"
          >
            <span className="flex size-9 items-center justify-center rounded-xl border border-violet-200/15 bg-gradient-to-br from-violet-300/20 to-blue-400/10 text-violet-200">
              <AudioLines aria-hidden="true" className="size-[18px]" />
            </span>
            <span className="text-[15px]">Vibe<span className="text-violet-200">Sync</span></span>
          </Link>
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-1 sm:gap-2"
          >
            <Link
              className="rounded-full px-3 py-2 text-xs text-white/55 transition hover:bg-white/[0.05] hover:text-white sm:px-4 sm:text-sm"
              href="/#moods"
            >
              <span className="sm:hidden">Discover</span>
              <span className="hidden sm:inline">Discover</span>
            </Link>
            <Link
              aria-label="Your playlists"
              className="rounded-full px-3 py-2 text-white/55 transition hover:bg-white/[0.05] hover:text-white md:px-4 md:text-sm"
              href="/playlists"
            >
              <Library aria-hidden="true" className="size-4 md:mr-2 md:inline" />
              <span className="hidden md:inline">Your playlists</span>
            </Link>
            <Link
              aria-label="How it works"
              className="rounded-full px-3 py-2 text-white/55 transition hover:bg-white/[0.05] hover:text-white md:px-4 md:text-sm"
              href="/how-it-works"
            >
              <BookOpenText aria-hidden="true" className="size-4 md:mr-2 md:inline" />
              <span className="hidden md:inline">How it works</span>
            </Link>
          </nav>
          <Link
            className="hidden rounded-full border border-white/10 px-4 py-2 text-xs font-medium text-white/70 transition hover:border-violet-300/40 hover:text-white sm:inline-flex"
            href="/#mood-query"
          >
            Find your vibe
          </Link>
        </div>
      </header>
      {children}
      <footer className="border-t border-white/[0.06]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-7 text-xs text-white/35 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="font-medium tracking-wide text-white/55">VibeSync</span>
          <span>Your mood. Your music.</span>
        </div>
      </footer>
    </>
  );
}
