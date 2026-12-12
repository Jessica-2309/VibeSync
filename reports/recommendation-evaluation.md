# Recommendation Engine Evaluation

Generated from the VibeSync local development sample catalog (20 records).

## Method and limitations

- Tracks are loaded and validated from `data/sample/fma-sample.json`; no catalog records or metadata are fabricated.
- The same 1536-dimensional local lexical embedding provider is used for track documents and user queries. Its cosine similarity is **not semantic** and is only an offline plumbing check.
- Candidates are retrieved by in-memory cosine similarity, not PostgreSQL/pgvector. The evaluation runs without a database or third-party API.
- This FMA metadata sample declares CC BY 4.0; individual track license fields vary and are retained in the source dataset. The report lists sample titles/artists for identification.
- Sample metadata coverage: mood tags 0/20; measured energy 17/20; measured valence 17/20; genre 20/20. Empty mood tags and missing measurements remain unavailable rather than inferred.
- The metadata-fit comparison is a ranking-objective proxy computed from the same available metadata signals used by the ranker. It is not independent ground truth or a human relevance judgment.

## Ten-query results

| Query | Interpreted mood / context | Tracks | Top 3 catalog results | Artists / genres | Raw → ranked metadata fit |
|---|---|---:|---|---:|---:|
| Peaceful rainy evening. | peaceful / unspecified | 20 | Unawaken — Peter Rudenko (Classical)<br>Closing — Peter Rudenko (Classical)<br>interview — Reynold Philipsek (Jazz) | 16 / 10 | 0.480 → 0.626 |
| Energetic gym workout. | upbeat / workout | 20 | Listen — Kellee Maize (Hip-Hop)<br>A Night Of Dizzy Spells — Eric Skiff (Electronic)<br>Indian Summer — Lorenzo's Music (Rock) | 16 / 10 | 0.637 → 0.823 |
| Nostalgic late-night listening. | nostalgic / unspecified | 20 | Methylchloroisothiazolinone — Josh Woodward (Folk)<br>Ofura — WatFatMan (Hip-Hop)<br>U Fine — Garmisch (Pop) | 16 / 10 | 0.462 → 0.572 |
| Happy summer road trip. | joyful / driving | 20 | Indian Summer — Lorenzo's Music (Rock)<br>Burnin Hell Blues — Frigg A Go Go (F.A.G.G.) (Rock)<br>Lady Love — Parsley Flakes (Rock) | 16 / 10 | 0.502 → 0.704 |
| Focus music for programming. | focused / focus | 20 | No Doubt — Jelsonic (Instrumental)<br>Unawaken — Peter Rudenko (Classical)<br>Closing — Peter Rudenko (Classical) | 16 / 10 | 0.434 → 0.643 |
| Sad and introspective mood. | melancholic / unspecified | 20 | Gravity — Josh Woodward (Folk)<br>Methylchloroisothiazolinone — Josh Woodward (Folk)<br>Wild Mountain Thyme — Sláinte (International) | 16 / 10 | 0.446 → 0.640 |
| Romantic dinner atmosphere. | romantic / dining | 20 | Sans Souci — Reynold Philipsek (Jazz)<br>Unawaken — Peter Rudenko (Classical)<br>interview — Reynold Philipsek (Jazz) | 16 / 10 | 0.503 → 0.634 |
| Cinematic instrumental music. | cinematic / unspecified | 20 | Unawaken — Peter Rudenko (Classical)<br>Closing — Peter Rudenko (Classical)<br>Methylchloroisothiazolinone — Josh Woodward (Folk) | 16 / 10 | 0.484 → 0.586 |
| Relaxing Sunday morning. | peaceful / relaxation | 20 | Unawaken — Peter Rudenko (Classical)<br>Closing — Peter Rudenko (Classical)<br>interview — Reynold Philipsek (Jazz) | 16 / 10 | 0.499 → 0.635 |
| Dark electronic music. | dark / unspecified | 20 | over and under — Antiphon (Electronic)<br>Amziguous — The Tleilaxu Music Machine (Electronic)<br>Ofura — WatFatMan (Hip-Hop) | 16 / 10 | 0.563 → 0.654 |

## Aggregate checks

- Mean top-10 metadata-fit proxy: raw cosine 0.501; hybrid ranking 0.652; change 0.151.
- Mean pairwise Jaccard overlap across query top-5 results: 0.191 (lower indicates more query-dependent results, not necessarily better relevance).
- Explanations include all emitted metadata-match evidence for 200/200 recommendations.
- Artist repetition-limit violations: 0 across the ten playlists.
- Playlist sizes: 20, 20, 20, 20, 20, 20, 20, 20, 20, 20; each run can return the full 20 tracks, but this 20-track sample provides no surplus candidates to test diversity choices at scale.

## Interpretation

The sample is adequate for exercising retrieval, metadata-aware reranking, query variation, playlist selection, and grounded explanations. Its 0% mood-tag coverage prevents direct validation of explicit mood-tag matches, and its small size limits diversity testing. Local lexical vectors are deliberately not presented as semantic retrieval quality. A production-quality relevance assessment requires a populated PostgreSQL/pgvector catalog with the configured semantic embedding provider, plus human-labeled query-to-track judgments.
