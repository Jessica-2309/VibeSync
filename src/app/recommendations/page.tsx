import { Suspense } from "react";
import { RecommendationResults } from "@/components/music/recommendation-results";

function PageFallback() {
  return (
    <main aria-label="Loading recommendations" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <div className="h-5 w-36 animate-pulse rounded bg-white/10" />
      <div className="mt-8 h-64 animate-pulse rounded-3xl bg-white/[0.05]" />
      <div className="mt-6 h-24 animate-pulse rounded-2xl bg-white/[0.04]" />
    </main>
  );
}

export default function RecommendationsPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <RecommendationResults />
    </Suspense>
  );
}
