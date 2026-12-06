"use client";

import { useState, useEffect, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, Plug, CheckCircle2, CircleAlert } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import MindVaultBrand from "@/components/MindVaultBrand";
import type { LLMSettings, ProviderId, ProviderPreset } from "@/lib/llm-providers";

type Message = { text: string; type: "success" | "error" };
type ModelCheck = { purpose: "generation" | "review"; model: string; ok: boolean; message: string };
type ScanAttempt = { model: string; ok: boolean; message: string };

export default function LLMConfigPage() {
  const router = useRouter();
  const [presets, setPresets] = useState<Record<ProviderId, ProviderPreset> | null>(null);
  const [settings, setSettings] = useState<LLMSettings | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<string[] | null>(null);
  const [modelChecks, setModelChecks] = useState<ModelCheck[] | null>(null);
  const [scanAttempts, setScanAttempts] = useState<ScanAttempt[] | null>(null);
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
        testConnection(data.settings, undefined, true, true);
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
    setModelChecks(null);
    setScanAttempts(null);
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
  function testConnection(
    draft: Pick<LLMSettings, "provider" | "baseUrl" | "model" | "reviewModel">,
    draftKey?: string,
    quiet = false,
    listOnly = false,
  ) {
    setModelChecks(null);
    setScanAttempts(null);
    run(listOnly ? "Loading the provider model list…" : "Testing both selected models…", async () => {
      const res = await fetch("/api/llm-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, apiKey: draftKey || undefined, listOnly }),
      });
      const result = await res.json();
      if (!result.models && !result.ok) throw new Error(result.error ?? "Connection failed");
      const list: string[] = result.models ?? [];
      setModels(list);
      if (listOnly) return quiet ? undefined : `Connected. ${list.length} model(s) available.`;

      const checks: ModelCheck[] = result.checks ?? [];
      setModelChecks(checks);
      if (!result.ok) {
        const failures = checks.filter((check) => !check.ok).map((check) => `${check.purpose === "generation" ? "Generation" : "Review"} model “${check.model}”: ${check.message}`);
        throw new Error(failures.length ? `Please choose a usable model. ${failures.join(" ")}` : result.error ?? "Model test failed.");
      }
      return `Both selected models are ready. ${list.length} model(s) available.`;
    });
  }

  function findWorkingModel() {
    if (!settings) return;
    setModelChecks(null);
    setScanAttempts(null);
    run("Checking available models…", async () => {
      const res = await fetch("/api/llm-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settings, apiKey: apiKey || undefined, scanModels: true }),
      });
      const result = await res.json();
      setModels(result.models ?? []);
      setScanAttempts(result.attempts ?? []);
      if (!result.ok || !result.workingModel) throw new Error(result.error ?? "No usable model was found.");
      setSettings((current) => current ? { ...current, model: result.workingModel, reviewModel: "" } : current);
      return `Found a responding model: ${result.workingModel}. It is selected but not saved yet.`;
    });
  }

  const inputClass =
    "w-full pl-4 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none";

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between gap-3 h-16 items-center">
            <Link href="/dashboard" aria-label="MindVault home" className="flex min-w-0 items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
              <MindVaultBrand />
              <span className="hidden font-bold text-xl text-gray-900 sm:inline">Admin</span>
            </Link>
            <div className="flex shrink-0 items-center gap-2 sm:gap-4">
              <ThemeToggle />
              <button
                onClick={() => router.push("/admin")}
                aria-label="Back to Admin"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white/70 px-3.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-indigo-300/30 dark:hover:bg-indigo-300/10 dark:hover:text-indigo-200"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Back to Admin</span>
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
                onChange={(e) => { setSettings({ ...settings, baseUrl: e.target.value }); setModelChecks(null); setScanAttempts(null); }}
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
                  onChange={(e) => { setApiKey(e.target.value); setModelChecks(null); setScanAttempts(null); }}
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
                  onChange={(e) => { setSettings({ ...settings, model: e.target.value }); setModelChecks(null); setScanAttempts(null); }}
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
                  onChange={(e) => { setSettings({ ...settings, model: e.target.value }); setModelChecks(null); setScanAttempts(null); }}
                  required
                  className={inputClass}
                />
              )}
              {settings.provider === "nim" && !models && (
                <p className="text-xs text-gray-500 mt-1">Enter your API key and click Test connection to load the model list.</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Review model</label>
              {models && settings.provider === "nim" ? (
                <select
                  value={settings.reviewModel}
                  onChange={(e) => { setSettings({ ...settings, reviewModel: e.target.value }); setModelChecks(null); setScanAttempts(null); }}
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
                  onChange={(e) => { setSettings({ ...settings, reviewModel: e.target.value }); setModelChecks(null); setScanAttempts(null); }}
                  placeholder="Choose a different model for course review"
                  className={inputClass}
                />
              )}
              <p className="text-xs text-gray-500 mt-1">Course generation requires a different review model. It will independently review and improve each draft before it enters the admin approval queue. Test connection sends a small request to both selected models.</p>
            </div>

            {modelChecks && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/5" aria-live="polite">
                <h3 className="mb-3 text-sm font-bold text-gray-900 dark:text-white">Selected model checks</h3>
                <div className="space-y-2">
                  {modelChecks.map((check, index) => (
                    <div key={`${check.purpose}-${index}`} className={`flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${check.ok ? "bg-green-50 text-green-800 dark:bg-green-300/10 dark:text-green-200" : "bg-red-50 text-red-800 dark:bg-red-300/10 dark:text-red-200"}`}>
                      {check.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />}
                      <span><strong>{check.purpose === "generation" ? "Generation" : "Review"} model · {check.model}</strong><br />{check.message}</span>
                    </div>
                  ))}
                </div>
                {modelChecks.some((check) => !check.ok) && <p className="mt-3 text-sm font-semibold text-red-700 dark:text-red-200">One or more selected models could not complete a request. Choose another model and test again before saving.</p>}
              </div>
            )}

            {scanAttempts && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/5" aria-live="polite">
                <h3 className="mb-1 text-sm font-bold text-gray-900 dark:text-white">Model discovery results</h3>
                <p className="mb-3 text-xs text-gray-600 dark:text-gray-300">Checked up to 8 models with short inference requests.</p>
                <div className="space-y-2">
                  {scanAttempts.map((attempt) => (
                    <div key={attempt.model} className={`flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${attempt.ok ? "bg-green-50 text-green-800 dark:bg-green-300/10 dark:text-green-200" : "bg-red-50 text-red-800 dark:bg-red-300/10 dark:text-red-200"}`}>
                      {attempt.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />}
                      <span><strong>{attempt.model}</strong><br />{attempt.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
                onClick={() => testConnection(settings, apiKey)}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-indigo-600 border border-indigo-200 hover:bg-indigo-50 disabled:opacity-70"
              >
                {busy && !busyLabel.startsWith("Saving") ? "Testing…" : "Test connection"}
                <Plug className="w-4 h-4" />
              </button>
            </div>
            {settings.provider === "nim" && (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={findWorkingModel}
                  className="w-full rounded-xl border border-amber-300 bg-amber-50 py-3 font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-70 dark:border-amber-300/30 dark:bg-amber-300/10 dark:text-amber-100 dark:hover:bg-amber-300/20"
                >
                  {busy && busyLabel.startsWith("Checking") ? "Checking models…" : "Find a working model"}
                </button>
                <p className="text-xs text-gray-500 dark:text-gray-400">Sends small test requests to up to 8 listed models. This may use a small amount of NVIDIA API quota. The first responding model is selected; click Save to keep it.</p>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
