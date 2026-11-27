"use client";

import React, { useState, useEffect } from "react";
import {
  Settings,
  Key,
  Cpu,
  Folder,
  Shield,
  Zap,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Image as ImageIcon,
  Check,
  Info,
  Layers,
  Cloud,
  ExternalLink,
  ShieldAlert,
  Copy,
  List,
  Search,
  ChevronDown,
  ChevronUp,
  Plus,
  X,
  Clock,
  Palette,
  Sun,
  Moon,
  Leaf,
  FlaskConical,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/layout/theme-provider";

interface ModelInfo {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  supportedActions: string[];
  isImageCapable: boolean;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
}

interface ModelTestResult {
  model: string;
  status: "PASS" | "FAIL" | "SKIPPED";
  reason: string;
  isPrimary: boolean;
}

export default function SettingsPage() {
  const { theme, setTheme, themes } = useTheme();
  const [apiKey, setApiKey] = useState("");
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false);
  const [apiVersion, setApiVersion] = useState("v1beta");
  const [textModel, setTextModel] = useState("gemini-3.1-pro-preview");
  const [textModelChain, setTextModelChain] = useState("gemini-3.5-flash,gemini-3.8-flash,gemini-2.5-flash");
  const [textFallbackModel, setTextFallbackModel] = useState("gemini-2.5-flash");
  const [imageProvider, setImageProvider] = useState<"manual" | "cloudflare" | "gemini_api">("manual");
  const [imageModel, setImageModel] = useState("imagen-3.0-generate-002");
  const [cloudflareAccountId, setCloudflareAccountId] = useState("");
  const [cloudflareApiToken, setCloudflareApiToken] = useState("");
  const [outputFolder, setOutputFolder] = useState("./data/exports");
  const [maxCost, setMaxCost] = useState("5.00");
  const [mockAi, setMockAi] = useState(false);
  const [webMode, setWebMode] = useState<string>("LIVE");
  const [workerMode, setWorkerMode] = useState<string>("UNKNOWN");
  const [workerRunning, setWorkerRunning] = useState<boolean>(false);
  const [modeMismatch, setModeMismatch] = useState<boolean>(false);
  const [defaultTitleFormat, setDefaultTitleFormat] = useState<"amazon_2026" | "classic_200">("amazon_2026");
  const [classicTitleLimit, setClassicTitleLimit] = useState(200);
  const [amazon2026ItemNameLimit, setAmazon2026ItemNameLimit] = useState(75);
  const [amazon2026HighlightsLimit, setAmazon2026HighlightsLimit] = useState(125);
  const [titleOverridesJson, setTitleOverridesJson] = useState("{}");

  // Models listing state
  const [textModelsList, setTextModelsList] = useState<ModelInfo[]>([]);
  const [imageModelsList, setImageModelsList] = useState<ModelInfo[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [showModelsList, setShowModelsList] = useState(false);
  const [modelSearchQuery, setModelSearchQuery] = useState("");
  const [copiedModelId, setCopiedModelId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);

  const [hasDemoData, setHasDemoData] = useState(false);
  const [loadingDemoAction, setLoadingDemoAction] = useState(false);
  const [demoActionMsg, setDemoActionMsg] = useState<string | null>(null);

  const checkDemoDataStatus = async () => {
    try {
      const res = await fetch("/api/demo-data");
      if (res.ok) {
        const json = await res.json();
        setHasDemoData(Boolean(json.hasDemoData));
      }
    } catch {}
  };

  const handleLoadDemoData = async () => {
    try {
      setLoadingDemoAction(true);
      setDemoActionMsg(null);
      const res = await fetch("/api/demo-data", { method: "POST" });
      const json = await res.json();
      if (json.success) {
        setHasDemoData(true);
        setDemoActionMsg("Demo data successfully loaded into database.");
        setTimeout(() => setDemoActionMsg(null), 4000);
      } else {
        alert("Failed to load demo data: " + json.error);
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoadingDemoAction(false);
    }
  };

  const handleClearDemoData = async () => {
    if (!confirm("Are you sure you want to remove all demo data from the database?")) return;
    try {
      setLoadingDemoAction(true);
      setDemoActionMsg(null);
      const res = await fetch("/api/demo-data", { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        setHasDemoData(false);
        setDemoActionMsg("Demo data successfully cleared from database.");
        setTimeout(() => setDemoActionMsg(null), 4000);
      } else {
        alert("Failed to clear demo data: " + json.error);
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoadingDemoAction(false);
    }
  };

  useEffect(() => {
    checkDemoDataStatus();
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.apiKeyConfigured) {
          setApiKeyConfigured(true);
        }
        if (data.apiVersion) setApiVersion(data.apiVersion);
        if (data.textModel) setTextModel(data.textModel);
        if (data.textModelChain) setTextModelChain(data.textModelChain);
        if (data.textFallbackModel) setTextFallbackModel(data.textFallbackModel);
        if (data.imageProvider) setImageProvider(data.imageProvider);
        if (data.imageModel) setImageModel(data.imageModel);
        if (data.cloudflareAccountId) setCloudflareAccountId(data.cloudflareAccountId);
        if (data.outputFolder) setOutputFolder(data.outputFolder);
        if (data.maxCost) setMaxCost(data.maxCost);
        if (data.mockAi !== undefined) setMockAi(data.mockAi);
        if (data.webMode) setWebMode(data.webMode);
        if (data.workerMode) setWorkerMode(data.workerMode);
        if (data.workerRunning !== undefined) setWorkerRunning(data.workerRunning);
        if (data.modeMismatch !== undefined) setModeMismatch(data.modeMismatch);
        if (data.defaultTitleFormat) setDefaultTitleFormat(data.defaultTitleFormat);
        if (data.classicTitleLimit) setClassicTitleLimit(data.classicTitleLimit);
        if (data.amazon2026ItemNameLimit) setAmazon2026ItemNameLimit(data.amazon2026ItemNameLimit);
        if (data.amazon2026HighlightsLimit) setAmazon2026HighlightsLimit(data.amazon2026HighlightsLimit);
        if (data.titleOverridesJson) setTitleOverridesJson(data.titleOverridesJson);
      })
      .catch((err) => console.error("Failed to load settings:", err));
  }, []);

  const handleFetchModels = async () => {
    setLoadingModels(true);
    setModelsError(null);
    try {
      const res = await fetch("/api/settings/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: apiKey.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to fetch models list");
      }
      setTextModelsList(data.textModels || []);
      setImageModelsList(data.imageModels || []);
      setShowModelsList(true);
    } catch (err: any) {
      setModelsError(err.message || "Failed to retrieve models from Google AI Studio.");
    } finally {
      setLoadingModels(false);
    }
  };

  const handleCopyModel = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedModelId(id);
    setTimeout(() => setCopiedModelId(null), 2000);
  };

  const handleAddToChain = (id: string) => {
    const current = textModelChain
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!current.includes(id)) {
      current.push(id);
      setTextModelChain(current.join(","));
    }
  };

  const handleRemoveFromChain = (id: string) => {
    const current = textModelChain
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s !== id && Boolean(s));
    setTextModelChain(current.join(","));
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: apiKey.trim() || undefined,
          apiVersion,
          textModel,
          textModelChain,
          textFallbackModel,
          imageProvider,
          imageModel,
          cloudflareAccountId,
          cloudflareApiToken: cloudflareApiToken.trim() || undefined,
          mockAi,
          outputFolder,
          maxCost,
          defaultTitleFormat,
          classicTitleLimit,
          amazon2026ItemNameLimit,
          amazon2026HighlightsLimit,
          titleOverridesJson,
        }),
      });
      if (res.ok) {
        setSaveSuccess(true);
        if (apiKey.trim()) {
          setApiKeyConfigured(true);
          setApiKey("");
        }
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err: any) {
      alert("Failed to save settings: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);

    try {
      const res = await fetch("/api/settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: apiKey.trim() || undefined,
          textModel,
          textModelChain,
          imageProvider,
          imageModel,
          cloudflareAccountId,
          cloudflareApiToken: cloudflareApiToken.trim() || undefined,
          mockAi,
        }),
      });

      const data = await res.json();
      setTestResult(data);
    } catch (err: any) {
      setTestResult({
        success: false,
        models: [
          {
            model: textModel,
            status: "FAIL",
            reason: err.message || "Failed to reach local test endpoint.",
            isPrimary: true,
          },
        ],
      });
    } finally {
      setTesting(false);
    }
  };

  const filteredTextModels = textModelsList.filter((m) => {
    const q = modelSearchQuery.toLowerCase();
    return (
      m.id.toLowerCase().includes(q) ||
      m.displayName.toLowerCase().includes(q) ||
      (m.description || "").toLowerCase().includes(q)
    );
  });

  const parsedChainList = textModelChain
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure visual appearance, Gemini AI models, ordered fallback chains, and image providers.
        </p>
      </div>

      {/* 1. Appearance & Theme Settings */}
      <div className="bg-card rounded-3xl p-6 sm:p-8 border border-card-border shadow-sm space-y-5">
        <div>
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-primary" />
            <h2 className="text-base font-bold text-card-foreground">Appearance & Themes</h2>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Choose your preferred workspace theme. All colors, radii, shadows, and spacing come strictly from the central theme design tokens.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {themes.map((th) => {
            const isSelected = theme === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => setTheme(th.id)}
                className={cn(
                  "text-left p-4 rounded-2xl border transition-all relative flex flex-col justify-between group cursor-pointer",
                  isSelected
                    ? "border-primary bg-primary/5 shadow-sm ring-2 ring-primary/20"
                    : "border-border bg-surface hover:bg-surface-hover hover:border-border-hover"
                )}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      {th.id === "night" ? (
                        <Moon className="w-3.5 h-3.5 text-primary" />
                      ) : th.id === "seller-green" ? (
                        <Leaf className="w-3.5 h-3.5 text-primary" />
                      ) : (
                        <Sun className="w-3.5 h-3.5 text-primary" />
                      )}
                      {th.name}
                    </span>
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary text-primary-foreground">
                        <Check className="w-3 h-3" /> Active
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                        {th.tagline}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-muted-foreground leading-relaxed mb-4">
                    {th.desc}
                  </p>
                </div>

                {/* Swatch palette preview */}
                <div className="pt-3 border-t border-border flex items-center gap-1.5">
                  <div
                    className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                    style={{ backgroundColor: th.preview.bg }}
                    title={`Canvas: ${th.preview.bg}`}
                  />
                  <div
                    className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                    style={{ backgroundColor: th.preview.card }}
                    title={`Card: ${th.preview.card}`}
                  />
                  <div
                    className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                    style={{ backgroundColor: th.preview.primary }}
                    title={`Primary: ${th.preview.primary}`}
                  />
                  <div
                    className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                    style={{ backgroundColor: th.preview.text }}
                    title={`Text: ${th.preview.text}`}
                  />
                  <span className="text-[10px] text-muted-foreground ml-auto font-mono">
                    {th.id}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Impartial Neutral Backdrop Rule Notice */}
        <div className="rounded-2xl p-3.5 border border-border bg-surface-muted flex items-center gap-3">
          <div className="w-6 h-6 rounded-lg image-review-backdrop border border-neutral-backdrop-border shrink-0" />
          <p className="text-xs text-muted-foreground leading-relaxed">
            <span className="font-semibold text-foreground">Impartial Review Rule:</span> Product and slot image review viewports always maintain a dedicated neutral backdrop across all three themes for accurate white-background verification.
          </p>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="bg-amber-500/10 border border-amber-500/20 rounded-3xl p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <div className="text-xs text-foreground leading-relaxed">
          <span className="font-semibold text-amber-500">Gemini API Privacy Notice:</span> On the Gemini API free tier, Google may use prompts and data to improve products. API credentials and model configurations are saved strictly to your local <code className="font-mono bg-amber-500/10 px-1 py-0.5 rounded">.env</code> file and are never sent to external third parties.
        </div>
      </div>

      <div className="bg-card rounded-3xl p-6 sm:p-8 border border-card-border shadow-sm space-y-6">
        {/* Gemini API Key */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Key className="w-4 h-4 text-primary" />
              <span>Google Gemini API Key</span>
            </label>
            {apiKeyConfigured && (
              <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Check className="w-3 h-3" /> Configured in .env
              </span>
            )}
          </div>
          <input
            type="password"
            placeholder={apiKeyConfigured ? "•••••••••••••••• (Leave blank to keep existing key)" : "Enter API Key (from Google AI Studio)"}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl border border-border text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all font-mono"
            autoComplete="off"
          />
          <p className="text-xs text-muted-foreground">
            Obtain from Google AI Studio. Stored strictly in local <code className="font-mono text-muted-foreground">.env</code> and never displayed or logged in plaintext.
          </p>
        </div>

        {/* Text Reasoning Models & Chain Header */}
        <div className="pt-2 border-t border-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Cpu className="w-4 h-4 text-primary" />
                <span>Text Reasoning Model & Ordered Fallback Chain</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Retries 3x on 503/500/timeout, then advances through the chain on 404, 429, 402, 403, or quota limits. Models with limit: 0 are skipped for 24h.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFetchModels}
                disabled={loadingModels}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-primary/20 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-semibold transition-all disabled:opacity-50"
              >
                {loadingModels ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <List className="w-3.5 h-3.5" />
                )}
                <span>{loadingModels ? "Fetching..." : "List available models"}</span>
              </button>

              {textModelsList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowModelsList(!showModelsList)}
                  className="p-2 rounded-xl border border-border hover:bg-surface-muted text-muted-foreground transition-colors"
                  title="Toggle models list drawer"
                >
                  {showModelsList ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              )}
            </div>
          </div>

          {modelsError && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{modelsError}</span>
            </div>
          )}

          {/* Collapsible / Visible Models List */}
          {showModelsList && (
            <div className="p-4 rounded-2xl bg-surface-muted border border-border space-y-4 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-foreground">Available API Models</span>
                  <span className="text-[10px] font-semibold bg-surface text-foreground border border-border px-2 py-0.5 rounded-full">
                    {textModelsList.length} generateContent • {imageModelsList.length} image
                  </span>
                </div>
                <div className="relative w-full sm:w-60">
                  <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search model name..."
                    value={modelSearchQuery}
                    onChange={(e) => setModelSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-border bg-surface text-xs focus:outline-none focus:border-primary font-mono"
                  />
                </div>
              </div>

              {/* 1. Text Models */}
              <div className="space-y-2">
                <h4 className="text-[11px] font-bold text-foreground uppercase tracking-wider">
                  Text & Multimodal Models (Supports generateContent)
                </h4>
                <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 text-xs">
                  {filteredTextModels.length === 0 ? (
                    <div className="text-muted-foreground italic text-xs py-2">No matching text models found.</div>
                  ) : (
                    filteredTextModels.map((m) => (
                      <div
                        key={m.id}
                        className="bg-surface p-2.5 rounded-xl border border-border/80 hover:border-primary/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-all shadow-2xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-foreground text-xs">{m.id}</span>
                            <span className="text-[11px] text-muted-foreground font-medium">{m.displayName}</span>
                            {m.id.includes("3.1") && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 uppercase">
                                Preview
                              </span>
                            )}
                          </div>
                          {m.description && (
                            <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">{m.description}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleCopyModel(m.id)}
                            className="px-2 py-1 rounded-lg border border-border hover:bg-surface-muted text-muted-foreground text-[11px] font-medium flex items-center gap-1 transition-colors"
                            title="Copy model ID"
                          >
                            {copiedModelId === m.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-700">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setTextModel(m.id)}
                            className="px-2 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-[11px] font-semibold transition-colors"
                          >
                            Set Primary
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddToChain(m.id)}
                            className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add to Chain</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* 2. Image-capable Models shown separately */}
              {imageModelsList.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <h4 className="text-[11px] font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-500" />
                    <span>Image-Capable Models (Shown Separately)</span>
                  </h4>
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1 text-xs">
                    {imageModelsList.map((m) => (
                      <div
                        key={m.id}
                        className="bg-surface p-2.5 rounded-xl border border-border/80 hover:border-blue-300 flex items-center justify-between gap-2 shadow-2xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-foreground text-xs">{m.id}</span>
                            <span className="text-[11px] text-muted-foreground font-medium">{m.displayName}</span>
                          </div>
                          {m.description && (
                            <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">{m.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyModel(m.id)}
                            className="px-2 py-1 rounded-lg border border-border hover:bg-surface-muted text-muted-foreground text-[11px] font-medium flex items-center gap-1 transition-colors"
                          >
                            {copiedModelId === m.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-700">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setImageModel(m.id)}
                            className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold transition-colors"
                          >
                            Set Image Model
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Primary Model Card */}
          <div className="bg-surface-muted/70 p-4 rounded-2xl border border-border space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Cpu className="w-3.5 h-3.5 text-primary" />
                <span>Primary Model (GEMINI_TEXT_MODEL)</span>
              </label>
              <span className="text-[10px] font-mono text-muted-foreground">First choice for all reasoning tasks</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-muted-foreground mb-1">Pick from available models:</label>
                <select
                  value={textModelsList.some((m) => m.id === textModel) ? textModel : ""}
                  onChange={(e) => {
                    if (e.target.value) setTextModel(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-xs font-mono text-foreground focus:outline-none focus:border-primary"
                >
                  <option value="" disabled>
                    {textModelsList.length > 0 ? "-- Choose from list --" : "-- Click 'List available models' above --"}
                  </option>
                  {textModelsList.length > 0 ? (
                    textModelsList.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id} ({m.displayName})
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview (Preview)</option>
                      <option value="gemini-3.8-flash">gemini-3.8-flash (Latest Flash)</option>
                      <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                      <option value="gemma-4-26b-a4b-it">gemma-4-26b-a4b-it</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-muted-foreground mb-1">Or type / edit exact model name:</label>
                <input
                  type="text"
                  value={textModel}
                  onChange={(e) => setTextModel(e.target.value)}
                  placeholder="e.g. gemini-3.1-pro-preview"
                  className="w-full px-3.5 py-2 rounded-xl border border-border bg-surface text-xs font-mono text-foreground focus:outline-none focus:border-primary font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Ordered Fallback Chain Card */}
          <div className="bg-surface-muted/70 p-4 rounded-2xl border border-border space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                <span>Ordered Fallback Chain (GEMINI_TEXT_MODEL_CHAIN)</span>
              </label>
              <span className="text-[10px] font-mono text-amber-600">Tried in sequential order</span>
            </div>

            <p className="text-xs text-muted-foreground">
              Comma-separated list of fallback models. If the primary model encounters a quota limit, 404, 429, 402, 403, or 503 after 3 retries, the system moves down this chain in order.
            </p>

            {/* Active Chain Chips */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">Chain Order:</span>
              <span className="px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-primary text-xs font-mono font-bold flex items-center gap-1">
                1. {textModel} (Primary)
              </span>
              {parsedChainList.map((m, idx) => (
                <span
                  key={m}
                  className="px-2.5 py-1 rounded-lg bg-surface border border-border text-foreground text-xs font-mono font-medium flex items-center gap-1.5 shadow-2xs"
                >
                  <span>{idx + 2}. {m}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveFromChain(m)}
                    className="text-muted-foreground hover:text-red-500 transition-colors"
                    title="Remove from chain"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div>
              <label className="block text-[11px] text-muted-foreground mb-1">Raw comma-separated models string:</label>
              <input
                type="text"
                value={textModelChain}
                onChange={(e) => setTextModelChain(e.target.value)}
                placeholder="gemini-3.5-flash,gemini-3.8-flash,gemini-2.5-flash"
                className="w-full px-3.5 py-2 rounded-xl border border-border bg-surface text-xs font-mono text-foreground focus:outline-none focus:border-primary font-semibold"
              />
            </div>
          </div>

          {/* API Version Selector */}
          <div className="flex items-center gap-3 pt-1">
            <span className="text-xs font-semibold text-foreground">GEMINI_API_VERSION:</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setApiVersion("v1beta")}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-all ${
                  apiVersion === "v1beta"
                    ? "bg-primary text-white shadow-2xs"
                    : "bg-surface text-muted-foreground hover:bg-muted border border-border"
                }`}
              >
                v1beta (Recommended for preview models)
              </button>
              <button
                type="button"
                onClick={() => setApiVersion("v1")}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-all ${
                  apiVersion === "v1"
                    ? "bg-primary text-white shadow-2xs"
                    : "bg-surface text-muted-foreground hover:bg-muted border border-border"
                }`}
              >
                v1
              </button>
            </div>
          </div>
        </div>

        {/* 2. Image Provider Selection */}
        <div className="space-y-3 pt-4 border-t border-border">
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ImageIcon className="w-4 h-4 text-primary" />
              <span>IMAGE_PROVIDER</span>
            </label>
            <p className="text-xs text-muted-foreground mt-0.5">
              Select how visual assets will be generated for your 7 Amazon listing slots.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Manual Provider (Default) */}
            <button
              type="button"
              onClick={() => setImageProvider("manual")}
              className={`p-4 rounded-2xl border text-left transition-all ${
                imageProvider === "manual"
                  ? "border-primary bg-primary/5 shadow-2xs"
                  : "border-border hover:border-border/80 bg-surface"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">Default</span>
                {imageProvider === "manual" && <Check className="w-4 h-4 text-primary" />}
              </div>
              <h4 className="text-sm font-bold text-foreground">manual</h4>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Copy prompts, generate on gemini.google.com, and drop files into FileDropzone ($0.00 API cost).
              </p>
            </button>

            {/* Cloudflare Provider */}
            <button
              type="button"
              onClick={() => setImageProvider("cloudflare")}
              className={`p-4 rounded-2xl border text-left transition-all ${
                imageProvider === "cloudflare"
                  ? "border-primary bg-primary/5 shadow-2xs"
                  : "border-border hover:border-border/80 bg-surface"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <Cloud className="w-4 h-4 text-blue-500" />
                {imageProvider === "cloudflare" && <Check className="w-4 h-4 text-primary" />}
              </div>
              <h4 className="text-sm font-bold text-foreground">cloudflare</h4>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Fast flux-1-schnell model. Only for backgrounds/scenes with no product.
              </p>
            </button>

            {/* Gemini API Provider */}
            <button
              type="button"
              onClick={() => setImageProvider("gemini_api")}
              className={`p-4 rounded-2xl border text-left transition-all ${
                imageProvider === "gemini_api"
                  ? "border-primary bg-primary/5 shadow-2xs"
                  : "border-border hover:border-border/80 bg-surface"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <Zap className="w-4 h-4 text-amber-500" />
                {imageProvider === "gemini_api" && <Check className="w-4 h-4 text-primary" />}
              </div>
              <h4 className="text-sm font-bold text-foreground">gemini_api</h4>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Direct Imagen 3 generation. High quality but incurs Google billing.
              </p>
            </button>
          </div>

          {/* Provider Specific Configuration Subsections */}
          {imageProvider === "manual" && (
            <div className="p-3.5 rounded-2xl bg-surface-muted border border-border text-xs text-muted-foreground flex items-start gap-2.5">
              <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div>
                <strong>Manual Workflow:</strong> During generation, you can copy each slot's prompt with attached reference photos, generate at{" "}
                <a
                  href="https://gemini.google.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline font-semibold inline-flex items-center gap-0.5"
                >
                  gemini.google.com <ExternalLink className="w-3 h-3" />
                </a>
                , and drag-and-drop the resulting images directly into Listing Studio.
              </div>
            </div>
          )}

          {imageProvider === "cloudflare" && (
            <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-200 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
                <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Notice: Cannot reproduce your product from photos (scenes & backgrounds only)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    CLOUDFLARE_ACCOUNT_ID
                  </label>
                  <input
                    type="text"
                    value={cloudflareAccountId}
                    onChange={(e) => setCloudflareAccountId(e.target.value)}
                    placeholder="e.g. 7f83b..."
                    className="w-full px-3 py-2 rounded-xl border border-border text-xs font-mono focus:outline-none focus:border-primary bg-surface"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    CLOUDFLARE_API_TOKEN
                  </label>
                  <input
                    type="password"
                    value={cloudflareApiToken}
                    onChange={(e) => setCloudflareApiToken(e.target.value)}
                    placeholder="Workers AI token"
                    className="w-full px-3 py-2 rounded-xl border border-border text-xs font-mono focus:outline-none focus:border-primary bg-surface"
                  />
                </div>
              </div>
            </div>
          )}

          {imageProvider === "gemini_api" && (
            <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Warning: Gemini image models have no free API tier. Calling this API incurs paid Google Cloud billing (~$0.03/image).</span>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  GEMINI_IMAGE_MODEL
                </label>
                <input
                  type="text"
                  value={imageModel}
                  onChange={(e) => setImageModel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border text-xs font-mono focus:outline-none focus:border-primary bg-surface max-w-sm"
                />
              </div>
            </div>
          )}
        </div>

        {/* Output folder & Max Cost */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border">
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Folder className="w-4 h-4 text-primary" />
              <span>Local Output Folder</span>
            </label>
            <input
              type="text"
              value={outputFolder}
              onChange={(e) => setOutputFolder(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-border text-sm focus:outline-none focus:border-primary font-mono"
            />
            <p className="text-xs text-muted-foreground">Target folder for listing ZIP exports</p>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Shield className="w-4 h-4 text-primary" />
              <span>MAX_COST_PER_RUN (USD)</span>
            </label>
            <input
              type="number"
              step="0.5"
              value={maxCost}
              onChange={(e) => setMaxCost(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-border text-sm focus:outline-none focus:border-primary font-mono"
            />
            <p className="text-xs text-muted-foreground">Hard stop budget limit per batch run</p>
          </div>
        </div>

        {/* Execution Mode & Worker Status */}
        <div className="p-4 rounded-2xl bg-surface-muted border border-border space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-100/60 text-primary flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">MOCK_AI Mode Toggle</p>
                <p className="text-xs text-muted-foreground">
                  Simulates text and image responses without calling Google GenAI API ($0.00 cost)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !mockAi;
                setMockAi(next);
                setWebMode(next ? "MOCK" : apiKeyConfigured ? "LIVE" : "MOCK");
              }}
              className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors shrink-0 ${
                mockAi ? "bg-primary" : "bg-muted"
              }`}
            >
              <div
                className={`bg-surface w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  mockAi ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Side-by-side Web App vs Worker Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/60">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface border border-border">
              <span className="text-xs font-semibold text-muted-foreground">Web App Mode:</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold font-mono ${
                  webMode === "LIVE"
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : "bg-amber-100 text-amber-800 border border-amber-300"
                }`}
              >
                {webMode}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface border border-border">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-muted-foreground">Worker Process Mode:</span>
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    workerRunning ? "bg-success animate-pulse" : "bg-muted"
                  }`}
                  title={workerRunning ? "Worker running" : "Worker stopped"}
                />
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold font-mono ${
                  workerMode === "LIVE"
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : workerMode === "MOCK"
                    ? "bg-amber-100 text-amber-800 border border-amber-300"
                    : "bg-surface text-muted-foreground border border-border"
                }`}
              >
                {workerMode}
              </span>
            </div>
          </div>

          {/* Mode Mismatch Alert */}
          {modeMismatch && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <div>
                <span className="font-bold">Mode Mismatch Detected:</span> Web App is in{" "}
                <span className="font-mono font-bold underline">{webMode}</span> mode, but the Background Worker is in{" "}
                <span className="font-mono font-bold underline">{workerMode}</span> mode! Long-running jobs
                (Strategy, Copy, Images) will execute in worker mode ({workerMode}). Save settings to synchronize.
              </div>
            </div>
          )}
        </div>

        {/* Connection Test Results: One line per model in the chain with PASS, FAIL, or SKIPPED */}
        {testResult && (
          <div className="p-5 rounded-2xl border bg-surface-muted/70 border-border space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="font-bold text-xs uppercase tracking-wider text-foreground">
                Model Chain Connection Test Results
              </span>
              {testResult.mode && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-surface border border-border text-foreground">
                  Mode: {testResult.mode}
                </span>
              )}
            </div>

            {/* Test results for each model in the chain */}
            <div className="space-y-2">
              {testResult.models && testResult.models.length > 0 ? (
                testResult.models.map((m: ModelTestResult, idx: number) => {
                  const isPass = m.status === "PASS";
                  const isSkipped = m.status === "SKIPPED";
                  const isFail = m.status === "FAIL";

                  return (
                    <div
                      key={m.model}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-start justify-between gap-3 transition-all ${
                        isPass
                          ? "bg-emerald-50/80 border-emerald-200 text-emerald-950"
                          : isSkipped
                          ? "bg-amber-50/80 border-amber-200 text-amber-950"
                          : "bg-red-50/80 border-red-200 text-red-950"
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        {isPass ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : isSkipped ? (
                          <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        )}

                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs">
                              {m.isPrimary ? "Primary Model:" : `Fallback #${idx}:`}
                            </span>
                            <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-surface/90 border border-border text-foreground">
                              {m.model}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                                isPass
                                  ? "bg-emerald-100 text-emerald-800"
                                  : isSkipped
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {m.status}
                            </span>
                          </div>

                          <p
                            className={`text-xs leading-relaxed ${
                              isPass
                                ? "text-emerald-800 font-medium"
                                : isSkipped
                                ? "text-amber-800"
                                : "text-red-800 font-medium"
                            }`}
                          >
                            {m.reason}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-xs text-red-700 bg-red-50 p-3 rounded-xl border border-red-200">
                  {testResult.error || "No test output received."}
                </div>
              )}
            </div>

            {/* Image Provider Result */}
            {testResult.imageProvider && (
              <div className="p-3 rounded-xl bg-surface border border-border text-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-foreground">Image Provider ({testResult.imageProvider.provider}):</span>
                  <span className="text-muted-foreground">{testResult.imageProvider.message}</span>
                </div>
                {testResult.imageProvider.tested && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      testResult.imageProvider.pass
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {testResult.imageProvider.pass ? "PASS" : "FAIL"}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Title Format & Length Rules Card */}
        <div className="bg-surface-muted/50 rounded-2xl p-5 border border-border space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-border">
            <Layers className="w-4 h-4 text-primary" />
            <h2 className="text-xs font-bold text-foreground uppercase tracking-wider">Title Format & Length Rules</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                Default Title Format
              </label>
              <select
                value={defaultTitleFormat}
                onChange={(e) => setDefaultTitleFormat(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-xl border border-border bg-surface text-xs font-semibold text-foreground focus:outline-none focus:border-primary"
              >
                <option value="amazon_2026">Amazon 2026 (75 Item Name + 125 Highlights)</option>
                <option value="classic_200">Classic (200 Chars Long Title)</option>
              </select>
              <p className="text-[11px] text-muted-foreground mt-1">
                Shopify, TikTok Shop, and Walmart automatically default to Classic.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                Classic Title Limit (Chars)
              </label>
              <input
                type="number"
                value={classicTitleLimit}
                onChange={(e) => setClassicTitleLimit(parseInt(e.target.value, 10) || 200)}
                className="w-full px-3.5 py-2 rounded-xl border border-border text-xs font-semibold text-foreground focus:outline-none focus:border-primary"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Standard long title maximum length including spaces (default: 200).
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                Amazon 2026: Item Name Limit (Chars)
              </label>
              <input
                type="number"
                value={amazon2026ItemNameLimit}
                onChange={(e) => setAmazon2026ItemNameLimit(parseInt(e.target.value, 10) || 75)}
                className="w-full px-3.5 py-2 rounded-xl border border-border text-xs font-semibold text-foreground focus:outline-none focus:border-primary"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Brand + product type + primary variant (default: 75).
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                Amazon 2026: Item Highlights Limit (Chars)
              </label>
              <input
                type="number"
                value={amazon2026HighlightsLimit}
                onChange={(e) => setAmazon2026HighlightsLimit(parseInt(e.target.value, 10) || 125)}
                className="w-full px-3.5 py-2 rounded-xl border border-border text-xs font-semibold text-foreground focus:outline-none focus:border-primary"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Comma-separated key feature phrases (default: 125).
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">
              Per-Marketplace or Category Overrides (JSON)
            </label>
            <input
              type="text"
              value={titleOverridesJson}
              onChange={(e) => setTitleOverridesJson(e.target.value)}
              placeholder='e.g. {"US": {"classic": 200}, "DE": {"classic": 150}}'
              className="w-full px-3.5 py-2 rounded-xl border border-border font-mono text-xs text-foreground focus:outline-none focus:border-primary"
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Optional JSON mapping marketplace codes or categories to custom character caps.
            </p>
          </div>
        </div>

        {/* Demo Data Management Card */}
        <div className="bg-surface-muted/50 rounded-2xl p-5 border border-border space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-primary" />
              <h2 className="text-xs font-bold text-foreground uppercase tracking-wider">Demo Data Management</h2>
            </div>
            {hasDemoData ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" /> Demo data active
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-surface text-muted-foreground border border-border">
                No demo data
              </span>
            )}
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            Live mode reads strictly from your real database. Seed demo products, listings, and assets only when you want to explore the UI without live scraping. All demo data is visibly labeled throughout the studio.
          </p>

          {demoActionMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{demoActionMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleLoadDemoData}
              disabled={loadingDemoAction}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>{loadingDemoAction ? "Loading..." : "Load demo data"}</span>
            </button>

            {hasDemoData && (
              <button
                type="button"
                onClick={handleClearDemoData}
                disabled={loadingDemoAction}
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-destructive/30 bg-destructive-light/40 hover:bg-destructive-light text-destructive text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear demo data</span>
              </button>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-3 border-t border-border flex items-center justify-between">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-border hover:bg-surface-muted text-foreground text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {testing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Zap className="w-3.5 h-3.5 text-primary" />
            )}
            <span>{testing ? "Testing Model Chain..." : "Test Connection"}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-semibold transition-all shadow-xs disabled:opacity-50"
          >
            {saveSuccess ? (
              <>
                <Check className="w-4 h-4" />
                <span>Saved!</span>
              </>
            ) : (
              <span>Save Settings</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
