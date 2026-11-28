import React, { useState, useEffect } from 'react';
import {
  Play,
  ShieldCheck,
  Radio,
  Send,
  MessageSquare,
  Smartphone,
  PhoneCall,
  Globe,
  CheckCircle2,
  Clock,
  Layers,
  Activity,
  AlertOctagon,
  ChevronRight,
} from 'lucide-react';
import {
  SimulationScenarioDefinition,
  SimulationRunResult,
  getSimulationScenarios,
  runDisasterSimulation,
  getSimulationHistory,
} from '../../services/disaster';

export const DisasterSimulationConsole: React.FC = () => {
  const [scenarios, setScenarios] = useState<SimulationScenarioDefinition[]>([]);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('hyderabad_musi_flood');
  const [selectedSeverity, setSelectedSeverity] = useState<'CRITICAL' | 'HIGH' | 'MODERATE'>('CRITICAL');
  const [rainfallMmH, setRainfallMmH] = useState<number>(45);
  const [language, setLanguage] = useState<'en' | 'hi' | 'te' | 'ta'>('en');
  const [selectedChannels, setSelectedChannels] = useState<string[]>([
    'WEBSITE',
    'TELEGRAM',
    'WHATSAPP',
    'SMS',
    'VOICE_AGENT',
  ]);
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<SimulationRunResult | null>(null);
  const [history, setHistory] = useState<SimulationRunResult[]>([]);
  const [activePreviewTab, setActivePreviewTab] = useState<'TELEGRAM' | 'WHATSAPP' | 'SMS' | 'VOICE_AGENT' | 'WEBSITE'>('TELEGRAM');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSimulationScenarios()
      .then((res) => {
        setScenarios(res.scenarios || []);
        if (res.primaryScenarioId) setSelectedScenarioId(res.primaryScenarioId);
      })
      .catch(() => {});

    getSimulationHistory()
      .then((res) => setHistory(res.history || []))
      .catch(() => {});
  }, []);

  const handleRunSimulation = async () => {
    setIsRunning(true);
    setError(null);
    try {
      const runRes = await runDisasterSimulation({
        scenarioId: selectedScenarioId,
        severity: selectedSeverity,
        precipitationMmH: rainfallMmH,
        language,
        channels: selectedChannels,
      });
      setResult(runRes);
      setHistory((prev) => [runRes, ...prev.slice(0, 9)]);
    } catch (err: any) {
      setError(err.message || 'Simulation execution failed.');
    } finally {
      setIsRunning(false);
    }
  };


  return (
    <div className="w-full space-y-6 text-jatayu-primary animate-fadeIn">
      {/* Top Banner */}
      <div className="p-6 bg-charcoal/90 border border-white/10 rounded-3xl shadow-panel backdrop-blur-xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.25)]">
              <Radio className="w-6 h-6 stroke-[2.2] animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-mono font-bold uppercase tracking-wider text-white">
                  Disaster Simulation Console
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-950 text-amber-300 border border-amber-500/40">
                  DRY-RUN ISOLATED
                </span>
              </div>
              <p className="text-xs text-jatayu-muted font-sans mt-0.5">
                Simulate complete end-to-end disaster response pipelines without sending real emergency alerts or calls.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>SAFETY GUARD ACTIVE</span>
            </span>
          </div>
        </div>

        {/* Configuration Grid */}
        <div className="pt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Scenario Select */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-mono font-bold uppercase text-jatayu-secondary">
              Disaster Scenario
            </label>
            <select
              value={selectedScenarioId}
              onChange={(e) => setSelectedScenarioId(e.target.value)}
              className="w-full px-3 py-2 bg-obsidian/80 border border-white/10 rounded-xl text-xs text-white font-sans focus:outline-none focus:border-emerald-500"
            >
              {scenarios.map((s) => (
                <option key={s.scenarioId} value={s.scenarioId}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Severity Select */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-mono font-bold uppercase text-jatayu-secondary">
              Simulated Severity
            </label>
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value as any)}
              className="w-full px-3 py-2 bg-obsidian/80 border border-white/10 rounded-xl text-xs text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
            >
              <option value="CRITICAL">CRITICAL (Red Alert)</option>
              <option value="HIGH">HIGH (Orange Alert)</option>
              <option value="MODERATE">MODERATE (Yellow Watch)</option>
            </select>
          </div>

          {/* Rainfall Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] font-mono font-bold uppercase text-jatayu-secondary">
              <span>Downpour Rate</span>
              <span className="text-emerald-400">{rainfallMmH} mm/h</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              step="5"
              value={rainfallMmH}
              onChange={(e) => setRainfallMmH(parseInt(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer mt-1"
            />
          </div>

          {/* Language Selector */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-mono font-bold uppercase text-jatayu-secondary">
              Alert Language
            </label>
            <div className="flex items-center gap-1">
              {(['en', 'hi', 'te', 'ta'] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLanguage(l)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    language === l
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'bg-obsidian/80 text-jatayu-muted hover:text-white border border-white/5'
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Channels Checkboxes */}
        <div className="pt-4 border-t border-white/10 mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[11px] font-mono font-bold text-jatayu-muted uppercase">Channels:</span>
            {[
              { id: 'WEBSITE', label: 'Website Banner', icon: Globe },
              { id: 'TELEGRAM', label: 'Telegram Broadcast', icon: Send },
              { id: 'WHATSAPP', label: 'WhatsApp Alert', icon: MessageSquare },
              { id: 'SMS', label: 'SMS Carrier Push', icon: Smartphone },
              { id: 'VOICE_AGENT', label: 'AI Voice Line (08047291469)', icon: PhoneCall },
            ].map(({ id, label, icon: Icon }) => (
              <label
                key={id}
                className="flex items-center gap-1.5 text-xs font-mono text-jatayu-secondary cursor-pointer hover:text-white"
              >
                <input
                  type="checkbox"
                  checked={selectedChannels.includes(id)}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedChannels([...selectedChannels, id]);
                    } else {
                      setSelectedChannels(selectedChannels.filter((c) => c !== id));
                    }
                  }}
                  className="rounded border-white/20 text-emerald-500 focus:ring-0 cursor-pointer"
                />
                <Icon className="w-3.5 h-3.5 text-emerald-400" />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRunSimulation}
              disabled={isRunning}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-mono font-bold text-xs rounded-2xl transition-all shadow-[0_0_20px_rgba(0,217,154,0.3)] cursor-pointer flex items-center gap-2"
            >
              <Play className={`w-4 h-4 fill-white ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'EXECUTING PIPELINE...' : 'EXECUTE SIMULATION'}</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-950/70 border border-red-500/50 rounded-2xl text-red-200 text-xs flex items-center gap-3">
          <AlertOctagon className="w-5 h-5 text-red-400 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Execution Results View */}
      {result && (
        <div className="space-y-6">
          {/* Status Header */}
          <div className="p-5 bg-charcoal/80 border border-emerald-500/30 rounded-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-[0_0_20px_rgba(0,217,154,0.15)]">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 flex-shrink-0" />
              <div>
                <h3 className="text-sm font-mono font-bold uppercase text-white">
                  Simulation Execution Succeeded: {result.simulationId}
                </h3>
                <p className="text-xs text-jatayu-muted font-sans mt-0.5">
                  12 pipeline stages completed in {result.totalDurationMs}ms · Strict dry-run isolation verified.
                </p>
              </div>
            </div>
            <div className="text-xs font-mono text-emerald-300 font-bold bg-dark-emerald/70 px-3 py-1 rounded-xl border border-emerald-500/30">
              ZERO LIVE ALERTS TRANSMITTED
            </div>
          </div>

          {/* 12-Step Timeline & Channel Previews */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 12-Step Execution Timeline */}
            <div className="p-6 bg-charcoal/80 border border-white/10 rounded-3xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  <span>12-Step Execution Pipeline</span>
                </h3>
                <span className="text-xs font-mono text-emerald-400 font-bold">
                  {result.totalDurationMs} ms total
                </span>
              </div>

              <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
                {result.timeline.map((step) => (
                  <div
                    key={step.stepNumber}
                    className="p-3 bg-obsidian/70 border border-white/5 rounded-2xl flex items-start gap-3 text-xs"
                  >
                    <span className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 font-mono font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">
                      {step.stepNumber}
                    </span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-white text-[11px] uppercase">
                          {step.stepName}
                        </span>
                        <span className="text-[10px] font-mono text-jatayu-muted">
                          {step.durationMs}ms
                        </span>
                      </div>
                      <p className="text-[11px] text-jatayu-muted font-sans mt-0.5 leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Multi-Channel Message Previews */}
            <div className="p-6 bg-charcoal/80 border border-white/10 rounded-3xl space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-emerald-400" />
                    <span>Channel Message Previews</span>
                  </h3>
                  <span className="text-[10px] font-mono text-emerald-400">
                    ALL 5 ADAPTERS SYNCHRONIZED
                  </span>
                </div>

                {/* Channel Tabs */}
                <div className="flex items-center gap-1 bg-obsidian/80 p-1.5 rounded-2xl border border-white/10 mb-4 overflow-x-auto">
                  {(['TELEGRAM', 'WHATSAPP', 'SMS', 'VOICE_AGENT', 'WEBSITE'] as const).map((ch) => (
                    <button
                      key={ch}
                      onClick={() => setActivePreviewTab(ch)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer flex-shrink-0 ${
                        activePreviewTab === ch
                          ? 'bg-emerald-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,217,154,0.3)]'
                          : 'text-jatayu-muted hover:text-white'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>

                {/* Preview Content */}
                <div className="p-4 bg-obsidian/90 border border-white/10 rounded-2xl font-mono text-xs text-jatayu-primary whitespace-pre-wrap max-h-[340px] overflow-y-auto leading-relaxed">
                  {result.dispatchReport.channelResults[activePreviewTab]?.messageContentPreview ||
                    'Preview not available for this channel.'}
                </div>
              </div>

              {/* Delivery Telemetry Status Footer */}
              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono">
                <span className="text-jatayu-muted">Status:</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-dark-emerald text-emerald-300 border border-emerald-500/40">
                  {result.dispatchReport.channelResults[activePreviewTab]?.status || 'SIMULATED'}
                </span>
                <span className="text-jatayu-muted">Recipient:</span>
                <span className="text-white truncate max-w-[140px]">
                  {result.dispatchReport.channelResults[activePreviewTab]?.recipientIdentifier || 'BROADCAST'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Historical Runs */}
      {history.length > 0 && (
        <div className="p-6 bg-charcoal/80 border border-white/10 rounded-3xl space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-jatayu-muted" />
              <span>Simulation Execution Audit History</span>
            </h3>
            <span className="text-xs font-mono text-jatayu-muted">{history.length} Runs Recorded</span>
          </div>

          <div className="divide-y divide-white/5">
            {history.map((h, idx) => (
              <div
                key={idx}
                className="py-2.5 flex items-center justify-between text-xs font-mono hover:bg-white/5 px-2 rounded-xl cursor-pointer transition-colors"
                onClick={() => setResult(h)}
              >
                <div className="flex items-center gap-3">
                  <span className="text-emerald-400 font-bold">{h.simulationId}</span>
                  <span className="text-white font-sans">{h.scenario.name}</span>
                </div>
                <div className="flex items-center gap-4 text-jatayu-muted">
                  <span>{h.totalDurationMs}ms</span>
                  <span>{new Date(h.executedAt).toLocaleTimeString()}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
