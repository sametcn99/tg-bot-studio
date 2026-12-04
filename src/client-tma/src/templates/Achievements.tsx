import type { TmaTranslate } from '../i18n';
import { useEffect, useState } from 'react';
import { tmaFetch } from '../api';
import { isInsideTelegram } from '../sdk/telegram';
import './profile.css';
type Entry = {
  kind: string;
  id: string;
  title: string;
  condition: string;
  description: string;
  threshold: number;
  value: number;
  unlocked: string | null;
  icon: string;
};
const groups: Record<string, string> = {
  rating: 'Social rating',
  messages: 'Conversation',
  comment: 'One comment',
  helpers: 'People who thanked you',
  helped: 'People you thanked',
  reactions: 'Reactions',
};
function Award({ item, t }: { item: Entry; t: TmaTranslate }) {
  const n = Math.min(item.value, item.threshold);
  return (
    <article className="gd-award">
      {item.icon ? <img src={item.icon} alt="" /> : <span aria-hidden="true">🏆</span>}
      <div>
        <b>
          {item.title.replace(/^\S+\s+/u, (match) =>
            /\p{Extended_Pictographic}/u.test(match) ? '' : match,
          )}
        </b>
        <p>{item.description || item.condition}</p>
        {item.unlocked ? (
          <small>{new Date(item.unlocked.replace(' ', 'T') + 'Z').toLocaleDateString()}</small>
        ) : (
          <div className="gd-track">
            <progress aria-label={item.condition} value={n} max={item.threshold} />
            <small>
              {n} / {item.threshold}
            </small>
          </div>
        )}
      </div>
      {item.unlocked && (
        <span className="gd-done" aria-label={t('achievements.unlocked', 'Unlocked')} role="img">
          ✓
        </span>
      )}
    </article>
  );
}
export default function Achievements({ slug, t }: { slug: string; t: TmaTranslate }) {
  const [items, setItems] = useState<Entry[]>(),
    [error, setError] = useState(''),
    [filter, setFilter] = useState('all');
  useEffect(() => {
    if (!isInsideTelegram()) return;
    const c = new AbortController();
    tmaFetch<Entry[]>('/api/tma/' + encodeURIComponent(slug) + '/achievements', {
      signal: c.signal,
    })
      .then(setItems)
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message);
      });
    return () => c.abort();
  }, [slug]);
  if (!isInsideTelegram()) return null;
  if (error) return <p role="alert">{error}</p>;
  if (!items) return <p>{t('achievements.loading', 'Loading achievements…')}</p>;
  if (!items.length)
    return <p>{t('achievements.unconfigured', 'No achievements are configured.')}</p>;
  const opened = items.filter((i) => i.unlocked).length;
  const closest = items
    .filter((i) => !i.unlocked)
    .sort((a, b) => b.value / b.threshold - a.value / a.threshold)[0];
  const visible = items.filter(
    (i) => filter === 'all' || (filter === 'unlocked') === Boolean(i.unlocked),
  );
  return (
    <div className="gd-collection">
      {closest && (
        <>
          <h2>{t('achievements.next', 'Next achievement')}</h2>
          <Award item={closest} t={t} />
        </>
      )}
      <div className="gd-total">
        <h2>{t('achievements.mine', 'My achievements')}</h2>
        <b>
          {opened} / {items.length}
        </b>
      </div>
      <progress
        aria-label={t('achievements.unlockedCount', 'Unlocked achievements')}
        value={opened}
        max={items.length}
      />
      <div className="gd-pills">
        {(['all', 'progress', 'unlocked'] as const).map((f) => (
          <button key={f} aria-pressed={f === filter} onClick={() => setFilter(f)}>
            {t(
              `achievements.filter.${f}`,
              { all: 'All', progress: 'In progress', unlocked: 'Unlocked' }[f],
            )}
          </button>
        ))}
      </div>
      {Object.entries(groups).map(([key, label]) => {
        const entries = visible.filter((i) => i.kind === key);
        return entries.length ? (
          <section key={key}>
            <h3>{t(`achievements.group.${key}`, label)}</h3>
            {entries.map((i) => (
              <Award key={i.id} item={i} t={t} />
            ))}
          </section>
        ) : null;
      })}
      {!visible.length && (
        <p>
          {filter === 'unlocked'
            ? t('achievements.noneUnlocked', 'No achievements unlocked yet.')
            : t('achievements.allUnlocked', 'All achievements unlocked.')}
        </p>
      )}
    </div>
  );
}
