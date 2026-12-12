import { AudioLines } from "lucide-react";

type ArtworkProps = {
  title: string;
  url?: string | null;
  className?: string;
  compact?: boolean;
};

const palettes = [
  "from-violet-950 via-purple-800 to-indigo-500",
  "from-blue-950 via-indigo-700 to-fuchsia-500",
  "from-fuchsia-950 via-purple-800 to-sky-500",
  "from-slate-950 via-violet-800 to-cyan-500",
  "from-indigo-950 via-blue-800 to-violet-400",
];

export function Artwork({ title, url, className = "", compact = false }: ArtworkProps) {
  let safeUrl: string | null = null;
  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        safeUrl = parsed.toString();
      }
    } catch {
      safeUrl = null;
    }
  }
  const palette =
    palettes[Array.from(title).reduce((sum, char) => sum + char.charCodeAt(0), 0) % palettes.length];

  return (
    <div
      aria-label={`${title} artwork`}
      className={`relative isolate flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${palette} ${className}`}
      role="img"
      style={
        safeUrl
          ? {
              backgroundImage: `linear-gradient(135deg, rgb(8 7 15 / 20%), rgb(8 7 15 / 55%)), url("${safeUrl}")`,
              backgroundPosition: "center",
              backgroundSize: "cover",
            }
          : undefined
      }
    >
      <div aria-hidden="true" className="absolute inset-0 bg-black/10" />
      <span
        aria-hidden="true"
        className={`relative rounded-full border border-white/20 bg-black/15 text-white/85 backdrop-blur-sm ${compact ? "p-2" : "p-3"}`}
      >
        <AudioLines className={compact ? "size-4" : "size-6"} />
      </span>
    </div>
  );
}
