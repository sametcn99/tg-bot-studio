# Changelog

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
