import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Flame,
  Wind,
  Droplets,
  Mountain,
  Sun,
  Activity,
  CloudLightning,
  Waves,
  Snowflake,
  ShieldAlert,
  Info,
  RefreshCw,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  MapPin,
  Compass
} from 'lucide-react';
import {
  HazardType,
  MultiHazardSummaryResponse,
  HazardSeverity
} from '../../types/multi-hazard.types';
import { getMultiHazardSummary } from '../../services/hazard';
import { NavigationTab } from '../../types';

interface MultiHazardDashboardProps {
  initialLocation?: { name: string; lat: number; lon: number };
  onSelectTab?: (tab: NavigationTab) => void;
  onSelectHazardForActionPlan?: (hazardType: HazardType) => void;
}

interface LocationPreset {
  name: string;
  state: string;
  lat: number;
  lon: number;
  description: string;
  primaryRisk: string;
}

const PAN_INDIA_PRESETS: LocationPreset[] = [
  {
    name: 'Hyderabad Metropolitan Region',
    state: 'Telangana',
    lat: 17.3850,
    lon: 78.4867,
    description: 'Deccan Plateau urban sprawl, Musi basin inundation points',
    primaryRisk: 'Urban Inundation / Flash Floods'
  },
  {
    name: 'Shimla Urban Area',
    state: 'Himachal Pradesh',
    lat: 31.1048,
    lon: 77.1734,
    description: 'Steep Himalayan topography, GSI Zone IV/V high landslide susceptibility',
    primaryRisk: 'Slope Instability & Landslides'
  },
  {
    name: 'Wayanad Ghat Corridor',
    state: 'Kerala',
    lat: 11.6854,
    lon: 76.1320,
    description: 'Western Ghats rainforest slopes, extreme orographic rainfall belt',
    primaryRisk: 'Debris Flow & Saturated Slopes'
  },
  {
    name: 'Visakhapatnam Coastal Sector',
    state: 'Andhra Pradesh',
    lat: 17.6868,
    lon: 83.2185,
    description: 'Bay of Bengal cyclone corridor, maritime surge exposure',
    primaryRisk: 'Tropical Cyclones & Surge'
  },
  {
    name: 'Chennai Metropolitan Region',
    state: 'Tamil Nadu',
    lat: 13.0827,
    lon: 80.2707,
    description: 'Adyar/Cooum river basins, Coromandel storm surge and coastal deluge',
    primaryRisk: 'Coastal Inundation & Surges'
  },
  {
    name: 'Jaisalmer Desert Sector',
    state: 'Rajasthan',
    lat: 26.9157,
    lon: 70.9083,
    description: 'Thar arid zone, extreme diurnal heat and agricultural drought',
    primaryRisk: 'Heatwave & Drought'
  },
  {
    name: 'Guwahati Brahmaputra Sector',
    state: 'Assam',
    lat: 26.1445,
    lon: 91.7362,
    description: 'Brahmaputra alluvial floodplains, BIS Zone V highest seismic hazard',
    primaryRisk: 'Riverine Flooding & Seismic Zone V'
  },
  {
    name: 'Dehradun Foothills Sector',
    state: 'Uttarakhand',
    lat: 30.3165,
    lon: 78.0322,
    description: 'Shivalik foothills, cloudburst vulnerability and flash flooding',
    primaryRisk: 'Cloudburst & Flash Floods'
  },
  {
    name: 'Mumbai Urban Coast',
    state: 'Maharashtra',
    lat: 19.0760,
    lon: 72.8777,
    description: 'Mithi river catchment, high-tide monsoon urban stagnation',
    primaryRisk: 'Tidal Compound Flooding'
  },
  {
    name: 'Bhubaneswar Coastal Belt',
    state: 'Odisha',
    lat: 20.2961,
    lon: 85.8245,
    description: 'Mahanadi delta fringe, high-frequency Bay of Bengal cyclone landfall',
    primaryRisk: 'Cyclones & Delta Flooding'
  }
];

