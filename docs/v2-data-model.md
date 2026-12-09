# VISHERAL STORIES v2 — data model plan

This document describes the new player / administrator / owner application. It is a planning artifact; it does not apply changes to the live database.

## Roles
- `player`: can browse stories, manage own profile, book one session per published week, view own story progress, and review a story only after all published episodes of a completed story are completed.
- `admin`: player capabilities plus users, schedule, booking requests and reviews. Cannot access application-wide settings or statistics and cannot appoint or demote administrators.
- `owner`: all capabilities, including role assignment, maintenance controls, statistics and application settings.

Legacy actor, author and work-chat features are excluded from the new UI and authorization model. Existing rows and tables are retained until a separate, verified data-retirement plan exists.

## Existing reusable data
- `profiles`: Telegram ID, Telegram username, pseudonym, avatar URL, timezone, active / blocked state, last activity.
- `user_roles`: role membership.
- `stories`, `story_episodes`: published catalog and episode metadata.
- `schedule_slots`, `bookings`: time slots and booking requests.
- `reviews`: ratings and comments (currently linked to a booking).
- `app_runtime_status`: maintenance mode.
- `info_pages`: home-page information sections.

## Required schema extensions
1. Add an explicit episode reference to each booking and persist the selected episode number at request time.
2. Store per-user, per-story, per-episode progress with a unique key on (user, story, episode).
3. Add a canonical schedule week key to bookings and enforce one active request per player per week in the database, not only in the browser.
4. Store booking rejection reason and decision metadata.
5. Add weekly schedule templates and publication records, including owner-selected publication timestamp and platform timezone.
6. Add a story-level review key and enforce one review per player/story. Review submission must validate completed story status and completion of every currently published episode on the server.
7. Add reminder delivery tracking so the five-minute Telegram reminder cannot be sent twice.
8. Keep seasonal appearance in application settings (theme key and optional seasonal asset references), separate from the core UI.

## Booking and progress invariants
- A player may have at most one pending or confirmed booking in a published week.
- A slot with no remaining capacity is not bookable.
- The next episode is selected from the player's progress, not guessed from the most recent booking.
- Replaying an earlier episode requires explicit confirmation. The server resets that episode and all later episode progress, preserving earlier completed episodes.
- A review is enabled only after every published episode of a story marked completed has a completed progress record.
- A rejected booking stores its reason and sends that exact reason to the player.

## Scheduling invariants
- Owner edits a reusable weekly template and a publication timestamp.
- A scheduled publication is not visible to players before its publish timestamp.
- At publication, the app creates the next week's slots in the platform timezone.
- Monday displays the configured publication time rather than bookable slots, unless the owner explicitly changes the schedule policy.

## Security requirements
- Telegram init data is verified server-side; the browser never decides identity from Telegram profile fields.
- Pseudonym validation runs both in the browser for feedback and in a server-side function / database constraint for enforcement.
- Players can read and edit only their own private profile and progress.
- Telegram IDs and usernames are visible only to owner/admin panels; players never receive other users' Telegram identifiers through public queries.
- Role assignment, blocking, maintenance mode, booking decisions, progress resets and review eligibility are enforced server-side.
- Do not expose Supabase service-role keys in browser code.
- Maintenance mode blocks players and admins, while owner access remains available.

## Bot and notification work
- /start welcome message with configured image and Mini App button.
- Booking request notification to the owner/admin notification path.
- Booking confirmation and rejection (including rejection reason).
- Five-minute reminder for confirmed bookings.
- Maintenance-complete broadcast.
- Deployment-complete notification to the owner only.
