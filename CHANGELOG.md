# Changelog

## 1.0.5

- Give buttons visible borders by default and make expandable sections easier to recognize with directional arrows and visible keyboard focus.
- Keep the dropdown arrow, refresh and help controls separate in chat pickers and other settings fields. Give the alarm chat picker the full row on narrow screens.
- Align the Security & Sessions and version entries in both sidebar layouts.
- Add hover, focus and expanded states to feature categories. Use keyboard-accessible links for bot cards on small screens.

## 1.0.4

- Reject scheduled posts dated in the past and offer a separate confirmation for sending immediately. The history shows the destination name, local time and delivery status. Expand a destination to see its chat ID.
- Check delivery receipts when a support reply loses its connection and keep track of which groups have received paid media. Retrying a partial send skips groups that already received it. Startup applies the SQLite migration for delivery receipts.
- Keep form answers separate when questions share a label. When two tabs edit the same form, owners can open the saved version with its updated preview or keep their draft.
- Sort subscribers across the full list before pagination. Keep row actions within reach on narrow screens and offer a retry when a list fails to load.
- Preserve unsaved edits when closing dialogs, return to the requested page after sign-in, and retain catalog searches when navigating back. Improve keyboard focus, form labels, menu contrast and page titles.

## 1.0.3

- Guide first-time owners from connecting a Telegram bot to testing their first automatic reply. Find features by task, including Turkish everyday phrases, and open the correct workflow on desktop or mobile.
- Keep support drafts with their recipients, save group edits across navigation, and restore expired sessions without leaving the current task.
- Freeze broadcast audiences at review time, reconcile uncertain submissions and prevent duplicate queue entries. Export exactly the filtered subscriber list as a usable CSV or JSON file.
- Isolate bot simulations, test selected conversations from their first step, reject conflicting triggers and validate quiz answers.
- Improve group settings loading, error recovery, phone layouts, form previews, scheduling and feature descriptions.

## 1.0.2

- Chat Connections and Scan Accounts display Telegram profiles and available chats. The new chat workspace manages modules per group, and the simulator can exercise CAPTCHA join requests and group interactions.
- Groups can enable social ratings for thank-you messages and reactions, reversible moderator penalties, and achievement collections. The member profile Mini App shows progress and chat standings.
- A dedicated, opt-in Telegram operator bot opens Studio in a mobile Mini App, with a live module catalog, favorites, and compact view. Scoped machine API keys support separate read and write access.
- The AI Assistant can respond in selected groups and channel discussions, apply quotas and model settings, and optionally generate files and sandboxed HTML games. Group memory and recent context have independent controls and member deletion commands.
- SQLite backup downloads now return the actual database file. Backups include achievement icons so they can be restored on a different installation.

For optional features and upgrade details, see the [Telegram community tools and operator guide](docs/telegram-community-and-operator.md).

## 1.0.1

- The dashboard displays each bot's Telegram profile photo when available and keeps the default avatar as a fallback.
- Module status filters stay on one line on mobile and desktop.
- Dashboard uploads support up to 512 MiB per file or attachment album. File fields and imports show live transfer progress and support cancellation during upload.
- Attachment saves report oversized requests as validation errors. Autoresponders skip empty text replies.
- Startup applies the new SQLite migration automatically. Telegram delivery above 50 MB requires a local Bot API server configured through `TELEGRAM_BOT_API_ROOT`.

## 1.0.0

First stable release of Telegram Bot Studio.

- The dashboard uses a Zinc theme with persistent light and dark modes.
- Custom commands and the Channel Post Scheduler can upload a single file or send up to ten files as a Telegram document album. Saved and newly selected attachments display their names and formats, with media previews where supported.
- The sidebar shows the installed version and checks GitHub Releases for newer stable versions.
- When upgrading an existing installation, Docker and `bun run start` apply pending SQLite migrations automatically.

Use the `v1.0.0` tag to build or deploy this exact version.