type HazardCategory = 'ALL' | 'METEOROLOGICAL' | 'HYDRO_COASTAL' | 'GEOLOGICAL' | 'BIOPHYSICAL';

export const MultiHazardDashboard: React.FC<MultiHazardDashboardProps> = ({
  initialLocation = { name: 'Hyderabad Metropolitan Region', lat: 17.3850, lon: 78.4867 },
  onSelectTab,
  onSelectHazardForActionPlan,
}) => {
  const [currentLocation, setCurrentLocation] = useState(initialLocation);
  const [data, setData] = useState<MultiHazardSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<HazardCategory>('ALL');
  const [expandedHazard, setExpandedHazard] = useState<HazardType | null>(null);

  const fetchHazards = async (loc: { name: string; lat: number; lon: number }) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getMultiHazardSummary(loc.lat, loc.lon, loc.name);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to retrieve multi-hazard assessment');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHazards(currentLocation);
  }, [currentLocation.lat, currentLocation.lon]);

  const handleSelectPreset = (preset: LocationPreset) => {
    setCurrentLocation({
      name: preset.name,
      lat: preset.lat,
      lon: preset.lon,
    });
  };

  const getHazardIcon = (type: HazardType) => {
    switch (type) {
      case 'FLOOD':
        return <Waves className="w-5 h-5 text-blue-400" />;
      case 'CYCLONE':
        return <Wind className="w-5 h-5 text-teal-400" />;
      case 'HEATWAVE':
        return <Sun className="w-5 h-5 text-amber-400" />;
      case 'FOREST_FIRE':
        return <Flame className="w-5 h-5 text-red-500" />;
      case 'LANDSLIDE':
        return <Mountain className="w-5 h-5 text-amber-600" />;
      case 'DROUGHT':
        return <Droplets className="w-5 h-5 text-orange-400" />;
      case 'EARTHQUAKE':
        return <Activity className="w-5 h-5 text-purple-400" />;
      case 'THUNDERSTORM':
      case 'LIGHTNING':
        return <CloudLightning className="w-5 h-5 text-yellow-400" />;
      case 'TSUNAMI':
        return <Compass className="w-5 h-5 text-cyan-400" />;
      case 'COLD_WAVE':
        return <Snowflake className="w-5 h-5 text-sky-300" />;
      default:
        return <AlertTriangle className="w-5 h-5 text-amber-400" />;
    }
  };

  const getSeverityBadge = (sev: HazardSeverity) => {
    switch (sev) {
      case 'CRITICAL':
        return <span className="px-2.5 py-1 text-xs font-bold rounded bg-red-950/80 text-red-300 border border-red-500/50">CRITICAL</span>;
      case 'HIGH':
        return <span className="px-2.5 py-1 text-xs font-bold rounded bg-orange-950/80 text-orange-300 border border-orange-500/50">HIGH</span>;
      case 'ELEVATED':
        return <span className="px-2.5 py-1 text-xs font-bold rounded bg-amber-950/80 text-amber-300 border border-amber-500/50">ELEVATED</span>;
      case 'GUARDED':
        return <span className="px-2.5 py-1 text-xs font-bold rounded bg-blue-950/80 text-blue-300 border border-blue-500/50">GUARDED</span>;
      case 'LOW':
        return <span className="px-2.5 py-1 text-xs font-bold rounded bg-emerald-950/80 text-emerald-300 border border-emerald-500/50">LOW</span>;
      default:
        return <span className="px-2.5 py-1 text-xs font-bold rounded bg-slate-800 text-slate-300 border border-slate-600">UNKNOWN</span>;
    }
  };

  const filteredHazards = useMemo(() => {
    if (!data?.activeHazards) return [];
    return data.activeHazards.filter(h => {
      if (selectedCategory === 'ALL') return true;
      if (selectedCategory === 'METEOROLOGICAL') {
        return ['HEATWAVE', 'THUNDERSTORM', 'LIGHTNING', 'COLD_WAVE'].includes(h.hazardType);
      }
      if (selectedCategory === 'HYDRO_COASTAL') {
        return ['FLOOD', 'CYCLONE', 'TSUNAMI'].includes(h.hazardType);
      }
      if (selectedCategory === 'GEOLOGICAL') {
        return ['EARTHQUAKE', 'LANDSLIDE'].includes(h.hazardType);
      }
      if (selectedCategory === 'BIOPHYSICAL') {
        return ['FOREST_FIRE', 'DROUGHT'].includes(h.hazardType);
      }
      return true;
    });
  }, [data, selectedCategory]);

  const severityCounts = useMemo(() => {
    if (!data?.activeHazards) return { CRITICAL: 0, HIGH: 0, ELEVATED: 0, GUARDED: 0, LOW: 0 };
    return data.activeHazards.reduce(
      (acc, h) => {
        acc[h.severity] = (acc[h.severity] || 0) + 1;
        return acc;
      },
      { CRITICAL: 0, HIGH: 0, ELEVATED: 0, GUARDED: 0, LOW: 0 } as Record<string, number>
    );
  }, [data]);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-6 space-y-6 text-slate-200">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 shadow-xl relative overflow-hidden backdrop-blur-md">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-600/10 via-amber-600/5 to-transparent rounded-full pointer-events-none blur-3xl -z-10" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/30">
                PAN-INDIA MULTI-HAZARD INTELLIGENCE
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                10 MAJOR HAZARD DOMAINS (11 SUB-DOMAINS)
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
              <ShieldAlert className="w-8 h-8 text-amber-400" />
              Unified Multi-Hazard Operational Matrix
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-3xl">
              Coordinated pan-India early warning integrating IMD meteorological criteria, GSI landslide susceptibility, 
              USGS real-time seismology, NASA FIRMS thermal telemetry, and INCOIS coastal surveillance.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchHazards(currentLocation)}
              disabled={isLoading}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 flex items-center gap-2 text-sm font-medium transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-400' : ''}`} />
              Refresh Feeds
            </button>
          </div>
        </div>

        {/* Location Selector Bar */}
        <div className="mt-6 pt-5 border-t border-slate-800">
          <div className="flex items-center gap-2 mb-3">
            <MapPin className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Select Monitored Ecological / Municipal Zone:
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {PAN_INDIA_PRESETS.map((preset) => {
              const isSelected = currentLocation.name === preset.name;
              return (
                <button
                  key={preset.name}
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 border ${
                    isSelected
                      ? 'bg-blue-600/30 text-blue-200 border-blue-500 shadow-sm shadow-blue-500/20'
                      : 'bg-slate-800/80 text-slate-400 border-slate-700/80 hover:bg-slate-700/80 hover:text-slate-200'
                  }`}
                  title={`${preset.state} — ${preset.description}`}
                >
                  <span>{preset.name.split(' ')[0]}</span>
                  <span className="text-[10px] opacity-60">({preset.state})</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Multi-Hazard Scientific Rigor Note */}
      <div className="bg-blue-950/30 border border-blue-800/40 rounded-xl p-4 flex items-start gap-3 text-xs text-blue-200/90 leading-relaxed">
        <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-blue-100 font-semibold block mb-0.5">
            Strict Scientific Non-Averaging Principle & Zero Predictive Seismology:
          </strong>
          JATAYU explicitly avoids averaging incompatible hazard dimensions into an unscientific composite index. 
          Earthquakes carry zero speculative predictive probabilities (showing observed USGS focal depths, MMI attenuation, and BIS IS 1893:2016 zones). 
          Floods, cyclones, heatwaves, and landslides retain their distinct physical metrics and specialized IMD/GSI thresholds.
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-950/60 border border-red-500/50 rounded-xl p-4 flex items-center gap-3 text-sm text-red-200">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <span>Error loading multi-hazard matrix: {error}</span>
        </div>
      )}

      {/* Location Telemetry & Summary Counters */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="bg-slate-900/80 border border-slate-800 p-3 rounded-lg col-span-2">
          <span className="text-[10px] font-mono uppercase text-slate-400">Current Target Sector</span>
          <div className="text-sm font-bold text-white truncate mt-0.5">{currentLocation.name}</div>
          <div className="text-[10px] font-mono text-slate-400 mt-1">
            {currentLocation.lat.toFixed(4)}°N, {currentLocation.lon.toFixed(4)}°E
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-3 rounded-lg">
          <span className="text-[10px] font-mono uppercase text-red-400">Critical Hazards</span>
          <div className="text-xl font-bold text-red-400 mt-0.5">{severityCounts.CRITICAL || 0}</div>
          <span className="text-[9px] text-slate-500">Immediate threat</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-3 rounded-lg">
          <span className="text-[10px] font-mono uppercase text-orange-400">High Severity</span>
          <div className="text-xl font-bold text-orange-400 mt-0.5">{severityCounts.HIGH || 0}</div>
          <span className="text-[9px] text-slate-500">Active monitoring</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-3 rounded-lg">
          <span className="text-[10px] font-mono uppercase text-amber-400">Elevated</span>
          <div className="text-xl font-bold text-amber-400 mt-0.5">{severityCounts.ELEVATED || 0}</div>
          <span className="text-[9px] text-slate-500">Advisory status</span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 p-3 rounded-lg">
          <span className="text-[10px] font-mono uppercase text-emerald-400">Guarded / Low</span>
          <div className="text-xl font-bold text-emerald-400 mt-0.5">
            {(severityCounts.GUARDED || 0) + (severityCounts.LOW || 0)}
          </div>
          <span className="text-[9px] text-slate-500">Baseline normal</span>
        </div>
      </div>

      {/* Compound Hazard Interactions Section */}
      {data?.compoundInteractions && data.compoundInteractions.length > 0 && (
        <div className="bg-slate-900/90 border border-amber-600/40 rounded-xl p-5 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-300">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  Compound Hazard Interactions & Cascading Risks
                </h2>
                <p className="text-xs text-slate-400">
                  Cross-domain synergy where co-occurring phenomena amplify overall structural or human peril.
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {data.compoundInteractions.length} COMPOUND THREATS DETECTED
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.compoundInteractions.map((ci) => (
              <div
                key={ci.id}
                className="bg-slate-950/70 border border-amber-500/30 rounded-lg p-4 space-y-3 relative overflow-hidden"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-950/80 text-amber-300 border border-amber-500/50">
                      {ci.primaryHazard} + {ci.secondaryHazard}
                    </span>
                    <span className="text-xs font-semibold text-slate-300">
                      {ci.relationship}
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                    ci.severityAmplification === 'SEVERE'
                      ? 'bg-red-950/80 text-red-300 border border-red-500/40'
                      : 'bg-orange-950/80 text-orange-300 border border-orange-500/40'
                  }`}>
                    {ci.severityAmplification} AMPLIFICATION
                  </span>
                </div>

                <div className="text-sm font-medium text-white">{ci.compoundingEffect}</div>

                <div className="text-xs text-slate-300 bg-slate-900/60 p-2.5 rounded border border-slate-800">
                  <span className="text-slate-400 font-semibold block text-[11px] mb-0.5">Physical Evidence:</span>
                  {ci.evidence}
                </div>

                <div className="text-[11px] font-mono text-amber-400/90 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span>Trigger: {ci.triggerCriteria}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Hazard Category Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 mr-2">Filter Matrix:</span>
        {(['ALL', 'METEOROLOGICAL', 'HYDRO_COASTAL', 'GEOLOGICAL', 'BIOPHYSICAL'] as HazardCategory[]).map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              selectedCategory === cat
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-700'
            }`}
          >
            {cat.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Multi-Hazard Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredHazards.map((hazard) => {
          const isExpanded = expandedHazard === hazard.hazardType;
          return (
            <div
              key={hazard.hazardType}
              className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow hover:border-slate-700 transition-all flex flex-col justify-between"
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-slate-800 border border-slate-700">
                      {getHazardIcon(hazard.hazardType)}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        {hazard.hazardType.replace('_', ' ')}
                      </h3>
                      <span className="text-[10px] font-mono uppercase text-slate-400 block">
                        {hazard.assessmentType.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>
                  <div>{getSeverityBadge(hazard.severity)}</div>
                </div>

                {/* Headline & Summary */}
                <div className="text-sm font-semibold text-slate-200 mb-1.5">
                  {hazard.headline}
                </div>
                <p className="text-xs text-slate-400 line-clamp-3 mb-4 leading-relaxed">
                  {hazard.summary}
                </p>

                {/* Key Measurement Chips */}
                <div className="space-y-1.5 mb-4">
                  {hazard.riskFactors.slice(0, 3).map((factor) => (
                    <div
                      key={factor.factorId}
                      className="flex items-center justify-between text-xs bg-slate-950/60 px-2.5 py-1.5 rounded border border-slate-800/80 font-mono"
                    >
                      <span className="text-slate-400 text-[11px] truncate max-w-[210px]" title={factor.factorName}>{factor.factorName}</span>
                      <span className="font-semibold text-slate-200 text-[11px]">
                        {typeof factor.rawValue === 'number' ? factor.rawValue.toFixed(1) : factor.rawValue} {factor.unit}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-slate-800 space-y-4 animate-in fade-in-50 duration-200 text-xs">
                    {/* All Factors */}
                    <div>
                      <h4 className="font-semibold text-slate-300 uppercase tracking-wider text-[11px] mb-2">
                        Comprehensive Telemetry & Evaluation Factors:
                      </h4>
                      <div className="space-y-2">
                        {hazard.riskFactors.map((rf) => (
                          <div key={rf.factorId} className="bg-slate-950/80 p-2 rounded border border-slate-800">
                            <div className="flex justify-between font-mono text-[11px]">
                              <span className="text-slate-300 font-semibold">{rf.factorName}</span>
                              <span className="text-blue-300">{rf.rawValue} {rf.unit}</span>
                            </div>
                            <div className="text-slate-400 text-[10px] mt-0.5">{rf.basis}</div>
                            {rf.threshold && (
                              <div className="text-amber-400/80 text-[10px] mt-0.5">Threshold: {rf.threshold}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Scientific Methodology */}
                    <div className="bg-slate-950/80 p-2.5 rounded border border-slate-800">
                      <span className="text-slate-400 font-semibold block text-[10px] uppercase mb-0.5">
                        Scientific Methodology ({hazard.methodologyVersion}):
                      </span>
                      <p className="text-slate-300 text-[11px] leading-relaxed">{hazard.methodology}</p>
                    </div>

                    {/* Official NDMA / IMD Actions */}
                    {hazard.recommendedActions && hazard.recommendedActions.length > 0 && (
                      <div>
                        <h4 className="font-semibold text-amber-300 uppercase tracking-wider text-[11px] mb-2">
                          Standard NDMA Directives:
                        </h4>
                        <ul className="space-y-1.5 list-disc list-inside text-slate-300 text-[11px]">
                          {hazard.recommendedActions.map((action, idx) => (
                            <li key={idx} className="leading-snug">
                              <span className="font-semibold text-amber-400">[{action.priority}]</span> {action.actionText}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Data Freshness & Provenance */}
                    <div className="text-[10px] font-mono text-slate-500 pt-1">
                      <div>Freshness: {hazard.dataFreshness}</div>
                      <div>Sources: {hazard.sourceAttribution.map(s => s.sourceName).join(', ')}</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <button
                  onClick={() => setExpandedHazard(isExpanded ? null : hazard.hazardType)}
                  className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1 transition-colors"
                >
                  {isExpanded ? (
                    <>Less Details <ChevronUp className="w-3.5 h-3.5" /></>
                  ) : (
                    <>Inspect Factors <ChevronDown className="w-3.5 h-3.5" /></>
                  )}
                </button>

                <button
                  onClick={() => {
                    if (onSelectHazardForActionPlan) {
                      onSelectHazardForActionPlan(hazard.hazardType);
                    }
                    if (onSelectTab) {
                      onSelectTab('actionplan');
                    }
                    if (typeof window !== 'undefined') {
                      window.location.hash = 'actionplan';
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  Action Plan
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
