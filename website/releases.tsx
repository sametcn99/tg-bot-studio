import { useEffect, useRef, useState } from 'react';

interface GitHubRelease {
  id: number;
  name: string | null;
  tag_name: string;
  body: string | null;
  published_at: string;
  draft: boolean;
  prerelease: boolean;
}

const dateFormat = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

function releaseSummary(body: string | null) {
  return body
    ?.split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith('#') && !line.startsWith('<!--'))
    ?.replace(/^(?:[-*+] |\d+\. )/, '')
    .replaceAll('`', '');
}

export function Releases({ repo }: { repo: string }) {
  const [feed, setFeed] = useState<GitHubRelease[] | 'loading' | 'unavailable'>('loading');
  const [selected, setSelected] = useState<GitHubRelease>();
  const dialog = useRef<HTMLDialogElement>(null);
  const releasePage = repo + '/releases';

  useEffect(() => {
    const request = new AbortController();
    const endpoint =
      'https://api.github.com/repos' + new URL(repo).pathname + '/releases?per_page=10';
    void fetch(endpoint, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-cache',
      signal: request.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('GitHub Releases request failed');
        const releases = (await response.json()) as GitHubRelease[];
        if (!request.signal.aborted) {
          setFeed(
            releases
              .filter(
                (release) => !release.draft && Number.isFinite(Date.parse(release.published_at)),
              )
              .sort(
                (first, second) => Date.parse(second.published_at) - Date.parse(first.published_at),
              )
              .slice(0, 3),
          );
        }
      })
      .catch(() => {
        if (!request.signal.aborted) setFeed('unavailable');
      });
    return () => request.abort();
  }, [repo]);

  return (
    <aside className="releases" aria-label="Recent releases">
      <strong>
        <a href={releasePage}>Recent releases</a>
      </strong>
      {feed === 'loading' ? (
        <p role="status">Loading releases…</p>
      ) : feed === 'unavailable' ? (
        <p role="status">
          Could not load releases. <a href={releasePage}>View on GitHub</a>
        </p>
      ) : feed.length === 0 ? (
        <p role="status">No releases have been published yet.</p>
      ) : (
        feed.map((release) => (
          <button
            className="release-entry"
            type="button"
            key={release.id}
            aria-haspopup="dialog"
            onClick={() => {
              setSelected(release);
              dialog.current?.showModal();
            }}
          >
            <span className="release-meta">
              <b>{release.name || release.tag_name}</b>
              <time dateTime={release.published_at}>
                {dateFormat.format(new Date(release.published_at))}
              </time>
            </span>
            <span className="release-summary">{releaseSummary(release.body)}</span>
          </button>
        ))
      )}
      <dialog
        className="release-notes"
        ref={dialog}
        aria-label="Release notes"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <header>
          <h2>{selected?.name || selected?.tag_name}</h2>
          <button
            type="button"
            aria-label="Close release notes"
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </header>
        {selected && (
          <div className="release-body">
            <p className="release-date">
              <time dateTime={selected.published_at}>
                {dateFormat.format(new Date(selected.published_at))}
              </time>
              {selected.prerelease && ' · Pre-release'}
            </p>
            <p className="release-text">
              {selected.body?.trim() || 'No release notes were provided.'}
            </p>
            <a href={releasePage + '/tag/' + encodeURIComponent(selected.tag_name)}>
              View release on GitHub ↗
            </a>
          </div>
        )}
      </dialog>
    </aside>
  );
}
