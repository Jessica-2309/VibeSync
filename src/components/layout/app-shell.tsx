import Link from "next/link";
import { AudioLines, CircleUserRound } from "lucide-react";
import type { ReactNode } from "react";

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-white/[0.06] bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
          <Link
            aria-label="VibeSync home"
            className="inline-flex items-center gap-2.5 font-semibold tracking-tight"
            href="/"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-violet-400/15 text-accent">
              <AudioLines aria-hidden="true" className="size-[18px]" />
            </span>
            VibeSync
          </Link>
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-8 sm:flex"
          >
            <a
              className="text-sm text-muted-foreground transition hover:text-foreground"
              href="#moods"
            >
              Discover
            </a>
            <a
              className="text-sm text-muted-foreground transition hover:text-foreground"
              href="#about"
            >
              About
            </a>
          </nav>
          <a
            aria-label="Sign in coming soon"
            className="inline-flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground transition hover:border-violet-400/50 hover:text-foreground"
            href="#about"
          >
            <CircleUserRound aria-hidden="true" className="size-[18px]" />
          </a>
        </div>
      </header>
      {children}
    </>
  );
}
