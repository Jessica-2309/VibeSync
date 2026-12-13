# Recommendation Engine Evaluation

Generated from the VibeSync local development sample catalog (200 records).

## Method and limitations

- Tracks are loaded and validated from `data/sample/fma-sample.json`; no catalog records or metadata are fabricated.
- The same 384-dimensional Xenova/all-MiniLM-L6-v2 model is used for track documents and user queries with mean pooling and normalization.
- Candidates are retrieved by in-memory cosine similarity, not PostgreSQL/pgvector. The evaluation runs without a database or third-party API.
- This FMA metadata sample declares CC BY 4.0; individual track license fields vary and are retained in the source dataset. The report lists sample titles/artists for identification.
- Sample metadata coverage: mood tags 0/200; measured energy 53/200; measured valence 53/200; genre 188/200. Empty mood tags and missing measurements remain unavailable rather than inferred.
- The metadata-fit comparison is a ranking-objective proxy computed from the same available metadata signals used by the ranker. It is not independent ground truth or a human relevance judgment.

## Ten-query results

| Query | Interpreted mood / context | Tracks | Top 3 catalog results | Artists / genres | Raw → ranked metadata fit |
|---|---|---:|---|---:|---:|
| Peaceful rainy evening. | peaceful / unspecified | 20 | Sonata No. 1 in F Minor, Op. 2 No. 1 - III. Menuetto Allegretto — Daniel Veesey (Classical)<br>Elizabeth Cotten's Song — The Moaners (genre unavailable)<br>Promenade Moderato non tanto pesante — Skidmore College Orchestra (Classical) | 10 / 5 | 0.296 → 0.859 |
| Energetic gym workout. | upbeat / workout | 20 | Dust In my Attic — BrokeMC (Hip-Hop)<br>Burnin Hell Blues — Frigg A Go Go (F.A.G.G.) (Rock)<br>The Discovery — BrokeMC (Hip-Hop) | 11 / 5 | 0.674 → 0.907 |
| Nostalgic late-night listening. | nostalgic / unspecified | 20 | Monkey Tongue — The Moaners (genre unavailable)<br>Yankee On My Shoulder — The Moaners (genre unavailable)<br>GoOd CLues — Gary War (genre unavailable) | 16 / 6 | 0.442 → 0.708 |
| Happy summer road trip. | joyful / driving | 20 | New Life (take 1) — Bird Names (Pop)<br>Burnin Hell Blues — Frigg A Go Go (F.A.G.G.) (Rock)<br>Nature Is Over / Defined — Bird Names (Pop) | 11 / 7 | 0.000 → 0.902 |
| Focus music for programming. | focused / focus | 20 | Alarm — Jahzzar (Instrumental)<br>Promenade Allegro giusto nel modo russico senza allegrezza ma — Skidmore College Orchestra (Classical)<br>Procedure Must Be Followed — Loz Kaye (Instrumental) | 15 / 4 | 0.073 → 0.959 |
| Sad and introspective mood. | melancholic / unspecified | 20 | Monkey Tongue — The Moaners (genre unavailable)<br>New and Cruel — Chris Moore (Folk)<br>Hopelessly Lost — The Moaners (genre unavailable) | 15 / 7 | 0.308 → 0.851 |
| Romantic dinner atmosphere. | romantic / dining | 20 | Zubaida — Breuss Arrizabalaga Quintet (Jazz)<br>Promenade Allegro giusto nel modo russico senza allegrezza ma — Skidmore College Orchestra (Classical)<br>Elizabeth Cotten's Song — The Moaners (genre unavailable) | 10 / 3 | 0.574 → 0.863 |
| Cinematic instrumental music. | cinematic / unspecified | 20 | Promenade Moderato comodo e con delicatezza — Skidmore College Orchestra (Classical)<br>Yankee On My Shoulder — The Moaners (genre unavailable)<br>Promenade Moderato non tanto pesante — Skidmore College Orchestra (Classical) | 11 / 7 | 0.000 → 0.809 |
| Relaxing Sunday morning. | peaceful / relaxation | 20 | Sonata No. 32 in C Minor, Op. 111 - I. Maestoso - Allegro con brio ed appassionato — Daniel Veesey (Classical)<br>Elizabeth Cotten's Song — The Moaners (genre unavailable)<br>I. Gnomus Vivo — Skidmore College Orchestra (Classical) | 16 / 5 | 0.335 → 0.782 |
| Dark electronic music. | dark / unspecified | 20 | Bizzy — The Tleilaxu Music Machine (Electronic)<br>Yankee On My Shoulder — The Moaners (genre unavailable)<br>Co-Opt — Antiguo Automata Mexicano (Electronic) | 11 / 5 | 0.608 → 0.997 |

## Aggregate checks

- Mean top-10 metadata-fit proxy: raw cosine 0.331; hybrid ranking 0.864; change 0.533.
- Mean pairwise Jaccard overlap across query top-5 results: 0.058 (lower indicates more query-dependent results, not necessarily better relevance).
- Explanations include all emitted metadata-match evidence for 200/200 recommendations.
- Artist repetition-limit violations: 14 across the ten playlists.
- Playlist sizes: 20, 20, 20, 20, 20, 20, 20, 20, 20, 20; each run can return the full 20 tracks, but this 20-track sample provides no surplus candidates to test diversity choices at scale.

## Interpretation

The sample is adequate for exercising semantic retrieval, metadata-aware reranking, query variation, playlist selection, and grounded explanations. Its 0% mood-tag coverage prevents direct validation of explicit mood-tag matches, and its small size limits diversity testing. The metadata-fit comparison is not a substitute for human-labeled relevance judgments.
