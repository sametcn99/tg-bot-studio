import type { PublishedRelease } from '../website/releases';

const request = Bun.spawn(
  ['gh', 'api', '--paginate', '--slurp', 'repos/{owner}/{repo}/releases?per_page=100'],
  { stdout: 'pipe', stderr: 'inherit' },
);
const [output, status] = await Promise.all([new Response(request.stdout).text(), request.exited]);
if (status !== 0) throw new Error('Could not fetch GitHub releases');

const pages = JSON.parse(output) as Array<Array<PublishedRelease & { draft: boolean }>>;
const releases = pages
  .flat()
  .filter((release) => !release.draft && Number.isFinite(Date.parse(release.published_at)))
  .sort((first, second) => Date.parse(second.published_at) - Date.parse(first.published_at))
  .map(({ id, name, tag_name, body, published_at, prerelease }) => ({
    id,
    name,
    tag_name,
    body,
    published_at,
    prerelease,
  }));

await Bun.write(
  new URL('../website/public/releases.json', import.meta.url),
  JSON.stringify(releases),
);
console.log(`Synced ${releases.length} published releases for GitHub Pages`);
