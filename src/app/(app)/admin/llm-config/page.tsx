"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

export default function LLMConfigPage() {
  const [config, setConfig] = useState<{
    provider: string;
    endpoint: string | null;
    model: string;
    hasApiKey: boolean;
    updatedAt: string;
  } | null>(null);
  const [form, setForm] = useState({
    provider: "",
    endpoint: "",
    model: "",
    apiKey: "",
  });
  const [loading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "info" });
  const router = useRouter();

  useEffect(() => {
    fetchConfig();
  }, []);

  async function fetchConfig() {
    try {
      const res = await fetch("/api/llm-config");
      const data = await res.json();
      if (data.config) {
        setConfig(data.config);
        setForm((prev) => ({
          ...prev,
          provider: data.config.provider || "",
          endpoint: data.config.endpoint || "",
          model: data.config.model || "",
        }));
      }
    } catch (error) {
      console.error("Failed to fetch config:", error);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage({ text: "", type: "info" });

    try {
      const res = await fetch("/api/llm-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: form.provider,
          endpoint: form.endpoint || undefined,
          model: form.model,
          apiKey: form.apiKey || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessage({ text: data.error || "Failed to save", type: "error" });
        setSaving(false);
        return;
      }

      setConfig(data.config);
      setMessage({ text: "Configuration saved successfully", type: "success" });
    } catch {
      setMessage({ text: "An unexpected error occurred", type: "error" });
    } finally {
      setSaving(false);
    }
  }

  if (!config && loading === false) {
    return null;
  }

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
          <h1 className="text-3xl font-bold text-gray-900">AI Assistant Configuration</h1>
          <p className="text-gray-600 mt-1">
            Configure the LLM provider for content generation
          </p>
        </div>

        {message.text && (
          <div className={cn(
            "rounded-xl p-4 mb-6 text-sm font-medium",
            message.type === "success"
              ? "bg-green-50 border border-green-100 text-green-700"
              : "bg-red-50 border border-red-100 text-red-700"
          )}>
            {message.text}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          <form onSubmit={handleSave} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                LLM Provider
              </label>
              <select
                value={form.provider}
                onChange={(e) => setForm({ ...form, provider: e.target.value })}
                className="w-full pl-4 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              >
                <option value="">Select a provider</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="ollama">Ollama (Local)</option>
                <option value="lmstudio">LM Studio (Local)</option>
                <option value="custom">Custom Endpoint</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Model Name
              </label>
              <input
                type="text"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="e.g. gpt-4o-mini, llama3.2"
                className="w-full pl-4 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                API Endpoint (optional)
              </label>
              <input
                type="text"
                value={form.endpoint}
                onChange={(e) => setForm({ ...form, endpoint: e.target.value })}
                placeholder="https://api.openai.com/v1"
                className="w-full pl-4 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
              <p className="text-xs text-gray-500 mt-1">
                Leave blank to use the provider&apos;s default endpoint
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                API Key
              </label>
              <div className="relative">
                <input
                  type="password"
                  value={form.apiKey}
                  onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full pl-4 pr-10 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
                {config?.hasApiKey && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-green-600 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-green-500"></span>
                    Stored securely
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                API key is encrypted before storage. Leave blank to keep existing key.
              </p>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={saving}
                className={cn(
                  "w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-white transition-all disabled:opacity-70",
                  "bg-indigo-600 hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-300 focus:outline-none"
                )}
              >
                {saving ? "Saving..." : "Save Configuration"}
                <Save className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>

        {config && (
          <div className="mt-8 bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Current Configuration</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between p-3 rounded-lg bg-gray-50">
                <span className="text-gray-500">Provider</span>
                <span className="font-medium text-gray-900 capitalize">{config.provider}</span>
              </div>
              <div className="flex justify-between p-3 rounded-lg bg-gray-50">
                <span className="text-gray-500">Model</span>
                <span className="font-medium text-gray-900">{config.model}</span>
              </div>
              <div className="flex justify-between p-3 rounded-lg bg-gray-50">
                <span className="text-gray-500">Endpoint</span>
                <span className="font-medium text-gray-900">
                  {config.endpoint || "Default"}
                </span>
              </div>
              <div className="flex justify-between p-3 rounded-lg bg-gray-50">
                <span className="text-gray-500">API Key</span>
                <span className={cn(
                  "font-medium",
                  config.hasApiKey ? "text-green-600" : "text-gray-400"
                )}>
                  {config.hasApiKey ? "●●●●●●●● (encrypted)" : "Not set"}
                </span>
              </div>
              <div className="flex justify-between p-3 rounded-lg bg-gray-50">
                <span className="text-gray-500">Last Updated</span>
                <span className="font-medium text-gray-900">
                  {new Date(config.updatedAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}