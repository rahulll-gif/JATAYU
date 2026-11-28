import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import {
  ShieldAlert,
  MapPin,
  Compass,
  AlertTriangle,
  Phone,
  Building2,
  HeartPulse,
  Navigation,
  Info,
  Clock,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Languages,
  ChevronDown,
  ChevronUp,
  Gauge,
  Activity,
  Layers,
} from 'lucide-react';
import {
  DisasterActionPlan,
  getDisasterActionPlan,
} from '../../services/disaster';

interface DisasterActionPlanPanelProps {
  initialLat?: number;
  initialLon?: number;
  initialLocationName?: string;
  initialHazardType?: string;
  onNavigateToSafeRoute?: (destination?: { lat: number; lon: number; name: string }) => void;
}

export const DisasterActionPlanPanel: React.FC<DisasterActionPlanPanelProps> = ({
  initialLat = 17.385,
  initialLon = 78.4867,
  initialLocationName = 'Hyderabad Old City',
  initialHazardType = 'ALL',
  onNavigateToSafeRoute,
}) => {
  const [lat, setLat] = useState<number>(initialLat);
  const [lon, setLon] = useState<number>(initialLon);
  const [searchQuery, setSearchQuery] = useState(initialLocationName);
  const [selectedHazard, setSelectedHazard] = useState<string>(initialHazardType);
  const { language, setLanguage } = useLanguage();
  const selectedLanguage = (['en', 'hi', 'te', 'ta'].includes(language as any) ? language : 'en') as 'en' | 'hi' | 'te' | 'ta';
  const [actionPlan, setActionPlan] = useState<DisasterActionPlan | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeChecklistTab, setActiveChecklistTab] = useState<'immediate' | 'shortTerm' | 'contingency'>('immediate');
  const [isExplainOpen, setIsExplainOpen] = useState(false);

  const fetchPlan = async (targetLat?: number, targetLon?: number, locality?: string, targetHazard?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const activeHz = targetHazard !== undefined ? targetHazard : selectedHazard;
      const plan = await getDisasterActionPlan({
        latitude: targetLat,
        longitude: targetLon,
        locality: locality !== undefined ? locality : searchQuery,
        preferredLanguage: selectedLanguage,
        hazardType: activeHz !== 'ALL' ? activeHz : undefined,
      });
      setActionPlan(plan);
      if (plan.resolvedLocation?.latitude && plan.resolvedLocation?.longitude) {
        setLat(plan.resolvedLocation.latitude);
        setLon(plan.resolvedLocation.longitude);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to generate disaster action plan.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // If current plan is a regional fallback estimate or explicit search, maintain search query
    if (actionPlan?.resolvedLocation?.isRegionalEstimate || !lat || !lon) {
      fetchPlan(undefined, undefined, searchQuery);
    } else {
      fetchPlan(lat, lon, searchQuery);
    }
  }, [language]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const uLat = pos.coords.latitude;
        const uLon = pos.coords.longitude;
        setLat(uLat);
        setLon(uLon);
        setSearchQuery(`${uLat.toFixed(4)}°N, ${uLon.toFixed(4)}°E`);
        fetchPlan(uLat, uLon, undefined);
      },
      () => {
        setError('Location access denied. Using district default.');
      }
    );
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      fetchPlan(undefined, undefined, searchQuery.trim());
    }
  };

  const getRiskColor = (tier: string) => {
    switch (tier) {
      case 'CRITICAL':
        return 'text-red-400 bg-red-950/70 border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.25)]';
      case 'HIGH':
        return 'text-amber-400 bg-amber-950/70 border-amber-500/50 shadow-[0_0_20px_rgba(245,158,11,0.25)]';
      case 'ELEVATED':
      case 'MODERATE':
        return 'text-yellow-400 bg-yellow-950/70 border-yellow-500/50';
      default:
        return 'text-emerald-400 bg-emerald-950/70 border-emerald-500/50 shadow-[0_0_20px_rgba(0,217,154,0.25)]';
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6 text-jatayu-primary animate-fadeIn">
      {/* Top Action Header */}
      <div className="p-6 bg-charcoal/90 border border-white/10 rounded-3xl shadow-panel backdrop-blur-xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-[0_0_15px_rgba(0,217,154,0.3)]">
              <ShieldAlert className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-mono font-bold uppercase tracking-wider text-white">
                  Personalized Disaster Action Plan
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-dark-emerald text-emerald-300 border border-emerald-500/30">
                  LIVE P0.1
                </span>
              </div>
              <p className="text-xs text-jatayu-muted font-sans mt-0.5">
                Source-grounded emergency directives, verified shelters, evacuation corridor, and official helplines.
              </p>
            </div>
          </div>

          {/* Language Selector */}
          <div className="flex flex-wrap items-center gap-1.5 bg-obsidian/70 border border-white/10 rounded-2xl p-1.5 self-stretch md:self-auto justify-end">
            <Languages className="w-4 h-4 text-jatayu-muted ml-1" />
            <span className="text-[11px] font-mono text-jatayu-muted hidden sm:inline">Lang:</span>
            {(['en', 'hi', 'te', 'ta'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLanguage(l)}
                className={`px-2 py-0.5 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                  selectedLanguage === l
                    ? 'bg-emerald-500 text-slate-950 shadow-[0_0_10px_rgba(0,217,154,0.4)]'
                    : 'text-jatayu-secondary hover:text-white hover:bg-white/5'
                }`}
              >
                {l === 'en' ? 'EN' : l === 'hi' ? 'हिंदी' : l === 'te' ? 'తెలుగు' : 'தமிழ்'}
              </button>
            ))}
          </div>
        </div>

        {/* Location Selector Controls */}
        <div className="pt-4 flex flex-col sm:flex-row items-center gap-3">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-jatayu-muted">
              <MapPin className="w-4 h-4 text-emerald-400" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search locality, municipality, or landmark (e.g. Hyderabad, Saidapet, Charminar)..."
              className="w-full pl-10 pr-24 py-2.5 bg-obsidian/80 border border-white/10 rounded-2xl text-xs text-white placeholder:text-jatayu-muted focus:outline-none focus:border-emerald-500 font-sans transition-colors"
            />
            <button
              type="submit"
              disabled={isLoading}
              className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-mono font-bold text-[11px] rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>RESOLVE</span>
            </button>
          </form>

          <button
            onClick={handleUseMyLocation}
            disabled={isLoading}
            className="w-full sm:w-auto px-4 py-2.5 bg-obsidian/80 hover:bg-white/5 border border-white/10 rounded-2xl text-xs font-mono font-semibold text-emerald-300 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>MY LOCATION</span>
          </button>
        </div>

        {/* Hazard Domain Focus Selector */}
        <div className="pt-3 border-t border-white/5 mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1.5 mr-1">
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            Hazard Focus:
          </span>
          {[
            { id: 'ALL', label: 'All / Automatic' },
            { id: 'FLOOD', label: 'Flood' },
            { id: 'CYCLONE', label: 'Cyclone' },
            { id: 'HEATWAVE', label: 'Heatwave' },
            { id: 'EARTHQUAKE', label: 'Earthquake' },
            { id: 'FOREST_FIRE', label: 'Forest Fire' },
            { id: 'LANDSLIDE', label: 'Landslide' },
            { id: 'THUNDERSTORM', label: 'Thunderstorm' },
            { id: 'LIGHTNING', label: 'Lightning' },
            { id: 'DROUGHT', label: 'Drought' },
            { id: 'TSUNAMI', label: 'Tsunami' },
            { id: 'COLD_WAVE', label: 'Cold Wave' },
          ].map((h) => {
            const isSelected = selectedHazard === h.id;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => {
                  setSelectedHazard(h.id);
                  fetchPlan(lat, lon, searchQuery, h.id !== 'ALL' ? h.id : undefined);
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-mono transition-all border cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-[0_0_10px_rgba(0,217,154,0.2)]'
                    : 'bg-obsidian/60 text-slate-400 border-white/5 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                {h.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-950/70 border border-red-500/50 rounded-2xl text-red-200 text-xs flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {actionPlan && (
        <div className="space-y-6">
          {/* Location Resolution Ambiguity / Regional Estimate Warning Banner */}
          {actionPlan.resolvedLocation.isRegionalEstimate && (
            <div className="p-4 bg-amber-950/70 border border-amber-500/50 rounded-2xl text-amber-200 text-xs flex items-start gap-3 shadow-[0_0_20px_rgba(245,158,11,0.2)]">
              <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-mono font-bold tracking-wider uppercase text-amber-300 flex items-center gap-2">
                  <span>REGIONAL DISTRICT ESTIMATE ONLY (UNRESOLVED LOCALITY)</span>
                  <span className="px-2 py-0.2 bg-amber-500/20 rounded text-[10px] text-amber-300">STAGE 0 COMPLIANT</span>
                </div>
                <p className="font-sans text-amber-200/90 leading-relaxed">
                  {actionPlan.resolvedLocation.clarificationMessage ||
                    `The locality '${actionPlan.resolvedLocation.unresolvedQuery || 'query'}' could not be pinpointed with high confidence. Displaying regional baseline for ${actionPlan.resolvedLocation.district}, ${actionPlan.resolvedLocation.state}. Please verify hyper-local conditions with local administration.`}
                </p>
              </div>
            </div>
          )}

          {/* Section 1: Resolved Location & Conditions Banner */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Resolved Location */}
            <div className="p-5 bg-charcoal/80 border border-white/10 rounded-3xl space-y-2">
              <div className="flex items-center justify-between text-jatayu-muted text-[11px] font-mono uppercase">
                <span>1. Resolved Location</span>
                <span className={`font-bold ${actionPlan.resolvedLocation.confidence === 'HIGH' ? 'text-emerald-400' : actionPlan.resolvedLocation.confidence === 'MEDIUM' ? 'text-amber-400' : 'text-red-400'}`}>
                  {actionPlan.resolvedLocation.confidence} CONFIDENCE
                </span>
              </div>
              <h3 className="text-lg font-bold text-white font-sans">
                {actionPlan.resolvedLocation.name}
              </h3>
              <p className="text-xs text-jatayu-muted font-mono">
                {actionPlan.resolvedLocation.district}, {actionPlan.resolvedLocation.state} ({actionPlan.resolvedLocation.latitude.toFixed(4)}°N, {actionPlan.resolvedLocation.longitude.toFixed(4)}°E)
              </p>
              <div className="text-[10px] text-jatayu-muted font-mono pt-1 flex items-center justify-between">
                <span>Method: {actionPlan.resolvedLocation.resolutionMethod}</span>
                {actionPlan.resolvedLocation.isRegionalEstimate && (
                  <span className="text-amber-400 font-bold">REGIONAL ESTIMATE</span>
                )}
              </div>
            </div>

            {/* Current Conditions */}
            <div className="p-5 bg-charcoal/80 border border-white/10 rounded-3xl space-y-2">
              <div className="flex items-center justify-between text-jatayu-muted text-[11px] font-mono uppercase">
                <span>2. Current Weather</span>
                <span className="text-emerald-400 font-bold">{actionPlan.currentConditions.temperatureC}°C</span>
              </div>
              <h3 className="text-base font-bold text-white">
                {actionPlan.currentConditions.weatherDescription}
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono text-jatayu-secondary pt-1">
                <div>Rain: <span className="text-white font-bold">{actionPlan.currentConditions.precipitationMmH} mm/h</span></div>
                <div>Wind: <span className="text-white font-bold">{actionPlan.currentConditions.windSpeedKmh} km/h</span></div>
                <div>Humidity: <span className="text-white font-bold">{actionPlan.currentConditions.relativeHumidityPercent}%</span></div>
                <div>Pressure: <span className="text-white font-bold">{actionPlan.currentConditions.surfacePressureHpa} hPa</span></div>
              </div>
            </div>

            {/* Risk Summary Badge */}
            <div className={`p-5 rounded-3xl border ${getRiskColor(actionPlan.riskSummary.classification)} flex flex-col justify-between`}>
              <div>
                <div className="flex items-center justify-between text-[11px] font-mono uppercase font-bold">
                  <span>3. Risk Classification</span>
                  <span>SCORE {actionPlan.riskSummary.overallScore}/100</span>
                </div>
                <h2 className="text-2xl font-mono font-black mt-1">
                  {actionPlan.riskSummary.classification}
                </h2>
                <p className="text-[11px] font-sans opacity-80 mt-1 leading-relaxed">
                  {actionPlan.riskSummary.label}
                </p>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setIsExplainOpen(!isExplainOpen)}
                  className="mt-3 w-full py-1.5 px-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-xs font-mono font-bold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Gauge className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isExplainOpen ? 'HIDE FACTOR BREAKDOWN' : 'EXPLAIN RISK (P1.1)'}</span>
                  {isExplainOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                <div className="text-[10px] font-mono opacity-70 mt-2 border-t border-white/10 pt-2 flex items-center justify-between">
                  <span>Model: {actionPlan.riskSummary.modelMethodologyVersion || 'JATAYU-HEURISTIC-v2.1'}</span>
                  <span>Non-binding screening</span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 1.5: P1.1 Explainable Intelligence Drawer */}
          {isExplainOpen && (
            <div className="p-6 bg-charcoal/95 border border-emerald-500/40 rounded-3xl space-y-4 shadow-[0_0_30px_rgba(0,217,154,0.15)] animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-white">
                      Deterministic Risk Factor Breakdown & Model Transparency
                    </h3>
                    <p className="text-[11px] font-sans text-jatayu-muted">
                      Every factor is measured against empirical physical thresholds with deterministic mathematical weighting.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold bg-dark-emerald text-emerald-300 border border-emerald-500/30">
                    METHODOLOGY: {actionPlan.riskSummary.modelMethodologyVersion || 'JATAYU-HEURISTIC-v2.1'}
                  </span>
                </div>
              </div>

              {/* Factors Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {actionPlan.riskFactorExplanations?.map((exp) => (
                  <div
                    key={exp.factorId}
                    className="p-4 bg-obsidian/70 border border-white/10 rounded-2xl flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono uppercase">
                        <span className="font-bold text-white text-[10px] truncate max-w-[130px]">{exp.basis}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold shrink-0 ${
                            exp.status === 'CRITICAL'
                              ? 'bg-red-950 text-red-300 border border-red-500/40'
                              : exp.status === 'ELEVATED'
                              ? 'bg-amber-950 text-amber-300 border border-amber-500/40'
                              : exp.status === 'UNAVAILABLE'
                              ? 'bg-gray-800 text-gray-400'
                              : 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                          }`}
                        >
                          {exp.status}
                        </span>
                      </div>

                      {/* Raw Value & Threshold */}
                      <div className="mt-2 text-xs font-mono">
                        <div className="text-white font-bold text-sm">
                          {exp.rawValue} <span className="text-jatayu-muted text-[11px]">{exp.unit}</span>
                        </div>
                        <div className="text-[10px] text-jatayu-muted mt-0.5">
                          Threshold: {exp.threshold}
                        </div>
                      </div>

                      {/* Weights & Contribution */}
                      <div className="mt-2.5 pt-2 border-t border-white/10 text-[10px] font-mono space-y-1">
                        <div className="flex justify-between text-jatayu-secondary">
                          <span>Nominal Weight:</span>
                          <span className="text-white font-semibold">{((exp.nominalWeight ?? 0) * 100).toFixed(0)}%</span>
                        </div>
                        <div className="flex justify-between text-jatayu-secondary">
                          <span>Active Weight:</span>
                          <span className="text-emerald-300 font-semibold">{((exp.normalizedWeight ?? 0) * 100).toFixed(0)}%</span>
                        </div>
                        <div className="flex justify-between text-jatayu-secondary">
                          <span>Calculated Impact:</span>
                          <span className="text-emerald-400 font-bold">+{(exp.calculatedContribution ?? 0).toFixed(1)} pts</span>
                        </div>
                      </div>
                    </div>

                    {/* Localized Plain Language Explanation */}
                    <div className="text-[11px] font-sans text-jatayu-primary bg-white/5 p-2 rounded-xl leading-relaxed">
                      {exp.plainLanguageExplanation || exp.explanation}
                    </div>

                    <div className="text-[9px] font-mono text-jatayu-muted flex items-center justify-between">
                      <span className="truncate">{exp.sourceAttribution}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Dynamic Re-normalization Notice if inputs missing */}
              {actionPlan.riskSummary.missingInputs && actionPlan.riskSummary.missingInputs.length > 0 && (
                <div className="p-3 bg-blue-950/40 border border-blue-500/30 rounded-xl text-xs text-blue-200 flex items-start gap-2">
                  <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                  <div className="font-sans text-[11px]">
                    <span className="font-bold font-mono">DYNAMIC RE-NORMALIZATION ACTIVE: </span>
                    Missing sensor input(s) [
                    {actionPlan.riskSummary.missingInputs.join(', ')}
                    ]. Factor weights were dynamically re-normalized over available inputs to prevent artificial risk deflation.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Section 2: Official Warnings */}
          <div className="p-6 bg-charcoal/80 border border-white/10 rounded-3xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Official Warnings & Directives</span>
              </h3>
              <span className="text-xs font-mono text-jatayu-muted">
                {actionPlan.officialDisasterWarnings.length} Bulletin(s)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {actionPlan.officialDisasterWarnings.map((w, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-obsidian/70 border border-white/10 rounded-2xl flex flex-col justify-between space-y-2"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-mono font-bold uppercase text-jatayu-muted">
                        {w.authority}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[9px] font-mono font-black uppercase text-slate-950"
                        style={{ backgroundColor: w.colorCode }}
                      >
                        {w.severity.replace('WARNING_', '')}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-white font-sans leading-snug">
                      {w.headline}
                    </h4>
                  </div>
                  <div className="text-[10px] font-mono text-jatayu-muted">
                    Valid until: {new Date(w.effectiveUntil).toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Recommended Preparedness Actions */}
          <div className="p-6 bg-charcoal/80 border border-white/10 rounded-3xl space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Recommended Preparedness Actions</span>
              </h3>
              <div className="flex items-center gap-1 bg-obsidian/70 p-1 rounded-xl border border-white/10">
                {(['immediate', 'shortTerm', 'contingency'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveChecklistTab(tab)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                      activeChecklistTab === tab
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-jatayu-muted hover:text-white'
                    }`}
                  >
                    {tab.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {actionPlan.recommendedPreparednessActions[activeChecklistTab].map((action, i) => (
                <div
                  key={i}
                  className="p-4 bg-obsidian/60 border border-white/10 rounded-2xl flex items-start gap-3"
                >
                  <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 font-mono font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <p className="text-xs text-jatayu-primary font-sans leading-relaxed">
                    {action}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Section 4: Verified Emergency Shelters & Hospitals */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Shelters */}
            <div className="p-6 bg-charcoal/80 border border-white/10 rounded-3xl space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-400" />
                  <span>Verified Emergency Shelters</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-950 text-amber-300 border border-amber-500/40">
                  VACANCY UNKNOWN
                </span>
              </div>
              <p className="text-[11px] text-jatayu-muted font-sans">
                Only documented civil defense shelters are shown. Government schools unapproved for shelters are strictly excluded.
              </p>

              <div className="space-y-2.5">
                {actionPlan.verifiedEmergencyShelters.map((s) => (
                  <div key={s.id} className="p-3.5 bg-obsidian/70 border border-white/10 rounded-2xl flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-bold text-white">{s.name}</h4>
                      <p className="text-[11px] text-jatayu-muted font-sans mt-0.5">{s.address}</p>
                      <div className="flex items-center gap-3 text-[10px] font-mono text-emerald-400 mt-1.5">
                        <span>{s.distanceKm} km away</span>
                        <span>•</span>
                        <span className="text-jatayu-muted">{s.officialAuthoritySource}</span>
                      </div>
                    </div>
                    <a
                      href={`tel:${s.contactPhone}`}
                      className="px-3 py-1.5 bg-dark-emerald/70 hover:bg-dark-emerald text-emerald-300 border border-emerald-500/40 rounded-xl text-[11px] font-mono font-bold flex items-center gap-1.5 flex-shrink-0"
                    >
                      <Phone className="w-3 h-3" />
                      <span>CALL</span>
                    </a>
                  </div>
                ))}
              </div>
            </div>

            {/* Government Hospitals */}
            <div className="p-6 bg-charcoal/80 border border-white/10 rounded-3xl space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2">
                  <HeartPulse className="w-4 h-4 text-red-400" />
                  <span>Verified Government Hospitals</span>
                </h3>
                <span className="text-xs font-mono text-jatayu-muted">
                  {actionPlan.verifiedGovernmentHospitals.length} Facilities
                </span>
              </div>
              <p className="text-[11px] text-jatayu-muted font-sans">
                Designated public trauma and emergency surgical facilities.
              </p>

              <div className="space-y-2.5">
                {actionPlan.verifiedGovernmentHospitals.map((h) => (
                  <div key={h.id} className="p-3.5 bg-obsidian/70 border border-white/10 rounded-2xl flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-white">{h.name}</h4>
                        {h.hasEmergencyTraumaCare && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-red-950 text-red-300 border border-red-500/40">
                            TRAUMA
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-jatayu-muted font-sans mt-0.5">{h.address}</p>
                      <div className="text-[10px] font-mono text-emerald-400 mt-1.5">
                        {h.distanceKm} km away
                      </div>
                    </div>
                    <a
                      href={`tel:${h.contactPhone}`}
                      className="px-3 py-1.5 bg-red-950/60 hover:bg-red-950 text-red-300 border border-red-500/40 rounded-xl text-[11px] font-mono font-bold flex items-center gap-1.5 flex-shrink-0"
                    >
                      <Phone className="w-3 h-3" />
                      <span>{h.contactPhone}</span>
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Section 5: Evacuation Route Corridor Advice */}
          {actionPlan.evacuationRouteAdvice.recommendedRoute && (
            <div className="p-6 bg-gradient-to-r from-emerald-950/70 via-charcoal/80 to-slate-950 border border-emerald-500/40 rounded-3xl space-y-4 shadow-[0_0_25px_rgba(0,217,154,0.15)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase bg-emerald-500 text-slate-950 flex items-center gap-1.5 w-fit">
                  <Navigation className="w-3.5 h-3.5" />
                  <span>RECOMMENDED LOWER-RISK EVACUATION CORRIDOR</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950 text-amber-300 border border-amber-500/40">
                    {actionPlan.evacuationRouteAdvice.roadConditionStatus || 'PASSABILITY UNVERIFIED'}
                  </span>
                  <span className="text-xs font-mono text-emerald-300 font-bold">
                    {actionPlan.evacuationRouteAdvice.recommendedRoute.distanceKm} KM · ~{actionPlan.evacuationRouteAdvice.recommendedRoute.estimatedMinutes} MINS
                  </span>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-white font-sans">
                  Target Staging Hub: {actionPlan.evacuationRouteAdvice.recommendedRoute.targetFacilityName}
                </h4>
                <p className="text-xs text-jatayu-secondary font-sans mt-1">
                  {actionPlan.evacuationRouteAdvice.recommendedRoute.whyConsideredLowerRisk}
                </p>
              </div>

              {/* Alternative Route Corridor Comparison (P1.3) */}
              {actionPlan.evacuationRouteAdvice.alternativeRouteComparisons &&
                actionPlan.evacuationRouteAdvice.alternativeRouteComparisons.length > 0 && (
                  <div className="mt-3 space-y-2">
                    <div className="text-xs font-mono font-bold uppercase text-jatayu-muted flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Alternative Corridor Feasibility Comparison (P1.3)</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {actionPlan.evacuationRouteAdvice.alternativeRouteComparisons.map((alt) => (
                        <div
                          key={alt.routeId}
                          className={`p-3 rounded-2xl border text-xs font-sans ${
                            alt.isRecommended
                              ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                              : 'bg-obsidian/70 border-white/10 text-jatayu-secondary'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono font-bold">
                            <span className="text-white">{alt.name}</span>
                            <span
                              className={`px-1.5 py-0.2 rounded text-[9px] ${
                                alt.isRecommended
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                              }`}
                            >
                              {alt.hazardExposureLevel?.replace(/_/g, ' ') || 'ALTERNATIVE'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-[10px] font-mono text-jatayu-muted mt-1.5">
                            <span>{alt.distanceKm} km</span>
                            <span>•</span>
                            <span>~{alt.durationMinutes} mins</span>
                            <span>•</span>
                            <span>{alt.causewayCrossingsCount} water crossing(s)</span>
                          </div>
                          <p className="text-[11px] mt-1.5 leading-snug">
                            {alt.rankingRationale}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Critical Safety Notice & Disclaimer */}
              <div className="p-3.5 bg-amber-950/60 border border-amber-500/50 rounded-2xl text-[11px] text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <div className="space-y-1 font-sans">
                  <div className="font-mono font-bold uppercase tracking-wider text-amber-300">
                    LIFE SAFETY DIRECTIVE: TURN AROUND, DON'T DROWN
                  </div>
                  <div>
                    {actionPlan.evacuationRouteAdvice.recommendedRoute.disclaimer}
                  </div>
                  <div className="text-[10px] text-amber-300/80 font-mono pt-0.5">
                    Live road conditions, water depth, and bridge integrity are unmonitored in real-time. Follow statutory on-ground orders from NDRF, SDRF, and Police.
                  </div>
                </div>
              </div>

              {onNavigateToSafeRoute && (
                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => onNavigateToSafeRoute()}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-2"
                  >
                    <span>OPEN INTERACTIVE MAP NAVIGATION</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Section 6: Emergency Helplines Quick-Dial Bar */}
          <div className="p-6 bg-charcoal/80 border border-white/10 rounded-3xl space-y-3">
            <h3 className="text-sm font-mono font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-400" />
              <span>Verified 24x7 Emergency Helplines</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {actionPlan.relevantEmergencyHelplines.map((h, i) => (
                <a
                  key={i}
                  href={`tel:${h.number}`}
                  className="p-3 bg-obsidian/70 hover:bg-white/5 border border-white/10 rounded-2xl text-center space-y-1 transition-all group"
                >
                  <div className="text-lg font-mono font-black text-emerald-400 group-hover:text-emerald-300">
                    {h.number}
                  </div>
                  <div className="text-[10px] font-sans text-white font-bold leading-tight">
                    {h.agency}
                  </div>
                  <div className="text-[9px] font-mono text-jatayu-muted truncate">
                    {h.recommendedFor}
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* Section 7: Source Attribution, Freshness & Disclaimers */}
          <div className="p-5 bg-obsidian/60 border border-white/10 rounded-2xl space-y-2 text-[11px] font-sans text-jatayu-muted leading-relaxed">
            <div className="flex items-center justify-between text-xs font-mono text-jatayu-secondary border-b border-white/10 pb-2">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Last Updated: {new Date(actionPlan.lastUpdatedTimestamp).toLocaleString()}</span>
              </span>
              <span>Completeness: {actionPlan.dataFreshness.completenessScorePercent}%</span>
            </div>
            <div>
              <span className="font-bold text-white">Authoritative Sources: </span>
              {actionPlan.officialInformationSources.map((s) => s.sourceName).join(' · ')}
            </div>
            <div className="pt-1">
              <span className="font-bold text-amber-300">Important Limitations: </span>
              {actionPlan.limitationsAndUncertainties.join(' ')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
