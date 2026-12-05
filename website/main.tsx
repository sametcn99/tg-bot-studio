import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

import { groups, screens, type Screen } from './catalog';
import { guides } from './guides';
import {
  DocsNav,
  ModuleIndex,
  ModulePage,
  hasModuleGuide,
  moduleHref,
  moduleTitle,
} from './module-reference';
import changelog from '../CHANGELOG.md?raw';
import './style.css';

const repo = 'https://github.com/sametcn99/tg-bot-studio';
const img = (id: string) => import.meta.env.BASE_URL + 'screens/' + id + '.jpg';
const screenLink = (id: string) => '#screen/' + id;
const getRoute = () => location.hash.slice(1) || 'home';

function Header({ route }: { route: string }) {
  const [dark, setDark] = useState(() => localStorage.getItem('guide-theme') === 'dark');
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('guide-theme', dark ? 'dark' : 'light');
  }, [dark]);
  return (
    <header className="mast">
      <nav aria-label="Primary">
        {[
          ['home', 'Home'],
          ['guide/start', 'Docs'],
          ['screens', 'Screens'],
        ].map(([to, label]) => (
          <a
            key={to}
            aria-current={
              (
                to === 'guide/start'
                  ? route.startsWith('guide/') ||
                    route === 'modules' ||
                    route.startsWith('modules/')
                  : to === 'screens'
                    ? route === 'screens' || route.startsWith('screen/')
                    : route === to
              )
                ? 'page'
                : undefined
            }
            href={'#' + to}
          >
            {label}
          </a>
        ))}
        <a className="repo" href={repo}>
          GitHub ↗
        </a>
        <button
          aria-label={dark ? 'Use light theme' : 'Use dark theme'}
          title={dark ? 'Use light theme' : 'Use dark theme'}
          onClick={() => setDark(!dark)}
        >
          {dark ? '☀' : '☾'}
        </button>
      </nav>
    </header>
  );
}
function Devices({ kind, ids }: { kind: string; ids: string[] }) {
  return (
    <div className={'devices ' + kind} aria-hidden="true">
      {ids.map((id) => (
        <div className="device" key={id}>
          <img alt="" src={img(id)} />
        </div>
      ))}
    </div>
  );
}
function Releases() {
  return (
    <aside className="releases">
      <strong>
        <a href={repo + '/releases'}>Recent releases</a>
      </strong>
      {Array.from(changelog.matchAll(/^## (\d+\.\d+\.\d+)\s*\n+- ([^\n]+)/gm))
        .slice(0, 3)
        .map(([, version, title]) => (
          <a key={version} href={repo + '/blob/master/CHANGELOG.md#' + version.replaceAll('.', '')}>
            <b>Version {version}</b>
            <span>{title.split('. ')[0]}</span>
          </a>
        ))}
    </aside>
  );
}
function Home() {
  return (
    <>
      <section className="intro">
        <Releases />
        <div className="identity">
          <img src={import.meta.env.BASE_URL + 'telegram.png'} alt="" width="128" height="128" />
          <h1>Telegram Bot Studio</h1>
          <p>Self-hosted bot and Mini App management</p>
        </div>
      </section>
      <div className="platforms">
        <a href={screenLink('app-profile')}>
          <Devices kind="phones" ids={['app-spin', 'app-profile']} />
          <span>
            <i className="mobile-icon" aria-hidden="true" />
            Member <b>Mini Apps</b>
          </span>
        </a>
        <a href={screenLink('operator')}>
          <Devices kind="tablet" ids={['flow-canvas', 'operator']} />
          <span>
            <i className="mobile-icon" aria-hidden="true" />
            Studio for <b>operators</b>
          </span>
        </a>
      </div>
      <a className="desktop-link" href={screenLink('dashboard')}>
        <Devices kind="desktops" ids={['dashboard', 'flows']} />
        <span>
          Studio for <b>desktop browsers</b>
        </span>
      </a>
      <section className="home-docs">
        <h2>
          <a href="#guide/start">Documentation</a>
        </h2>
        <div className="article-grid">
          {guides.map((g) => (
            <a href={'#guide/' + g.id} key={g.id}>
              <strong>{g.title}</strong>
              <p>{g.intro}</p>
            </a>
          ))}
          <a href="#modules">
            <strong>Module reference</strong>
            <p>Browse all module guides, settings and examples.</p>
          </a>
        </div>
      </section>
      <section className="home-docs">
        <h2>
          <a href="#screens">Inside the Studio</a>
        </h2>
        <div className="featured">
          {['fleet', 'flow-canvas', 'mini-shop'].map((id) => (
            <Card key={id} screen={screens.find((s) => s.id === id)!} />
          ))}
        </div>
        <a className="more" href="#screens">
          Browse all {screens.length} screens ›
        </a>
      </section>
    </>
  );
}
function Card({ screen }: { screen: Screen }) {
  return (
    <a className={'card ' + (screen.mobile ? 'phone' : '')} href={screenLink(screen.id)}>
      <div className="thumb">
        <img
          src={import.meta.env.BASE_URL + 'screens/preview/' + screen.id + '.webp'}
          alt=""
          loading="lazy"
        />
      </div>
      <div className="card-meta">{groups[screen.group]}</div>
      <div className="card-title">
        {screen.title}
        <span>↗</span>
      </div>
    </a>
  );
}
function Index() {
  const [query, setQuery] = useState<string>(() => history.state?.screenQuery ?? '');
  const [group, setGroup] = useState<string>(() => history.state?.screenGroup ?? 'all');
  useEffect(() => {
    history.replaceState({ ...history.state, screenQuery: query, screenGroup: group }, '');
  }, [query, group]);
  const filtered = screens.filter(
    (s) =>
      (group === 'all' || s.group === group) &&
      (s.title + ' ' + s.description + ' ' + groups[s.group])
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className="inside">
      <a className="back" href="#home">
        ← Overview
      </a>
      <h1>Screen gallery</h1>
      <p className="lede">
        Explore the Studio with a fictional workshop community. Open a screen for its full capture
        and operating notes.
      </p>
      <div className="filters">
        <label>
          Find a screen
          <input
            type="search"
            placeholder="Search by feature or task"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          Collection
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="all">All collections</option>
            {Object.entries(groups).map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="count" role="status">
        {filtered.length} {filtered.length === 1 ? 'screen' : 'screens'}
      </p>
      <div className="featured">
        {filtered.map((screen) => (
          <Card key={screen.id} screen={screen} />
        ))}
      </div>
      {!filtered.length && (
        <p>
          No screens match this search.{' '}
          <button
            onClick={() => {
              setGroup('all');
              setQuery('');
            }}
          >
            Clear filters
          </button>
        </p>
      )}
    </section>
  );
}
function Guide({ id }: { id: string }) {
  const guide = guides.find((g) => g.id === id);
  if (!guide) return <Missing />;
  return (
    <section className="inside">
      <a className="back" href="#home">
        ← Overview
      </a>
      <div className="columns">
        <DocsNav current={id} />
        <article>
          <h1>{guide.title}</h1>
          <p className="lede">{guide.intro}</p>
          {guide.sections.map((s, i) => (
            <section className="step" key={s.title}>
              <small>Step {i + 1}</small>
              <h2>{s.title}</h2>
              <p>{s.text}</p>
              {'code' in s && (
                <pre>
                  <code>{s.code}</code>
                </pre>
              )}
              {'screen' in s && s.screen && (
                <a className="text-link" href={screenLink(s.screen)}>
                  See the screen ↗
                </a>
              )}
            </section>
          ))}
        </article>
      </div>
    </section>
  );
}
function Detail({ s }: { s: Screen }) {
  const group = screens.filter((x) => x.group === s.group);
  const next = group[(group.indexOf(s) + 1) % group.length];
  return (
    <section className="inside">
      <a className="back" href="#screens">
        ← Screen index
      </a>
      <div className="eyebrow">{groups[s.group]}</div>
      <h1>{s.title}</h1>
      <p className="lede">{s.description}</p>
      <figure className={'capture ' + (s.mobile ? 'portrait' : '')}>
        <a
          href={img(s.id)}
          target="_blank"
          rel="noreferrer"
          aria-label={'Open full-size image of ' + s.title}
        >
          <img src={img(s.id)} alt={s.title + ' with fictional Atlas Workshop data'} />
        </a>
        <figcaption>
          English interface · Sample workspace
          <a href={img(s.id)} target="_blank" rel="noreferrer">
            Full resolution ↗
          </a>
        </figcaption>
      </figure>
      {hasModuleGuide(s.id === 'mini-studio' ? 'mini-apps' : s.id) && (
        <p>
          <a href={moduleHref(s.id === 'mini-studio' ? 'mini-apps' : s.id)}>
            Read the module guide →
          </a>
        </p>
      )}
      <a className="text-link" href={screenLink(next.id)}>
        Next in {groups[s.group]} · {next.title} →
      </a>
    </section>
  );
}
function Missing() {
  return (
    <section className="inside">
      <h1>Page not found.</h1>
      <a href="#screens">Browse the screen index →</a>
    </section>
  );
}
function App() {
  const [route, setRoute] = useState(getRoute);
  useEffect(() => {
    const update = () => setRoute(getRoute());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  const [kind, id] = route.split('/');
  const screen = screens.find((s) => s.id === id);
  useEffect(() => {
    const titles: Record<string, string | undefined> = {
      home: 'Home',
      screens: 'Screen gallery',
      screen: screen?.title,
      guide: guides.find((guide) => guide.id === id)?.title,
      modules: id ? moduleTitle(id) : 'Module reference',
    };
    document.title = (titles[kind] ?? 'Page not found') + ' · Telegram Bot Studio';
    window.scrollTo(0, 0);
  }, [route, kind, id, screen]);
  return (
    <>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <Header route={route} />
      <main id="content" tabIndex={-1}>
        {kind === 'home' ? (
          <Home />
        ) : kind === 'screens' ? (
          <Index />
        ) : kind === 'guide' ? (
          <Guide id={id} />
        ) : kind === 'modules' ? (
          id ? (
            <ModulePage moduleKey={id} />
          ) : (
            <ModuleIndex />
          )
        ) : kind === 'screen' && screen ? (
          <Detail s={screen} />
        ) : (
          <Missing />
        )}
      </main>
      <footer>
        <div>
          <strong>Telegram Bot Studio</strong>
          <p>
            An unofficial, independent open-source project for managing Telegram bots and Mini Apps.
          </p>
        </div>
        <div>
          <strong>Documentation</strong>
          <a href="#guide/start">Getting started</a>
          <a href="#guide/deploy">Deployment</a>
          <a href="#modules">Module reference</a>
        </div>
        <div>
          <strong>Application</strong>
          <a href="#screens">Screen gallery</a>
          <a href="#guide/access">Operator access</a>
        </div>
        <div>
          <strong>Project</strong>
          <a href={repo}>GitHub</a>
          <a href={repo + '/releases'}>Releases</a>
        </div>
      </footer>
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
