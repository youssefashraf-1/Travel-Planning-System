# Phase 21 blog and community verification

Tested on 9 December 2026 against local NestJS and a disposable local MongoDB replica set (never the shared Atlas database), with two verified test travelers.

| Requirement | Check | Observed result |
|---|---|---|
| BLG-01 | Editor | Traveler 2 wrote "Three days of koshari in Cairo" with tags "Egypt, food, koshari"; saved as a Draft by default. Title and story are required. |
| BLG-03, GEN-10 | Draft privacy | A guest opening the draft got 404 and the draft was not in the feed. |
| BLG-08 | Tags | Stored lower-case (#egypt #food #koshari). Six tags showed "Use at most 5 tags."; a 31-character tag showed "longer than 30 characters". Tags are clickable and filter the feed. |
| BLG-04 | Publish | Switching to Published and saving showed "Saved and published." |
| BLG-10 | Images | A JPG uploaded and displayed from `/uploads/posts/...`; JPG/PNG only, 5 MB, up to 5 images, each removable after confirmation. |
| BLG-02 | Feed and post | The feed lists published posts newest first with author, date, excerpt, tags, likes and comments; the post page shows the full body, images, tags and comments. |
| BLG-09 | Search | `#koshari` and the author keyword "Eighteen" found the post; search orders by likes plus comments, then newest. |
| BLG-06 | Likes | Traveler 1 liked it (1), the state stayed after reload (new `GET /api/posts/:id/like`), unliked (0) and liked again (1). |
| BLG-05, BLG-07 | Comments | Traveler 1 added a comment, edited it (marked "edited"), added a second and deleted it after "Delete your comment?". Comments are chronological, 1–500 characters, 10 per page; only the author sees Edit/Delete. |
| BLG-12 | Author page | `/authors/<id>` showed the name, join month, published posts with counts and the public-trips section. |
| GEN-09 | Reports | Traveler 1 reported the post with a reason ("Thanks. An administrator will review it."); a second report returned 409 ("You already reported this."). Report buttons also appear on comments, hotel reviews and public trips. **This report is left open for the Phase 23 admin test.** |

Checks: frontend `typecheck` and `build` pass; backend unit tests (238) and all 24 e2e suites (322) pass; the access matrix gained `GET /api/posts/{id}/like` (401 for guests).
