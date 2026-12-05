## Dokploy

1. Create a **Docker Compose** service in your project and connect the Studio Git repository or a deployment fork. Set the Compose path to `docker-compose.yml` from the repository root. Choose Docker Compose as the deploy type so the checked-in `build:` instruction is used.
2. In the service's environment editor, set `ADMIN_MASTER_KEY`, `JWT_SECRET`, `APP_URL=https://studio.example.com`, `CORS_ORIGINS=https://studio.example.com` and `TRUST_PROXY=1`. Keep the data mount at `/app/data`.
3. Under **Domains**, create the HTTPS route for service `studio` with container port `3000`. Point the hostname's DNS at the Dokploy server. Leave published host ports empty.
4. Deploy and check the runtime logs, `/api/health` and the Telegram bot status. In a Git-backed deployment, update the branch or release revision and deploy the same service again after taking a backup. Preserve the existing volume when stopping or redeploying.

[Dokploy Compose guide](https://docs.dokploy.com/docs/core/docker-compose) · [Dokploy Compose domains](https://docs.dokploy.com/docs/core/docker-compose/domains)

## Portainer on Docker Standalone

Build the image on the Docker engine managed by Portainer. This recipe uses a local image. If your build host is elsewhere, push to your own registry and use that image reference in the stack. Choose a stable tag from the [release archive](#releases).

```bash
git clone https://github.com/sametcn99/tg-bot-studio.git
cd tg-bot-studio
git switch --detach v1.0.5
docker build -t tg-bot-studio:v1.0.5 .
```

1. In Portainer, select the **Docker Standalone** environment that has the image. Open **Stacks**, add a stack and use the web editor.
2. Paste the definition below. Set the interpolated values in the stack's environment-variable editor. Add other [runtime variables](#guide/deploy/configuration) to both the Compose environment list and the stack editor when needed.
3. Deploy the stack. Use a reverse proxy on the host with the loopback port shown here, or use a shared Docker network and remove the port mapping. Point the public URL at your [HTTPS proxy](#guide/deploy/proxy).
4. Check service health and traffic. When updating, build the new image under its new version tag and edit the stack's `image` field. Keep the stack and data volume, then redeploy. Back up first and verify the new revision in **Containers**.

```yaml
services:
  studio:
    image: tg-bot-studio:v1.0.5
    restart: unless-stopped
    ports:
      - '127.0.0.1:3000:3000'
    environment:
      ADMIN_MASTER_KEY: ${ADMIN_MASTER_KEY:?set the master key}
      JWT_SECRET: ${JWT_SECRET:?set the JWT secret}
      APP_URL: ${APP_URL:?set the public URL}
      CORS_ORIGINS: ${CORS_ORIGINS:-https://studio.example.com}
      TRUST_PROXY: '1'
    volumes:
      - studio_data:/app/data

volumes:
  studio_data:
    name: tg_bot_studio_data
```

The image already sets the default production mode, port, storage paths, migration command and health check. The fixed volume name lets you reuse an existing Studio installation on this engine. Stop its former stack before adopting that volume.

[Portainer stacks guide](https://docs.portainer.io/user/docker/stacks/add)
