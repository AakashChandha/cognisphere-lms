# Progress log

Read this at the start of every session. Update it at the end of every session (`/wrap-up`).
Keep **Current state**, **Decisions** and **Next steps** accurate; the **Session log** is append-only and dated.

## Current state (as of 13 Dec 2026)

- **Production runs `ffc179c`** (deployed 13 Dec 00:30 IST): images are now built by GitHub Actions and pulled by the server; slide audio added. DB copy first: `~/pre-deploy-20261213-0029.sql.gz`. Health and login checked live.
- **Deploys are one button and never build on the server.** GitHub > Actions > Deploy > Run workflow (`.github/workflows/deploy.yml`, manual only; merging to `main` deploys nothing) builds backend, migrate and frontend for linux/amd64, pushes `ghcr.io/aakashchandha/cognisphere-lms-<service>:<sha>` and `:latest`. then SSHes in with a key restricted to `sudo scripts/deploy.sh` (secrets `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`, `DEPLOY_HOST`). `deploy.sh` saves a pre-deploy DB dump to `/var/backups/lms/` itself. The repo is public, so the packages are public and the server pulls without a login. `scripts/deploy.sh` pulls (78 s on 13 Dec, was 6–10 min); rollback is `sudo IMAGE_TAG=<full sha> scripts/deploy.sh --no-pull`. Backend image 1.38 GB → 726 MB. Server build cache removed; disk 12 GB used.
- **Slide audio:** narration recorded per slide in PowerPoint (any slide sound linked by `a:audioFile`) plays when the slide comes on screen and stops on slide change; Play/Pause and mute in the viewer bar (`slide-narration.tsx`). m4a/mp3/wav play in Chrome and Safari; WMA nowhere. No slide timings or auto-advance. The library's own audio player is hidden (its menu offers a download). Checked by the user on dev and on production with a real PowerPoint deck (13 Dec).
- **Production runs commit `4ebd851`** (deployed 12 Dec, 01:06 IST) at https://learn.cognispheremc.com: narration removed, PPTX rendering fixes, certificate QR verification, the architecture clean-up and the ops fixes. Health, `/verify`, login and memory limits checked live after deploy. DB copy taken first: `~/pre-deploy-20261212-0106.sql.gz`. No migration in this release.
- **The server is a 2 GB RAM / 2 vCPU / 60 GB Lightsail instance**, not the 4 GB the docs and Decisions describe. It works because of the 6 GB swap file (needed for `next build`). SSH: `ssh -i ~/.ssh/lightsail-lms.pem ubuntu@43.204.58.194`, app in `~/cognisphere-lms`. Disk cleaned 12 Dec: 13 GB used of 58.
- **Backups work again (fixed 12 Dec).** AWS had invalidated the bucket access key, so every upload failed from 3 Dec. A new bucket key is in root's `~/.aws/credentials`; the old key is deleted; a full `scripts/backup.sh` run ended "Backup OK" and the missed dumps were uploaded. Bucket `cgs-lms-backups` is on the 5 GB ($1/month) plan.
- **Monitoring:** UptimeRobot (owner's Gmail) has one HTTP monitor on `/api/health` every 30 min; a demo down-alert email was received. **No alert exists for a failed backup**: `HEARTBEAT_URL` is empty and UptimeRobot heartbeats are a paid feature.
- **Deployed 12 Dec 01:54 IST as `90535d9`** (smoke-tested on production as admin: pdf.js viewer, Module 01 slides render correctly, PDF bytes 401 without login, a PDF pass link 403, `Cache-Control: private, no-store`, no console errors). Not yet checked as a student on production (lesson-page completion, video). Contents:
  - *Copy protection*: pdf.js viewer (`components/shared/pdf-preview-pane.tsx`) replaces the native iframe and the 20 s "finished reading" button (last page now completes a PDF); shared `protected-viewer.tsx` frame (fullscreen, nav bar, no right-click, hidden when printing) around PDF, PPTX and video. Backend: `/api/files/stream` serves video only and refuses `Sec-Fetch-Dest: document`; all PDF/PPTX bytes come from Bearer-authenticated routes (new: `GET /student/assessments/:id/question-paper`, `GET /{student,tutor,master}/attempts/:a/files/:f`); file responses send `Cache-Control: private, no-store`.
  - *Visual polish*: filter row alignment (`filter-select.tsx`), see-through popups (`globals.css` backdrop-filter), select/dropdown sizing, distinct icons, "No … found" wording for filtered lists, sentence-case headings.
- **Architecture (as of `4ebd851`):** master controllers extend the tutor ones; shared upload pipeline and multer options live in `StorageModule`; `CoursesService.staffCourseScope()` is the one staff-scope rule; `ProgressModule` is no longer global. Frontend building blocks: announcements manager/card, `filter-select`, `apiErrorMessage`, `use-course-actions`, `students-list`, `lesson-rail`, `course-fields`; course managers live in `components/courses/`.
- **Features in place:** roles MASTER/TUTOR/STUDENT; courses (free or sequential) with lessons, files (PDF/PPTX/MP4) and study materials; lesson quizzes, gated final exams (MCQ or tutor-graded document), secure mode; certificates with tutor and Managing Director signatures; queries (student-closed Q&A threads); staff progress view with CSV; IOSH audit log (purged after 2 years by the nightly backup).
- **Invariant:** every list or count of course/lesson files must filter `purpose: LESSON_MATERIAL` (`paginateFiles` enforces it for file lists).
- Known broken: backend `npm run lint` (legacy `.eslintrc.json` with ESLint 10).
- PPTX font quirks remain on the "Module 01" deck in production (slide 5 "ill Health" wraps, slide 9 table gap, slide 12 text against the bottom bar, slide 4 smaller heading): browser fonts differ from PowerPoint.

## Decisions (settled, do not re-open)

| Topic | Decision | Why |
|---|---|---|
| Hosting | One AWS Lightsail instance, Mumbai, 4 GB / 2 vCPU / 80 GB, Ubuntu 24.04, Docker Compose | Fixed INR-billed price, users in India, 4 GB needed for `next build` |
| TLS / proxy | Caddy with automatic Let's Encrypt | Zero cert ops |
| Database | Postgres in a container, nightly `pg_dump` to a Lightsail bucket, daily snapshots | Managed DB doubles cost for no benefit at this scale |
| Files and video | Stored on the instance disk, streamed by NestJS with signed 1 h URLs and HTTP Range | Instance has 2 TB/mo transfer; bucket egress would blow the budget |
| Deploy | Manual "Deploy" GitHub Action: builds images to GHCR, then runs `scripts/deploy.sh` on the server over a deploy-only SSH key | The 2 GB server cannot build reliably; merges must not go live by themselves (user, 13 Dec 2026) |
| Monitoring | UptimeRobot health + backup heartbeat, Lightsail status-check alarm | Free |
| Budget | ≈ ₹3,300/month incl. GST, cap ₹5,000 | User constraint |
| If more storage is ever needed | Lightsail block-storage disk first; Cloudflare R2 (zero egress) if object storage is unavoidable | Keeps video egress off metered buckets |
| Student downloads | Students can NEVER download source material (video, PDF, PPTX, any file). View-only in the app; the student download endpoint goes away and the PDF viewer must hide download/print (pdf.js, not the native Chrome viewer) | Course IP protection (user, 17 Oct 2026). Deterrent, not DRM: screen capture is always possible |
| Progress | Formal completion tracking (per-student lesson completions, progress %, Continue button). Non-sequential by default; lessons are never locked | Confirmed by user 17 Oct 2026 |
| Credentials | Admin-only. Admin creates the user with email + temporary password; user must change it at first login. No self-registration, no email invites | User, 17 Oct 2026 |
| Course ownership | Every course and file is company material and must stay in the DB. A course is owned by one tutor. Removing a tutor never deletes courses or files: they become unassigned, visible only to admin, who reassigns them to another tutor. Admin has full read/write on all students, tutors, courses and materials | User, 17 Oct 2026. Means Course.tutorId becomes nullable with SetNull, user delete must not cascade to courses, and "remove tutor" should be deactivate, not delete |
| Admin privileges | The admin can do everything a tutor can on any course (create, edit, lessons, files, enrol, publish, announcements) and can deactivate a course with a reason; reactivation returns it to draft | User, 17 Oct 2026 ("they can literally do anything in the platform") |
| Queries | Student-raised Q&A threads on a course, optionally a lesson. Status is who the thread is waiting on (OPEN/ANSWERED/RESOLVED) and flips automatically as each side posts. **Only the student resolves, and that is final** — a resolved thread rejects new messages; raise a new query instead. Tutors see their own courses' threads, masters see all, out-of-scope ids are 404 | User, 17 Oct 2026 |
| Student progress | A tutor opens a student from the students list and sees per-course lessons, percent and assessment standing, scoped to the tutor's own courses; master sees every course through the same screen | User, 17 Oct 2026 |
| Assessments | Lesson quiz, final or post-course. Two kinds: auto-graded MCQ and tutor-graded DOCUMENT upload. Tutor sets the pass % per assessment (default 70). Retries unlimited, best score counts, a pass cannot be retaken **Gated on progress (changed by user 29 Nov 2026):** final exams open only after every lesson and mandatory quiz is done. Students reach them from the course detail page; there is no student assessments tab | User, 17 Oct 2026 |
| Lesson completion | A lesson is complete when the student has reached the end of every file attached to it (last PPTX slide, ~95% of a video, a confirmation for PDFs). Deterrent, not DRM | User, 17 Oct 2026 |
| Study materials | Uploaded files only (no external links), attached to a course, visible to enrolled students in the Materials tab | User, 17 Oct 2026 |
| File storage model | One `CourseFile` table discriminated by `purpose`, not five tables. Keeps a single upload/stream/delete pipeline; the cost is that every listing query must filter on purpose | Orchestrator, 17 Oct 2026 |
| Motion | CSS `linear()` spring curves, no motion library. A library only earns its place for velocity handoff from a real drag gesture, and this app has none | Design agent, 17 Oct 2026 |
| Course material model | Keep it simple: a file is uploaded to a course and optionally attached to one lesson (current model). Tutor and admin can attach/detach. Only browser-viewable types are accepted (PDF, PPTX, MP4) because students cannot download | User, 17 Oct 2026 |
| Slide narration | Web Speech (text-to-speech) narration removed. Audio the tutor records in PowerPoint plays instead | User, 11 and 13 Dec 2026 |
| Certificate verification | Each certificate carries a QR code to public `/verify/:id`, served by its own `certificate-verification` module, showing only what is printed on the certificate | User, 11 Dec 2026: lightweight, separate module |
| Course material protection | No copyable links for PDF/PPTX (fetched with the login, drawn by our own viewers; pdf.js for PDF); video links refuse being opened in a tab; print and right-click blocked (a name/email watermark was built and then removed on 12 Dec: user found it overkill). Deterrent, not DRM: screenshots, recording and DevTools cannot be blocked by a website | User, 12 Dec 2026: course material is copyrighted and was copyable from the network tab |
| Uptime monitoring | UptimeRobot free plan, one HTTP monitor on `/api/health` every 30 minutes, email alerts | User, 12 Dec 2026: 5-minute checks not needed |

Full write-up: `readme.md` (Architecture Decisions) and the plan page https://claude.ai/artifact/X3XfYcgDESCEnzcBe1ia97.

## Next steps

1. Production now runs the arrow-key fix and the watermark removal (deployed 12 Dec night). Check as a student on production: student lesson page (PDF, PPTX, video, completion at last page), student Materials, tutor/master file "View" and study materials, question papers (staff and student, incl. the Word download), attempt submissions, fullscreen and watermark in each viewer, Ctrl+P on a viewer page, and that a certificate still prints. Check that a stream link pasted in a tab is refused on production.
2. **To do:** shrink the 6 GB swap file to ~2 GB (`/swapfile`) now that nothing builds on the server; update OPERATIONS.md's disk table afterwards.
3. **Decide the backup-failure alert:** Healthchecks.io free (just put its ping URL in `HEARTBEAT_URL`, no code change) or UptimeRobot Solo (~$7–8/month).
4. Correct the docs (`readme.md`, `PROD_DEPLOYMENT.md`, `OPERATIONS.md`, `DEPLOYMENT.md`, `scripts/deploy.sh` comment, the Hosting decision) to the real 2 GB / 60 GB instance, unless it is upgraded.
5. Production to-dos for the owner: the Managing Director signs and ticks the box in Profile; click slide Full screen once by hand.
6. Rehearse a restore once (`scripts/restore-db.sh`) so recovery is known to work.
7. UX backlog from the October report: audit-log target labels (A-007), person detail page (A-006), tutor students with course names (T-013), announcement audience radio group (T-014), multi-file upload (T-011), PPTX fidelity (S-008), rich-text editor (T-004), 2FA/httpOnly tokens (X-007, A-011), role switcher (A-009).
8. If students will share one school internet connection, raise the per-IP rate limit (120 req/min) or skip it for the study heartbeat.
9. Fix backend ESLint (flat config).

## Open questions

- The instance is 2 GB, not the planned 4 GB. Deliberate downsize to stay near the ₹1,600/month budget, or upgrade?
- Master nav says "Users" while the page title is "People". Which wording?
- Which real email is the production master account (`MASTER_SEED_EMAIL` not inspected)?
- Still unanswered from the UX report section 7: modules/units grouping (Q3), tutors seeing each other's courses (Q7), mixed Tutor+Student roles (Q9), tutor "Everyone" announcement scope (Q10), archive visibility (Q11), branding (Q12), "Admin" vs "Master" wording (Q13), 2FA before launch (Q14).

## Session log

### 2026-12-13
- Built the planned GitHub image pipeline (slimmer backend image, workflow, compose `image:`, pull-based `deploy.sh`, docs) and deployed through it. Note: the first deploy after changing `deploy.sh` ran the old copy (sh had loaded it before `git pull`), so it built on the server once.
- Added PowerPoint recorded-audio playback in the PPTX viewer (built by a subagent, reviewed, type/lint/tests pass).
- Made a sample certificate for the PO on production: inactive user "Sample Student" (sample.certificate@cognispheremc.invalid, no usable password), certificate CMC/HSC/1410001 for IOSH Managing Safely with "Specimen" signatures, inserted by SQL to skip the missing Managing Director. Deleting that user deletes the certificate. PDF rendered from the live certificate page; user checked the QR scan.
- Deploy is now a manual GitHub button (Actions > Deploy > Run workflow), tested twice; `deploy.sh` re-runs itself after `git pull` so script changes apply on the same deploy.
- On the server, `.git` files are root-owned because deploys run `git pull` under sudo: plain `git pull` as ubuntu fails; let `deploy.sh` pull.

### 2026-12-12
- Removed slide narration; fixed PPTX rendering (Keynote `ctrTitle` crash, template shapes, layout colour remaps, background size) in `pptx-sanitize.ts` after downloading the failing deck from production; fixed the viewer jumping back to slide 1; added certificate QR + public `/verify/:id`.
- Architecture audit by three read-only agents (backend, frontend, memory/growth incl. read-only prod inspection), then two refactor agents: ~3,100 net lines removed, 3 security holes closed (locked-lesson files, locked exam content, `sortBy`). Verified by tsc, lint, tests, prod image build, API checks per role and a Chrome UI pass for all three roles. Committed as `4ebd851` and deployed.
- Ops: local dump pruning now runs even if upload fails; tmp upload cleanup; build cache capped at 3 GB; container memory limits (backend 768m, frontend 512m).
- Found and fixed the backup outage (invalid bucket key since 3 Dec); set up UptimeRobot (30 min, email alerts, demo alert received); cleaned the server (old kernel, snaps, logs, build cache, stray `.env` copy, old deploy logs and dumps).
- Built copy protection and a visual polish pass (see Current state); checks pass but no browser test yet, so they are left uncommitted.
- User preference: explain things in plain English; keep code minimal and modular; course material is valuable copyrighted content.

### 2026-11-29
- Built batch 6 (then PPT full screen, `use-fullscreen.ts`): lesson quizzes, gated final exam with exam conditions, certificates with signatures and a chosen Managing Director, audit time/attempt log with CSV.
- Verified by scripted API checks, type checks, frontend lint and a browser demo with the user (quiz, exam, certificate, audit view, signatures). Director tick box checked by API only.
- Fixed during the demo: "Mark complete and continue" opened a lesson still locked by a quiz.
- Dev data: "Demo: Fire Safety Basics" course (tutor.demo assigned, with a scribble test signature).

### Earlier (16–17 Oct 2026, summarised)
- Infra decided and Phase 1 built (Caddy, compose hardening, disk uploads with signed stream URLs, backup/deploy/restore scripts, ops docs); production went live 17 Oct. UX batches 1–5 built with parallel subagents against written API contracts: admin privileges and course deactivation, progress tracking and first-login password change, assessments, study materials, sequential courses, cover uploads, brand theme, queries and staff progress view. Repo must stay at `~/CGS/cognisphere-lms` (auto-memory is keyed to the path); dev backend uses host port 5001 because macOS AirPlay holds 5000; after adding frontend packages, clear `.next/dev` in the dev container.
