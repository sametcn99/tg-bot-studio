import { lazy, Suspense, useEffect, useState } from 'react';

interface GitHubRelease {
  id: number;
  name: string | null;
  tag_name: string;
  body: string | null;
  published_at: string;
  draft: boolean;
  prerelease: boolean;
}

type RequestState<T> =
  | { status: 'loading' | 'unavailable' | 'not-found' }
  | { status: 'ready'; data: T; hasNext: boolean };

const Markdown = lazy(() => import('react-markdown'));
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
const releaseList = '#releases';
const titleOf = (release: GitHubRelease) => release.name || release.tag_name;
const releaseLink = (release: GitHubRelease) =>
  releaseList + '/' + encodeURIComponent(release.tag_name);
const archiveLink = (page: number) => (page === 1 ? releaseList : releaseList + '?page=' + page);

function useGitHubReleaseRequest<T>(repo: string, path: string) {
  const [requestState, setState] = useState<RequestState<T>>({ status: 'loading' });

  useEffect(() => {
    const request = new AbortController();
    const endpoint = 'https://api.github.com/repos' + new URL(repo).pathname + '/releases' + path;
    void fetch(endpoint, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-cache',
      signal: request.signal,
    })
      .then(async (response) => {
        if (response.status === 404) {
          if (!request.signal.aborted) setState({ status: 'not-found' });
          return;
        }
        if (!response.ok) throw new Error('GitHub Releases request failed');
        const data = (await response.json()) as T;
        const hasNext = response.headers.get('Link')?.includes('rel="next"') ?? false;
        if (!request.signal.aborted) setState({ status: 'ready', data, hasNext });
      })
      .catch(() => {
        if (!request.signal.aborted) setState({ status: 'unavailable' });
      });

    return () => request.abort();
  }, [repo, path]);

  return requestState;
}

function publishedReleases(releases: GitHubRelease[]) {
  return releases
    .filter((release) => !release.draft && Number.isFinite(Date.parse(release.published_at)))
    .sort((first, second) => Date.parse(second.published_at) - Date.parse(first.published_at));
}

function releaseSummary(body: string | null) {
  return body
    ?.split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith('#') && !line.startsWith('<!--'))
    ?.replace(/^(?:[-*+] |\d+\. )/, '')
    .replaceAll('`', '');
}

function ReleaseDate({ release }: { release: GitHubRelease }) {
  return (
    <time dateTime={release.published_at}>{dateFormat.format(new Date(release.published_at))}</time>
  );
}

function ReleaseUnavailable({ repo }: { repo: string }) {
  return (
    <p role="status">
      Could not load releases. <a href={repo + '/releases'}>View on GitHub</a>
    </p>
  );
}

export function Releases({ repo, currentTag }: { repo: string; currentTag?: string }) {
  const feed = useGitHubReleaseRequest<GitHubRelease[]>(repo, '?per_page=10');
  const recent = feed.status === 'ready' ? publishedReleases(feed.data).slice(0, 3) : [];

  return (
    <aside className="releases" aria-label="Recent releases">
      <strong>
        <a href={releaseList}>Recent releases</a>
      </strong>
      {feed.status === 'loading' ? (
        <p role="status">Loading releases…</p>
      ) : feed.status !== 'ready' ? (
        <ReleaseUnavailable repo={repo} />
      ) : recent.length === 0 ? (
        <p role="status">No releases have been published yet.</p>
      ) : (
        recent.map((release) => (
          <a
            className="release-entry"
            key={release.id}
            href={releaseLink(release)}
            aria-current={release.tag_name === currentTag ? 'page' : undefined}
          >
            <span className="release-meta">
              <b>{titleOf(release)}</b>
              <ReleaseDate release={release} />
            </span>
            <span className="release-summary">{releaseSummary(release.body)}</span>
          </a>
        ))
      )}
    </aside>
  );
}

export function ReleaseArchive({ repo, page }: { repo: string; page: number }) {
  const feed = useGitHubReleaseRequest<GitHubRelease[]>(repo, '?per_page=12&page=' + page);
  const releases = feed.status === 'ready' ? publishedReleases(feed.data) : [];

  return (
    <section className="inside release-archive">
      <h1>Studio releases</h1>
      {feed.status === 'loading' ? (
        <p role="status">Loading releases…</p>
      ) : feed.status !== 'ready' ? (
        <ReleaseUnavailable repo={repo} />
      ) : (
        <>
          {releases.length ? (
            <div className="release-archive-grid">
              {releases.map((release) => (
                <article className="release-card" key={release.id}>
                  <h2>
                    <a href={releaseLink(release)}>{titleOf(release)}</a>
                  </h2>
                  <p className="release-date">
                    <ReleaseDate release={release} />
                    {release.prerelease && ' · Pre-release'}
                  </p>
                  {release.body && <p>{releaseSummary(release.body)}</p>}
                </article>
              ))}
            </div>
          ) : (
            <p role="status">
              {page === 1 ? 'No releases have been published yet.' : 'No releases on this page.'}
            </p>
          )}
          {(page > 1 || feed.hasNext) && (
            <nav className="release-pagination" aria-label="Release archive pages">
              {page > 1 && <a href={archiveLink(page - 1)}>← Newer releases</a>}
              {feed.hasNext && <a href={archiveLink(page + 1)}>Older releases →</a>}
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function releaseContentUrl(value: string, githubRelease: string) {
  if (!URL.canParse(value, githubRelease)) return '';
  const url = new URL(value, githubRelease);
  return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : '';
}

export function ReleaseArticle({ repo, tag }: { repo: string; tag: string }) {
  const tagPath = encodeURIComponent(tag);
  const result = useGitHubReleaseRequest<GitHubRelease>(repo, '/tags/' + tagPath);
  const release = result.status === 'ready' ? result.data : undefined;
  const title = release ? titleOf(release) : tag;
  const githubRelease = repo + '/releases/tag/' + tagPath;

  useEffect(() => {
    if (release) document.title = title + ' · Telegram Bot Studio';
  }, [release, title]);

  return (
    <section className="inside release-article">
      <article>
        <a className="release-back" href={releaseList}>
          ‹ All releases
        </a>
        <h1>{title}</h1>
        {result.status === 'loading' && <p role="status">Loading release…</p>}
        {result.status === 'not-found' && <p role="status">Release not found.</p>}
        {result.status === 'unavailable' && <ReleaseUnavailable repo={repo} />}
        {release && (
          <>
            <p className="release-date">
              <ReleaseDate release={release} />
              {release.prerelease && ' · Pre-release'}
            </p>
            <div className="release-markdown">
              {release.body?.trim() ? (
                <Suspense fallback={<p role="status">Loading release notes…</p>}>
                  <Markdown
                    skipHtml
                    components={{ h1: ({ children }) => <h2>{children}</h2> }}
                    urlTransform={(url) => releaseContentUrl(url, githubRelease)}
                  >
                    {release.body}
                  </Markdown>
                </Suspense>
              ) : (
                <p>No release notes were provided.</p>
              )}
            </div>
            <a href={githubRelease}>View release on GitHub ↗</a>
          </>
        )}
      </article>
      <Releases repo={repo} currentTag={tag} />
    </section>
  );
}
