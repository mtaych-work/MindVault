import { useState } from 'react';
import { FeedView } from './views/FeedView';
import { SettingsView } from './views/SettingsView';
import { StashesView } from './views/StashesView';
import { StudioView } from './views/StudioView';

type Tab = 'feed' | 'stashes' | 'studio' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'feed', label: 'Feed' },
  { id: 'stashes', label: 'Stashes' },
  { id: 'studio', label: 'Content Studio' },
  { id: 'settings', label: 'AI settings' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('feed');

  return (
    <div className="app">
      <header className="topbar">
        <strong className="brand">Deepstash</strong>
        <nav>
          {TABS.map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? 'tab active' : 'tab'}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {tab === 'feed' && <FeedView />}
        {tab === 'stashes' && <StashesView />}
        {tab === 'studio' && <StudioView />}
        {tab === 'settings' && <SettingsView />}
      </main>
    </div>
  );
}
