export const guides = [
  {
    id: 'start',
    title: 'Start a Studio',
    intro: 'From a fresh checkout to the first reply from your own Telegram bot.',
    sections: [
      {
        title: 'Run the application',
        text: 'Install Bun and clone the repository. Copy the environment template, choose a master key and JWT secret, and apply the database migrations before starting the development servers.',
        code: 'git clone https://github.com/sametcn99/tg-bot-studio.git\ncd tg-bot-studio\nbun install\ncp .env.example .env\n# Set ADMIN_MASTER_KEY and JWT_SECRET in .env\nbun run prisma:deploy\nbun run dev',
      },
      {
        title: 'Connect your first bot',
        text: 'Open http://localhost:5173 and sign in with your master key. Create a bot with /newbot in BotFather. In the Studio, choose Add bot, give it a display name and enter its BotFather token. Open its dashboard to check the runtime status.',
        screen: 'fleet',
      },
      {
        title: 'Send a first reply',
        text: 'Open the quick reply editor, enter a trigger and reply, then try the message in the simulator. Open the bot in Telegram and send the same trigger to check the live conversation.',
        screen: 'quick-reply',
      },
    ],
  },
  {
    id: 'operate',
    title: 'Run a community',
    intro: 'Bring a group into the Studio, set its rules and design the member experience.',
    sections: [
      {
        title: 'Connect the chat',
        text: 'Add the bot to the Telegram group or channel with the permissions its modules need. Open Chat Connections and sync the directory. You can also enter a private chat ID or public username manually.',
        screen: 'connections',
      },
      {
        title: 'Configure a group',
        text: 'Open the chat workspace. Select Add module, enable the features the group needs, and edit its overrides. Welcome messages, group rules, social rating and achievements can vary between chats.',
        screen: 'chat',
      },
      {
        title: 'Build an automation',
        text: 'Open the flow builder and choose a command, keyword or start trigger. Link message, input and condition steps. Save the flow, enable it and try the trigger in the sandbox.',
        screen: 'flow-canvas',
      },
      {
        title: 'Publish a Mini App',
        text: 'In Mini App Studio, choose a template, assign a slug, and configure its fields and theme. Publish it with a public HTTPS Studio URL. Open it from Telegram to check member-specific data, form submissions or checkout.',
        screen: 'mini-studio',
      },
    ],
  },
  {
    id: 'deploy',
    title: 'Deploy & maintain',
    intro: 'Host the dashboard, Telegram webviews and API together with persistent storage.',
    sections: [
      {
        title: 'Prepare production',
        text: 'Set ADMIN_MASTER_KEY and JWT_SECRET to strong unique values. Set APP_URL to the public HTTPS origin. The Compose service exposes port 3000 to the container network. Point your reverse proxy there or enable the documented host port mapping. Keep the named data volume and run one replica.',
        code: 'docker compose up -d --build',
      },
      {
        title: 'Check the installation',
        text: 'Check /api/health and open the dashboard through the public domain. In Coolify, set the service domain for port 3000, supply the environment values and keep the persistent volume. Review active sessions from Security.',
        screen: 'security',
      },
      {
        title: 'Upgrade and restore',
        text: 'Before upgrading, back up the SQLite database and data volume. Deploy the new release with the same volume and secrets. Startup applies pending migrations. To roll back, stop Studio and restore the previous image together with its matching database and data volume.',
      },
      {
        title: 'Monitor activity',
        text: 'Use the bot dashboard to inspect audience activity and runtime health. Configure an alert chat for connection failures and recoveries. The metrics endpoint accepts the configured bearer token or an authenticated operator session.',
        screen: 'dashboard',
      },
    ],
  },
  {
    id: 'access',
    title: 'Operator access',
    intro: 'Work from a private management bot or connect an authorized machine client.',
    sections: [
      {
        title: 'Launch from Telegram',
        text: 'Set ADMIN_CLIENT_BOT_TOKEN to a dedicated management bot token, ADMIN_CLIENT_USER_IDS to allowed numeric IDs, and APP_URL to the HTTPS Studio URL. Open a private chat with the management bot and send /start.',
        screen: 'operator',
      },
      {
        title: 'Connect a machine client',
        text: 'Configure independent STUDIO_AGENT_READ_TOKEN and STUDIO_AGENT_WRITE_TOKEN values of at least 32 characters. Send the chosen token in X-Studio-Agent-Token over HTTPS. A read client can list bots, module states and templates. Remove its configured token to revoke access.',
      },
      {
        title: 'Manage group data',
        text: 'Choose AI target groups and configure member memory separately for each community. Members can inspect stored facts with /me in private and remove stored context with /forget. Back up the data volume alongside SQLite to retain saved AI conversations and games.',
      },
    ],
  },
];
