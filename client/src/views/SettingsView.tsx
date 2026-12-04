import { useEffect, useState, type FormEvent } from 'react';
import type { ProviderId, ProviderSettings } from '../../../shared/types';
import type { ProviderPreset } from '../../../shared/providers';
import { api, errorMessage } from '../api';
import { Progress } from '../components/Progress';

export function SettingsView() {
  const [presets, setPresets] = useState<Record<ProviderId, ProviderPreset> | null>(null);
  const [settings, setSettings] = useState<ProviderSettings | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [nimModels, setNimModels] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .settings()
      .then(({ settings: loaded, presets: loadedPresets }) => {
        setSettings(loaded);
        setPresets(loadedPresets);
        // A saved NIM key means we can load the model list straight away.
        if (loaded.provider === 'nim' && loaded.apiKeySet) {
          api
            .testSettings()
            .then((result) => {
              if (result.ok && result.models) setNimModels(result.models);
            })
            .catch(() => undefined);
        }
      })
      .catch((err: unknown) => setError(errorMessage(err)));
  }, []);

  if (!settings || !presets) {
    return <section>{error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>}</section>;
  }

  // Switching provider fills in that provider's default URL and model; both stay editable.
  const changeProvider = (provider: ProviderId) => {
    setSettings({
      ...settings,
      provider,
      baseUrl: presets[provider].baseUrl,
      model: presets[provider].model,
    });
    setNimModels(null);
    setMessage(null);
  };

  const run = async (action: () => Promise<string | void>, label: string) => {
    setBusy(true);
    setBusyLabel(label);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      if (result) setMessage(result);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      setBusyLabel(null);
    }
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const saved = await api.saveSettings({
        provider: settings.provider,
        baseUrl: settings.baseUrl,
        model: settings.model,
        reviewModel: settings.reviewModel,
        apiKey: apiKey || undefined,
      });
      setSettings(saved);
      setApiKey('');
      return 'Settings saved.';
    }, 'Saving settings…');
  };

  // Uses the URL and key currently typed in the form, so the list loads before saving.
  const test = () =>
    void run(async () => {
      const result = await api.testSettings({
        baseUrl: settings.baseUrl,
        apiKey: apiKey || undefined,
      });
      if (!result.ok || !result.models) throw new Error(result.error ?? 'Connection failed');
      const models = result.models;
      setNimModels(models);
      if (!models.includes(settings.model)) {
        setSettings({ ...settings, model: models[0] ?? settings.model });
      }
      return `Connected. ${models.length} model(s) available.`;
    }, 'Contacting the provider and loading its model list…');

  return (
    <section className="narrow">      <h2>AI provider</h2>
      <p className="muted">
        Use a local OpenAI-compatible server, or NVIDIA NIM with your API key. Both use the same chat API.
      </p>
      <form onSubmit={save} className="panel stack">
        <label>
          Provider
          <select value={settings.provider} onChange={(e) => changeProvider(e.target.value as ProviderId)}>
            {(Object.keys(presets) as ProviderId[]).map((id) => (
              <option key={id} value={id}>
                {presets[id].label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Base URL
          <input
            type="url"
            value={settings.baseUrl}
            onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
            required
          />
        </label>
        {presets[settings.provider].needsApiKey && (
          <label>
            API key
            <input
              type="password"
              autoComplete="off"
              placeholder={settings.apiKeySet ? 'Saved; leave blank to keep' : 'nvapi-…'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </label>
        )}
        {nimModels && settings.provider === 'nim' ? (
          <label>
            Model
            <select
              value={settings.model}
              onChange={(e) => setSettings({ ...settings, model: e.target.value })}
              required
            >
              {nimModels.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label>
            Model
            <input
              value={settings.model}
              onChange={(e) => setSettings({ ...settings, model: e.target.value })}
              required
            />
            {settings.provider === 'nim' && (
              <span className="muted">Enter your API key and click Test connection to load the model list.</span>
            )}
          </label>
        )}
        <label>
          Review model (optional)
          <input
            list="review-models"
            value={settings.reviewModel}
            placeholder="Leave blank to reuse the model above"
            onChange={(e) => setSettings({ ...settings, reviewModel: e.target.value })}
          />
          <datalist id="review-models">
            {nimModels?.map((id) => (
              <option key={id} value={id} />
            ))}
          </datalist>
          <span className="muted">
            Checks every draft before it is saved. A different model catches more errors than the one that wrote them.
          </span>
        </label>
        <div className="row">
          <button type="submit" disabled={busy}>
            Save
          </button>
          <button type="button" className="ghost" onClick={test} disabled={busy}>
            Test connection
          </button>
        </div>
        {busy && busyLabel && <Progress label={busyLabel} />}
        {message && <p className="success">{message}</p>}
        {error && <p className="error">{error}</p>}
      </form>
    </section>
  );
}
