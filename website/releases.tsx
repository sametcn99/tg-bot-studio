import { lazy, Suspense, useEffect, useState } from 'react';

export interface PublishedRelease {
  id: number;
  name: string | null;
  tag_name: string;
  body: string | null;
  published_at: string;
  prerelease: boolean;
}

type ReleaseFeed = PublishedRelease[] | 'loading' | 'unavailable';

const Markdown = lazy(() => import('react-markdown'));
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
const releaseList = '#releases';
const titleOf = (release: PublishedRelease) => release.name || release.tag_name;
const releaseLink = (release: PublishedRelease) =>
  releaseList + '/' + encodeURIComponent(release.tag_name);
const archiveLink = (page: number) => (page === 1 ? releaseList : releaseList + '?page=' + page);

let releaseRequest: Promise<PublishedRelease[]> | undefined;

function loadReleases() {
  releaseRequest ??= fetch(import.meta.env.BASE_URL + 'releases.json', { cache: 'no-cache' })
    .then(async (response) => {
      if (!response.ok) throw new Error('Could not load the published release list');
      const releases = (await response.json()) as PublishedRelease[];
      if (!Array.isArray(releases)) throw new Error('Invalid published release list');
      return releases;
    })
    .catch((error) => {
      releaseRequest = undefined;
      throw error;
    });
  return releaseRequest;
}

function useReleaseFeed() {
  const [feed, setFeed] = useState<ReleaseFeed>('loading');
  useEffect(() => {
    let active = true;
    void loadReleases().then(
      (releases) => {
        if (active) setFeed(releases);
      },
      () => {
        if (active) setFeed('unavailable');
      },
    );
    return () => {
      active = false;
    };
  }, []);
  return feed;
}

function releaseSummary(body: string | null) {
  return body
    ?.split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith('#') && !line.startsWith('<!--'))
    ?.replace(/^(?:[-*+] |\d+\. )/, '')
    .replaceAll('`', '');
}

function ReleaseDate({ release }: { release: PublishedRelease }) {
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
  const feed = useReleaseFeed();
  const recent = Array.isArray(feed) ? feed.slice(0, 3) : [];

  return (
    <aside className="releases" aria-label="Recent releases">
      <strong>
        <a href={releaseList}>Recent releases</a>
      </strong>
      {feed === 'loading' ? (
        <p role="status">Loading releases…</p>
      ) : feed === 'unavailable' ? (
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
  const feed = useReleaseFeed();
  const pageSize = 12;
  const end = page * pageSize;
  const releases = Array.isArray(feed) ? feed.slice(end - pageSize, end) : [];
  const hasNext = Array.isArray(feed) && feed.length > end;

  return (
    <section className="inside release-archive">
      <h1>Studio releases</h1>
      {feed === 'loading' ? (
        <p role="status">Loading releases…</p>
      ) : feed === 'unavailable' ? (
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
          {(page > 1 || hasNext) && (
            <nav className="release-pagination" aria-label="Release archive pages">
              {page > 1 && <a href={archiveLink(page - 1)}>← Newer releases</a>}
              {hasNext && <a href={archiveLink(page + 1)}>Older releases →</a>}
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
  const feed = useReleaseFeed();
  const release = Array.isArray(feed)
    ? feed.find((release) => release.tag_name === tag)
    : undefined;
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
        {feed === 'loading' && <p role="status">Loading release…</p>}
        {Array.isArray(feed) && !release && <p role="status">Release not found.</p>}
        {feed === 'unavailable' && <ReleaseUnavailable repo={repo} />}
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
