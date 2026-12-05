"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Save, Plug } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import type { LLMSettings, ProviderId, ProviderPreset } from "@/lib/llm-providers";

type Message = { text: string; type: "success" | "error" };

export default function LLMConfigPage() {
  const router = useRouter();
  const [presets, setPresets] = useState<Record<ProviderId, ProviderPreset> | null>(null);
  const [settings, setSettings] = useState<LLMSettings | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [message, setMessage] = useState<Message | null>(null);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    try {
      const res = await fetch("/api/llm-config");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load settings");
      setSettings(data.settings);
      setPresets(data.presets);
      // A saved NIM key means the model list can load straight away.
      if (data.settings.provider === "nim" && data.settings.apiKeySet) {
        testConnection(data.settings.baseUrl, undefined, true);
      }
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to load settings", type: "error" });
    }
  }

  // Switching provider fills in that provider's default URL and model; both stay editable.
  function changeProvider(provider: ProviderId) {
    if (!settings || !presets) return;
    setSettings({ ...settings, provider, baseUrl: presets[provider].baseUrl, model: presets[provider].model });
    setModels(null);
    setMessage(null);
  }

  async function run(label: string, action: () => Promise<string | void>) {
    setBusy(true);
    setBusyLabel(label);
    setMessage(null);
    try {
      const result = await action();
      if (result) setMessage({ text: result, type: "success" });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Something went wrong", type: "error" });
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    run("Saving settings…", async () => {
      const res = await fetch("/api/llm-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: settings.provider,
          baseUrl: settings.baseUrl,
          model: settings.model,
          reviewModel: settings.reviewModel,
          apiKey: apiKey || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      setSettings(data.settings);
      setApiKey("");
      return "Settings saved.";
    });
  }

  // Uses the URL and key currently typed in the form, so the list loads before saving.
  function testConnection(baseUrl: string, draftKey?: string, quiet = false) {
    run("Contacting the provider and loading its model list…", async () => {
      const res = await fetch("/api/llm-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, apiKey: draftKey || undefined }),
      });
      const result = await res.json();
      if (!result.ok || !result.models) throw new Error(result.error ?? "Connection failed");
      const list: string[] = result.models;
      setModels(list);
      setSettings((prev) =>
        prev && !list.includes(prev.model) ? { ...prev, model: list[0] ?? prev.model } : prev
      );
      return quiet ? undefined : `Connected. ${list.length} model(s) available.`;
    });
  }

  const inputClass =
    "w-full pl-4 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none";

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🧠</span>
              <span className="font-bold text-xl text-gray-900">MindVault Admin</span>
            </div>
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <button
                onClick={() => router.push("/admin")}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-indigo-600"
              >
                ← Back to Admin
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">AI Provider</h1>
          <p className="text-gray-600 mt-1">
            Use a local OpenAI-compatible server, or NVIDIA NIM with your API key. Both use the same chat API.
          </p>
        </div>

        {message && (
          <div
            className={cn(
              "rounded-xl p-4 mb-6 text-sm font-medium",
              message.type === "success"
                ? "bg-green-50 border border-green-100 text-green-700"
                : "bg-red-50 border border-red-100 text-red-700"
            )}
          >
            {message.text}
          </div>
        )}

        {!settings || !presets ? (
          <p className="text-gray-500">Loading…</p>
        ) : (
          <form onSubmit={save} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Provider</label>
              <select
                value={settings.provider}
                onChange={(e) => changeProvider(e.target.value as ProviderId)}
                className={inputClass}
              >
                {(Object.keys(presets) as ProviderId[]).map((id) => (
                  <option key={id} value={id}>
                    {presets[id].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Base URL</label>
              <input
                type="url"
                value={settings.baseUrl}
                onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
                required
                className={inputClass}
              />
            </div>

            {presets[settings.provider].needsApiKey && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">API key</label>
                <input
                  type="password"
                  autoComplete="off"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={settings.apiKeySet ? "Saved; leave blank to keep" : "nvapi-…"}
                  className={inputClass}
                />
                <p className="text-xs text-gray-500 mt-1">
                  Encrypted before it is stored. If NVIDIA_API_KEY is set on the server, it is used when no key is saved here.
                </p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Model</label>
              {models && settings.provider === "nim" ? (
                <select
                  value={settings.model}
                  onChange={(e) => setSettings({ ...settings, model: e.target.value })}
                  required
                  className={inputClass}
                >
                  {models.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={settings.model}
                  onChange={(e) => setSettings({ ...settings, model: e.target.value })}
                  required
                  className={inputClass}
                />
              )}
              {settings.provider === "nim" && !models && (
                <p className="text-xs text-gray-500 mt-1">Enter your API key and click Test connection to load the model list.</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Review model (optional)</label>
              {models && settings.provider === "nim" ? (
                <select
                  value={settings.reviewModel}
                  onChange={(e) => setSettings({ ...settings, reviewModel: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Same as model above</option>
                  {models.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={settings.reviewModel}
                  onChange={(e) => setSettings({ ...settings, reviewModel: e.target.value })}
                  placeholder="Leave blank to reuse the model above"
                  className={inputClass}
                />
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-70"
              >
                {busy && busyLabel.startsWith("Saving") ? "Saving…" : "Save"}
                <Save className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => testConnection(settings.baseUrl, apiKey)}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-indigo-600 border border-indigo-200 hover:bg-indigo-50 disabled:opacity-70"
              >
                {busy && !busyLabel.startsWith("Saving") ? "Testing…" : "Test connection"}
                <Plug className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
