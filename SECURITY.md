# Security Policy

## Supported versions

Security fixes target the latest stable release and the active development branch. Upgrade to the latest stable release when checking whether a problem still applies. Older releases do not receive regular security backports. See [GitHub Releases](https://github.com/sametcn99/tg-bot-studio/releases) for the current version.

## Report a vulnerability privately

Use GitHub's [private vulnerability reporting form](https://github.com/sametcn99/tg-bot-studio/security/advisories/new). Reports are sent to the repository maintainers. Keep vulnerability details out of public issues, discussions and pull requests while the report is being reviewed.

Please include:

- The affected Studio version or commit, the relevant component and the deployment method.
- The prerequisites and a minimal, sanitized description of how to observe the issue on an installation you control.
- The observed behavior, potential impact and any workaround you have verified.
- Relevant redacted logs or screenshots. Remove bot tokens, master keys, JWT secrets, session cookies, Mini App launch data, chat IDs, private messages and database contents.

Keep further details in the private advisory thread. Maintainers use that thread to ask questions, confirm impact and coordinate fixes and disclosure.

For ordinary bugs or setup questions, use the [support guide](SUPPORT.md). If you suspect a real deployment credential has been exposed, revoke or rotate it with the relevant provider and share only a redacted incident description.
