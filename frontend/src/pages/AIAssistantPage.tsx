import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  BotMessageSquare,
  User,
  Server,
  Terminal,
  Activity,
  CloudRain,
  AlertTriangle,
  ShieldAlert,
  FileText,
  Mic,
  MicOff,
} from 'lucide-react';
import { SectionHeader } from '../components/common/SectionHeader';
import { Badge } from '../components/common/Badge';
import {
  AIChatMessage,
  AIStatusResponse,
  CurrentWeatherObservation,
  WeatherForecastResponse,
  IndicativeFloodRiskAssessment,
  AlertFeedResponse,
} from '../types';
import { getAIStatus, sendAIChat } from '../services/ai';
import { AuthContext } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { generateTacticalSitrep } from '../utils/sitrepGenerator';
import { SitrepExportModal } from '../components/sitrep/SitrepExportModal';

interface AIAssistantPageProps {
  location: { name: string; lat: number; lon: number };
  weather?: CurrentWeatherObservation | null;
  forecast?: WeatherForecastResponse | null;
  riskAssessment?: IndicativeFloodRiskAssessment | null;
  alertFeed?: AlertFeedResponse | null;
}

const speechLangMap: Record<string, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
};

export const AIAssistantPage: React.FC<AIAssistantPageProps> = ({
  location,
  weather,
  forecast,
  riskAssessment,
  alertFeed,
}) => {
  const authContext = React.useContext(AuthContext);
  const user = authContext?.user || null;
  const { t, language } = useLanguage();
  const [isSitrepModalOpen, setIsSitrepModalOpen] = useState(false);
  const [messages, setMessages] = useState<AIChatMessage[]>(() => [
    {
      role: 'assistant',
      content: t('ai.initialGreeting', { location: location.name, lat: location.lat.toFixed(4), lon: location.lon.toFixed(4) }),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AIStatusResponse | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const prevLocationRef = useRef(location.name);
  const recognitionRef = useRef<any>(null);
  const currentTranscriptRef = useRef<string>('');
  const silenceTimerRef = useRef<any>(null);
  const isSentRef = useRef<boolean>(false);

  const presetQueries = [
    t('ai.preset1'),
    t('ai.preset2'),
    t('ai.preset3'),
    t('ai.preset4'),
  ];

  useEffect(() => {
    getAIStatus()
      .then(setAiStatus)
      .catch((err) => console.warn('Failed to fetch AI status:', err));
  }, []);

  // Update internal location ref without inserting chat pollution
  useEffect(() => {
    prevLocationRef.current = location.name;
  }, [location]);

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSend = async (queryText?: string) => {
    const textToSend = queryText || input;
    if (!textToSend.trim() || isLoading) return;

    const newMessages: AIChatMessage[] = [
      ...messages,
      { role: 'user', content: textToSend.trim() },
    ];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      // Build rich operational telemetry payload
      const telemetryContext = {
        location: location.name,
        latitude: location.lat,
        longitude: location.lon,
        resolvedDistrict: alertFeed?.geographicResolution?.resolvedDistrict || null,
        weather: weather
          ? {
              temperatureC: weather.temperatureC,
              apparentTemperatureC: weather.apparentTemperatureC,
              precipitationMm: weather.precipitationMm,
              condition: weather.weatherDescription,
              windSpeedKmh: weather.windSpeedKmh,
              soilMoisture: weather.soilMoisture0To7cm,
            }
          : null,
        forecast: forecast
          ? {
              next24hRainfallMm: forecast.accumulations?.next24hRainfallMm,
              next72hRainfallMm: forecast.accumulations?.next72hRainfallMm,
              saturationTier: forecast.soilProfile?.saturationTier,
            }
          : null,
        floodRisk: riskAssessment
          ? {
              score: riskAssessment.riskScore,
              category: riskAssessment.overallRiskLevel,
              factors: riskAssessment.factors,
              summary: riskAssessment.explanation?.summary,
            }
          : null,
        alerts: alertFeed
          ? {
              activeCount: alertFeed.itemCount,
              alerts: (alertFeed.officialAlerts || []).map((a) => ({
                id: a.id,
                title: a.headline,
                severity: a.severity,
                district: a.affectedArea?.name,
              })),
            }
          : null,
      };

      const response = await sendAIChat(newMessages, telemetryContext, language);
      setMessages((prev) => [...prev, response.message]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Operational Communication Failure: ${err.message || 'Unknown network error'}.`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const startListening = () => {
    setVoiceError(null);
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError('Speech recognition is not supported in this browser. Please use Google Chrome or Microsoft Edge.');
      return;
    }

    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }

    currentTranscriptRef.current = '';
    isSentRef.current = false;

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = speechLangMap[language] || 'en-IN';

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceError(null);
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'not-allowed') {
          setIsListening(false);
          setVoiceError('Microphone blocked. Please allow microphone in address bar.');
        } else if (event.error === 'network') {
          setIsListening(false);
          setVoiceError('Speech connection issue. Check internet or type below.');
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setIsListening(false);
          setVoiceError(`Voice: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        const text = currentTranscriptRef.current.trim();
        if (text && !isSentRef.current) {
          isSentRef.current = true;
          handleSend(text);
        }
      };

      recognition.onresult = (event: any) => {
        let combined = '';
        for (let i = 0; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item && item[0]) {
            combined += (combined ? ' ' : '') + item[0].transcript.trim();
          }
        }
        const trimmed = combined.trim();
        if (trimmed) {
          currentTranscriptRef.current = trimmed;
          setInput(trimmed);
          setVoiceError(null);
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = setTimeout(() => {
            if (!isSentRef.current && currentTranscriptRef.current.trim()) {
              isSentRef.current = true;
              setIsListening(false);
              try { recognition.stop(); } catch {}
              handleSend(currentTranscriptRef.current.trim());
            }
          }, 2000);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      setIsListening(false);
      setVoiceError(err.message || 'Could not start voice input.');
    }
  };

  const toggleListening = () => {
    if (isListening) {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      setIsListening(false);
      const text = currentTranscriptRef.current.trim() || input.trim();
      if (text && !isSentRef.current) {
        isSentRef.current = true;
        handleSend(text);
      }
    } else {
      startListening();
    }
  };

  const riskLevel = riskAssessment?.overallRiskLevel ?? 'LOW';
  const riskColor =
    riskLevel === 'CRITICAL' || riskLevel === 'HIGH'
      ? 'text-red-300 bg-red-950/80 border-red-500/40'
      : riskLevel === 'ELEVATED' || riskLevel === 'GUARDED'
      ? 'text-amber-300 bg-amber-950/80 border-amber-500/40'
      : 'text-emerald-300 bg-emerald-950/80 border-emerald-500/40';

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t('ai.title')}
        subtitle={t('ai.subtitle', { location: location.name })}
        badge={<Badge variant="navy">{t('ai.badge')}</Badge>}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setIsSitrepModalOpen(true)}
              className="px-3.5 py-1.5 bg-dark-emerald/70 hover:bg-dark-emerald text-amber-300 border border-amber-500/40 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 shadow-[0_0_10px_rgba(245,158,11,0.15)] transition-all cursor-pointer"
              title="Export Tactical Situation Report"
            >
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('sitrep.exportBtn')}</span>
            </button>
            <span className="text-xs font-mono text-jatayu-muted">{t('ai.gateway')}</span>
            {aiStatus?.configured ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 shadow-[0_0_8px_rgba(0,217,154,0.2)]">
                {t('ai.active')} ({aiStatus.model})
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-amber-950/80 text-amber-300 border border-amber-500/40">
                {t('ai.scaffolding')}
              </span>
            )}
          </div>
        }
      />

      {/* Live Sector Operational Context Ribbon */}
      <div className="bento-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
          <span className="font-mono font-bold text-jatayu-primary">{location.name}</span>
          <span className="text-jatayu-muted font-mono">
            [{location.lat.toFixed(2)}°N, {location.lon.toFixed(2)}°E]
          </span>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          {/* Weather */}
          <div className="flex items-center gap-1.5 text-jatayu-secondary font-sans">
            <CloudRain className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {weather ? `${weather.weatherDescription} (${weather.precipitationMm} mm/h)` : 'Weather: Pending'}
            </span>
          </div>

          {/* Risk */}
          <div className={`px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-bold flex items-center gap-1.5 ${riskColor}`}>
            <ShieldAlert className="w-3 h-3" />
            <span>RISK: {riskAssessment ? `${riskAssessment.riskScore}/100 [${riskAssessment.overallRiskLevel}]` : 'N/A'}</span>
          </div>

          {/* Alerts */}
          <div className="flex items-center gap-1 text-jatayu-secondary font-mono">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>{alertFeed ? `${alertFeed.itemCount} IMD NOTICES` : '0 NOTICES'}</span>
          </div>
        </div>
      </div>

      {/* Gateway Information Callout */}
      {!aiStatus?.configured && (
        <div className="p-4 bg-surface-secondary/80 border border-white/12 rounded-2xl shadow-panel flex items-start gap-3.5 backdrop-blur-md">
          <Server className="w-5 h-5 text-emerald-400 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-jatayu-secondary leading-relaxed">
            <p className="font-bold uppercase tracking-wider text-[11px] text-jatayu-primary">
              {t('ai.unavailableTitle')}
            </p>
            <p className="mt-1">
              {t('ai.unavailableNotice')}
            </p>
          </div>
        </div>
      )}

      {/* Preset Operational Prompts */}
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-xs font-medium text-jatayu-accent mr-1 flex items-center gap-1.5 uppercase tracking-wider">
          <Terminal className="w-3.5 h-3.5" />
          Quick Queries:
        </span>
        {presetQueries.map((q, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(q)}
            disabled={isLoading}
            className="px-3.5 py-1.5 text-xs font-medium rounded-xl bg-surface-secondary border border-white/15 hover:border-emerald-400/50 hover:bg-emerald-950/40 text-jatayu-primary shadow-subtle transition-all cursor-pointer disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Terminal-Style Conversational Thread */}
      <div className="bento-card flex flex-col h-[520px] overflow-hidden">
        {/* Messages Scroll Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg, index) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={index}
                className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-xs font-mono ${
                    isUser
                      ? 'bg-gradient-to-r from-emerald-500 to-mint text-obsidian font-bold shadow-glow-emerald'
                      : 'bg-dark-emerald/90 border border-emerald-400/50 text-emerald-300 shadow-glow-emerald'
                  }`}
                >
                  {isUser ? <User className="w-4 h-4 text-obsidian" /> : <BotMessageSquare className="w-4 h-4 text-emerald-300" />}
                </div>

                <div
                  className={`p-4 rounded-2xl text-xs max-w-2xl leading-relaxed whitespace-pre-wrap font-sans ${
                    isUser
                      ? 'bg-emerald-950/80 border border-emerald-500/40 text-white shadow-subtle'
                      : 'bg-surface-secondary/90 border border-white/15 text-jatayu-primary shadow-panel'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })}
          {isLoading && (
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 py-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_#00D99A]"></span>
              <span>SYNTHESIZING OPERATIONAL BRIEFING WITH SECTOR TELEMETRY...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Listening Indicator Bar */}
        {isListening && (
          <div className="flex items-center justify-between px-4 py-2 bg-red-950/80 border-t border-red-500/30 text-xs text-red-200 font-mono">
            <span className="flex items-center gap-2 truncate max-w-xl">
              <span className="relative flex h-2 w-2 flex-shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="truncate">
                {input ? `Hearing: "${input}"` : 'Listening... Speak your weather question now'}
              </span>
            </span>
            <button
              type="button"
              onClick={toggleListening}
              className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer transition-colors flex-shrink-0"
            >
              Send Now
            </button>
          </div>
        )}

        {/* Voice Error Notice */}
        {voiceError && (
          <div className="flex items-center justify-between px-4 py-1.5 bg-amber-950/90 border-t border-amber-500/40 text-xs text-amber-200 font-sans">
            <span className="truncate">{voiceError}</span>
            <button
              type="button"
              onClick={() => setVoiceError(null)}
              className="text-amber-400 hover:text-white ml-2 text-xs font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {/* Chat Input Bar */}
        <div className="p-3.5 border-t border-white/12 bg-surface-secondary/90 flex items-center gap-3 backdrop-blur-md">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSend();
            }}
            aria-label={t('ai.inputPlaceholder')}
            placeholder={isListening ? 'Listening to your voice...' : t('ai.inputPlaceholder')}
            disabled={isLoading}
            className={`flex-1 bg-obsidian border ${
              isListening ? 'border-red-500 ring-2 ring-red-500/40' : 'border-white/20 focus:border-emerald-400'
            } rounded-xl px-4 py-2.5 text-xs text-jatayu-primary placeholder:text-jatayu-secondary outline-none font-sans transition-all shadow-inner`}
          />
          <button
            type="button"
            onClick={toggleListening}
            title={isListening ? 'Stop listening' : 'Ask using your voice'}
            className={`p-2.5 rounded-xl transition-all cursor-pointer flex-shrink-0 ${
              isListening
                ? 'bg-red-600 text-white animate-pulse shadow-[0_0_12px_rgba(239,68,68,0.5)]'
                : 'bg-surface-secondary hover:bg-slate-800 text-slate-300 hover:text-white border border-white/20'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4 text-white" /> : <Mic className="w-4 h-4" />}
          </button>
          <button
            onClick={() => handleSend()}
            disabled={isLoading || !input.trim()}
            className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-mint hover:from-emerald-400 hover:to-emerald-300 text-obsidian text-xs font-semibold rounded-xl flex items-center gap-2 disabled:opacity-40 transition-all shadow-glow-emerald cursor-pointer font-sans"
          >
            <Send className="w-4 h-4 text-obsidian" />
            <span>{t('ai.send')}</span>
          </button>
        </div>
      </div>

      <SitrepExportModal
        isOpen={isSitrepModalOpen}
        onClose={() => setIsSitrepModalOpen(false)}
        sitrepMarkdown={generateTacticalSitrep({
          location,
          weather: weather || null,
          forecast: forecast || null,
          riskAssessment: riskAssessment || null,
          alertFeed: alertFeed || null,
          language,
          user,
        })}
        locationName={location.name}
      />
    </div>
  );
};

export default AIAssistantPage;
