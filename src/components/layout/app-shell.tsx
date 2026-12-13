import Link from "next/link";
import { AudioLines, BookOpenText, Library } from "lucide-react";
import type { ReactNode } from "react";
import {
  auth,
  authConfigurationReady,
  isLocalDevelopmentAuthEnabled,
  signIn,
  signOut,
} from "@/lib/auth";

type AppShellProps = {
  children: ReactNode;
};

export async function AppShell({ children }: AppShellProps) {
  const localDevelopment = isLocalDevelopmentAuthEnabled();
  const session =
    !localDevelopment && authConfigurationReady ? await auth() : null;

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
          <div className="flex items-center gap-2">
            {localDevelopment ? (
              <span className="text-[11px] text-violet-100/60 sm:text-xs">
                Local development
              </span>
            ) : session ? (
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/" });
                }}
              >
                <button
                  className="rounded-full border border-white/10 px-3 py-2 text-xs font-medium text-white/70 transition hover:border-violet-300/40 hover:text-white sm:px-4"
                  type="submit"
                >
                  Sign out
                </button>
              </form>
            ) : authConfigurationReady ? (
              <form
                action={async () => {
                  "use server";
                  await signIn("vibesync-oidc", { redirectTo: "/" });
                }}
              >
                <button
                  className="rounded-full border border-violet-300/25 bg-violet-300/[0.08] px-3 py-2 text-xs font-medium text-violet-100 transition hover:border-violet-300/50 sm:px-4"
                  type="submit"
                >
                  Sign in
                </button>
              </form>
            ) : (
              <span
                className="hidden text-[11px] text-amber-100/60 sm:inline"
                title="Configure OIDC, Auth.js, and database settings to sign in."
              >
                Sign-in setup required
              </span>
            )}
            <Link
              className="hidden rounded-full border border-white/10 px-4 py-2 text-xs font-medium text-white/70 transition hover:border-violet-300/40 hover:text-white sm:inline-flex"
              href="/#mood-query"
            >
              Find your vibe
            </Link>
          </div>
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
