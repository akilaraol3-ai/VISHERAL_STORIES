# VISHERAL STORIES — rebuild architecture

## Goal

Replace the current monolithic client with a clean, testable application while preserving the product behavior, visual direction, roles, and existing Supabase data contracts. The legacy application remains the production reference until the replacement passes acceptance checks.

## Safety boundaries

- Work only on `refactor/rebuild-foundation` until the replacement is complete and explicitly approved.
- Never point the replacement's write operations at the production Supabase project during development or acceptance testing.
- Do not change production schema, RLS, storage policies, bot configuration, or GitHub Pages settings as part of frontend refactoring.
- Keep secrets and privileged operations server-side. The browser may use only the Supabase publishable/anon key.
- A source-level test is not an end-to-end test. Mark browser, Telegram, database, and device checks separately.

## Existing product surface to preserve

### Player experience
- Telegram authentication and account/session bootstrap.
- Home screen and six information pages: about, booking, staff, rules, FAQ, contacts.
- Story catalogue, genre filters, favorites, story detail, completion status, episodes, and episode reader.
- Weekly schedule with seven weekday rows and available time slots.
- Booking request, confirmation, cancellation/review status, and player booking list.
- Profile, nickname, avatar, timezone, completed stories, and logout from the game account.

### Staff and management
- Actor panel with personal availability intervals and assigned work.
- Owner/admin panel with role-gated access.
- Story and episode authoring, characters, scenes, choices, and session engine.
- Booking and schedule management, actor assignment, owner dashboard, user/role management, maintenance controls.
- Separate staff/actor/player chat permissions and group administration.

### Chat
- Room list, messages, realtime updates, reactions, replies, media, voice/video notes, archive, group profile, member roster, permissions, pinning, and session completion controls.

## Current backend contract inventory

### Tables and storage
`actor_availability`, `app_runtime_status`, `bookings`, `chat_members`, `chat_message_reactions`, `chat_room_permissions`, `chat_rooms`, `chat_messages`, `info_pages`, `profiles`, `schedule_slots`, `session_actor_assignments`, `stories`, `story_character_private`, `story_characters`, `story_episodes`, `story_scene_choices`, `story_scenes`, `story_session_events`, `story_sessions`, `user_roles`.

Storage buckets: `user-avatars`, `chat-media`.

### RPC contracts
`delete_story_archive`, `exit_game_account`, `finish_session_chat`, `get_owner_dashboard_stats`, `list_actor_chat_member_candidates`, `list_platform_users`, `list_staff_chat_member_candidates`, `manage_actor_chat_member`, `manage_staff_chat_member`, `request_booking`, `review_booking_request`, `save_staff_chat_permissions`, `toggle_staff_chat_pin`.

### Edge functions
`booking-notify`, `deployment-status`, `manage-user-access`, `story-engine`, `telegram-auth`.

These names are an inventory, not permission to assume every function's payload or database shape. Before implementing each repository, inspect the actual SQL/function definitions and current RLS behavior.

## Target frontend architecture

Use native ES modules and small feature modules; avoid introducing a build system unless a concrete requirement justifies it.

- `src/app/bootstrap.js` — ordered startup, dependency wiring, error boundary.
- `src/app/config.js` — environment and runtime configuration; no secrets.
- `src/core/auth/` — Telegram init data, Supabase session, account lifecycle.
- `src/core/navigation/` — route registry, page transitions, bottom navigation.
- `src/core/permissions/` — centralized role and capability checks.
- `src/core/state/` — minimal shared state and lifecycle cleanup.
- `src/infrastructure/supabase/` — client, typed query adapters, repositories.
- `src/infrastructure/telegram/` — WebApp SDK adapter.
- `src/shared/ui/` — dialogs, notices, forms, loading and empty states.
- `src/features/home/`, `catalog/`, `stories/`, `schedule/`, `bookings/`, `profile/`, `actors/`, `owner/`, `users/`, `chats/`, `info/` — isolated feature screens, services, and UI.
- `tests/unit/`, `tests/contracts/`, `tests/e2e/` — distinct test levels.

Each feature should call repositories/services rather than embedding Supabase queries in click handlers. Permissions must be checked both in the UI and enforced by RLS/RPC on the backend. Every realtime subscription, recorder, timer, and event listener must have an explicit cleanup lifecycle.

## Migration sequence

1. **Baseline and contracts:** freeze a reference inventory of screens, actions, role capabilities, database objects, RPC payloads, Edge Function contracts, and current UI behavior.
2. **Foundation:** configuration, Telegram/Supabase adapters, auth bootstrap, navigation, shared UI, error handling, and test harness.
3. **Player vertical slice:** home, information pages, catalogue, story details, episodes, profile.
4. **Scheduling vertical slice:** weekly schedule, booking lifecycle, player booking history.
5. **Staff vertical slice:** actor availability, assignments, owner schedule and booking management.
6. **Authoring and story runtime:** stories, episodes, characters, scenes, choices, sessions, engine integration.
7. **Chat vertical slice:** rooms, membership/permissions, messages/realtime, media, reactions, archive and group controls.
8. **Owner/admin:** dashboard, users, roles, maintenance, information editor, all management workflows.
9. **Acceptance:** unit + contract + browser/mobile + Telegram + staging database tests; verify role matrix and data isolation.
10. **Cutover:** only after acceptance, prepare a reversible deployment and rollback plan. Production remains unchanged until explicit approval.

## Definition of done

- Every screen and action in the product inventory is implemented or explicitly marked as intentionally retired with user approval.
- No dead buttons, placeholder success messages, silent failures, or unhandled promise rejections in critical flows.
- Role access is consistent in UI, RPC/Edge Functions, and RLS.
- Date/time handling is timezone-safe; booking and actor intervals are validated server-side.
- Chat subscriptions and media capture are cleaned up when leaving a room/page.
- Mobile layouts work at narrow widths and respect safe-area insets.
- Automated checks pass; browser and Telegram checks are recorded separately.
- Staging data is isolated from production data.
- A rollback path exists before production cutover.
