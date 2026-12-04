import type { TmaTranslate } from '../i18n';
import { useEffect, useState } from 'react';
import { tmaFetch } from '../api';
import rocket from './images/rating-rocket.webp';
import chest from './images/award-chest.webp';
type Row = { place: number; name: string; score: number; mine: boolean };
type Result = { rows: Row[]; me: Row | null; total: number | null };
export default function ProfileTops({
  slug,
  active,
  t,
}: {
  slug: string;
  active: boolean;
  t: TmaTranslate;
}) {
  const [mode, setMode] = useState('rating'),
    [days, setDays] = useState('30'),
    [limit, setLimit] = useState(50);
  const [result, setResult] = useState<Result>(),
    [error, setError] = useState(''),
    [retry, setRetry] = useState(0);
  const rating = mode === 'rating',
    period = rating ? days : '30';
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setResult(undefined);
    setError('');
    tmaFetch<Result>(
      '/api/tma/' + encodeURIComponent(slug) + '/tops?mode=' + mode + '&days=' + period,
      { signal: controller.signal },
    )
      .then((data) => {
        if (!controller.signal.aborted) setResult(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [slug, active, mode, period, retry]);
  const label =
    days === '7'
      ? t('standings.week', 'Last 7 days')
      : days === '30'
        ? t('standings.month', 'Last 30 days')
        : t('standings.year', 'Last 365 days');
  return (
    <>
      <h1>{t('memberProfile.standings', 'Chat standings')}</h1>
      <div className="gd-segment">
        {['rating', 'awards'].map((key) => (
          <button key={key} aria-pressed={key === mode} onClick={() => setMode(key)}>
            {key === 'rating'
              ? t('memberProfile.score', 'Social rating')
              : t('standings.achievements', 'Achievements')}
          </button>
        ))}
      </div>
      <div className="gd-hero">
        <div>
          <small>{t('standings.place', 'Your place')}</small>
          <strong>
            {result?.me
              ? '№ ' + result.me.place
              : result
                ? t('standings.unranked', 'Unranked')
                : '…'}
          </strong>
          {result &&
            (rating
              ? t('standings.points', '{period} · {score} points', {
                  period: label,
                  score: result.me?.score ?? 0,
                })
              : t('standings.awards', '{count} of {total} unlocked', {
                  count: result.me?.score ?? 0,
                  total: result.total ?? 0,
                }))}
        </div>
        <img src={rating ? rocket : chest} alt="" />
      </div>
      <div className="gd-filters">
        <select
          aria-label={t('standings.rows', 'Number of entries')}
          value={limit}
          onChange={(e) => setLimit(Number(e.target.value))}
        >
          {[10, 50, 100].map((n) => (
            <option key={n} value={n}>
              {t('standings.top', 'Top {count}', { count: n })}
            </option>
          ))}
        </select>
        {rating ? (
          <select
            aria-label={t('standings.period', 'Period')}
            value={days}
            onChange={(e) => setDays(e.target.value)}
          >
            <option value="7">{t('standings.week', 'Last 7 days')}</option>
            <option value="30">{t('standings.month', 'Last 30 days')}</option>
            <option value="365">{t('standings.year', 'Last 365 days')}</option>
          </select>
        ) : (
          <small>{t('standings.allTime', 'All time')}</small>
        )}
      </div>
      {error ? (
        <p role="alert">
          {error} <button onClick={() => setRetry((n) => n + 1)}>{t('app.retry', 'Retry')}</button>
        </p>
      ) : !result ? (
        <p role="status">{t('standings.loading', 'Loading standings…')}</p>
      ) : !result.rows.length ? (
        <p>{t('standings.empty', 'Nobody is ranked yet.')}</p>
      ) : (
        <ol className="gd-list">
          {result.rows.slice(0, limit).map((r) => (
            <li key={r.place} className={r.mine ? 'gd-mine' : ''}>
              <span className={'gd-place p' + r.place}>{r.place}</span>
              <b>
                {r.name}
                {r.mine ? t('standings.you', ' · you') : ''}
              </b>
              <strong>{r.score}</strong>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
