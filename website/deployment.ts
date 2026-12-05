export const deploymentGroups = [
  {
    title: 'Install Studio',
    topics: [
      [
        'docker',
        'Docker Compose on a VPS',
        'Build a tagged release and preserve the SQLite volume.',
      ],
      [
        'proxy',
        'HTTPS and reverse proxies',
        'Publish Studio with Caddy or Nginx and check uploads and live updates.',
      ],
      ['coolify', 'Coolify', 'Deploy the repository as a Git-backed Compose application.'],
      ['panels', 'Dokploy and Portainer', 'Deploy a Compose service on a managed Docker host.'],
      [
        'cloud',
        'Railway and Render',
        'Run the Dockerfile on a managed service with persistent storage.',
      ],
      ['systemd', 'Bun and systemd', 'Build from source and run Studio as a Linux service.'],
    ],
  },
  {
    title: 'Configure and maintain',
    topics: [
      [
        'configuration',
        'Configuration reference',
        'Look up production settings, defaults, credentials and retention windows.',
      ],
      [
        'telegram',
        'Telegram connectivity',
        'Set up polling, Mini Apps, operator access and an optional Local Bot API server.',
      ],
      [
        'updates',
        'Updates and rollback',
        'Pin releases, apply migrations and roll back against matching data.',
      ],
      [
        'backups',
        'Backup, restore and migrate',
        'Save SQLite and the data directory, recover to a new volume and move hosts.',
      ],
      [
        'monitoring',
        'Monitoring and troubleshooting',
        'Inspect health, logs, alerts, Prometheus and common deployment failures.',
      ],
    ],
  },
] as const;

export const deploymentTopic = (id: string | undefined) =>
  deploymentGroups.flatMap(({ topics }) => [...topics]).find(([slug]) => slug === id);

export const deploymentHref = (id: string) => '#guide/deploy/' + id;
