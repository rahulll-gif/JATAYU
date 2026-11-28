import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Send,
  Bot,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ExternalLink,
} from 'lucide-react';
import {
  AIChatMessage,
  CurrentWeatherObservation,
  WeatherForecastResponse,
  IndicativeFloodRiskAssessment,
  AlertFeedResponse,
} from '../../types';
import { sendAIChat } from '../../services/ai';
import { useLanguage } from '../../context/LanguageContext';

interface FloatingAssistantWidgetProps {
  location: { name: string; lat: number; lon: number };
  weather?: CurrentWeatherObservation | null;
  forecast?: WeatherForecastResponse | null;
  riskAssessment?: IndicativeFloodRiskAssessment | null;
  alertFeed?: AlertFeedResponse | null;
  onOpenFullPage?: () => void;
}

// Language speech recognition and synthesis mapping
const speechLangMap: Record<string, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
};

// Strips out any markdown symbols like **, ###, bullets, for clean voice reading
function cleanTextForSpeech(text: string): string {
  return text
    .replace(/[*#_~`]/g, '')
    .replace(/\[.*?\]\(.*?\)/g, '')
    .replace(/•/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Clean text for visual rendering without raw markdown asterisks or headings
function formatCleanText(text: string): React.ReactNode {
  const cleaned = text
    .replace(/\*\*/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\*\s+/gm, '• ');

  const paragraphs = cleaned.split('\n\n');

  return (
    <div className="space-y-2.5">
      {paragraphs.map((para, pIdx) => {
        const lines = para.split('\n');
        return (
          <p key={pIdx} className="leading-relaxed">
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderHighlightedText(line)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

// Highlight numbers, helplines and temperatures with clean subtle badges
function renderHighlightedText(text: string): React.ReactNode {
  const parts = text.split(/(\b(?:112|1070|1077|108)\b|\b\d+(?:\.\d+)?°C\b|\b\d+(?:\.\d+)?\s*km\/h\b|\b\d+(?:\.\d+)?\s*mm\/h\b)/g);
  return parts.map((part, idx) => {
    if (['112', '1070', '1077', '108'].includes(part)) {
      return (
        <span
          key={idx}
          className="inline-block px-1.5 py-0.2 mx-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono font-semibold text-[11px] border border-emerald-500/30"
        >
          {part}
        </span>
      );
    }
    if (/°C|km\/h|mm\/h/.test(part)) {
      return (
        <span key={idx} className="font-semibold text-emerald-200">
          {part}
        </span>
      );
    }
    return part;
  });
}

export const FloatingAssistantWidget: React.FC<FloatingAssistantWidgetProps> = ({
  location,
  weather,
  forecast,
  riskAssessment,
  alertFeed,
  onOpenFullPage,
}) => {
  const { language, setLanguage } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [messages, setMessages] = useState<AIChatMessage[]>([
    {
      role: 'assistant',
      content: 'Hello! I am your JATAYU Weather Assistant.\n\nYou can ask me questions about current weather, cyclone alerts, rain forecasts, or emergency helplines by typing or speaking in English, Telugu, Hindi, or Tamil. How can I help you today?',
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const handleSendRef = useRef<(text?: string) => Promise<void>>(async () => {});
  const currentTranscriptRef = useRef<string>('');
  const silenceTimerRef = useRef<any>(null);
  const isSentRef = useRef<boolean>(false);

  // Stop voice synthesis
  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, []);

  // Text-To-Speech with Google/browser native voices
  const speakText = useCallback(
    (text: string, lang = language) => {
      if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }

      window.speechSynthesis.cancel();

      const plainText = cleanTextForSpeech(text);
      if (!plainText) return;

      const utterance = new SpeechSynthesisUtterance(plainText);
      const targetLang = speechLangMap[lang] || 'en-IN';
      utterance.lang = targetLang;
      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      // Select preferred voice for language (prefers Google voices if available)
      const voices = window.speechSynthesis.getVoices();
      const bestVoice =
        voices.find((v) => v.lang === targetLang && v.name.includes('Google')) ||
        voices.find((v) => v.lang === targetLang) ||
        voices.find((v) => v.lang.startsWith(targetLang.split('-')[0]));

      if (bestVoice) {
        utterance.voice = bestVoice;
      }

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [language, voiceEnabled]
  );

  const handleSend = async (customText?: string) => {
    const textToSend = customText || input;
    if (!textToSend.trim() || isLoading) return;

    stopSpeaking();
    setVoiceError(null);

    const newMessages: AIChatMessage[] = [
      ...messages,
      { role: 'user', content: textToSend.trim() },
    ];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    const telemetryContext = {
      location: location.name,
      latitude: location.lat,
      longitude: location.lon,
      weather: weather
        ? {
            temperatureC: weather.temperatureC,
            apparentTemperatureC: weather.apparentTemperatureC,
            precipitationMm: weather.precipitationMm,
            condition: weather.weatherDescription,
            windSpeedKmh: weather.windSpeedKmh,
            relativeHumidityPercent: weather.relativeHumidityPercent,
            surfacePressureHpa: weather.surfacePressureHpa,
          }
        : null,
      forecast: forecast
        ? {
            next24hRainfallMm: forecast.accumulations?.next24hRainfallMm,
            saturationTier: forecast.soilProfile?.saturationTier,
          }
        : null,
      floodRisk: riskAssessment
        ? {
            score: riskAssessment.riskScore,
            category: riskAssessment.overallRiskLevel,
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

    try {
      const response = await sendAIChat(
        newMessages,
        telemetryContext,
        language
      );
      setMessages((prev) => [...prev, response.message]);

      // Automatically speak the response in the chosen language
      if (voiceEnabled && response.message?.content) {
        speakText(response.message.content, language);
      }
    } catch (err: any) {
      const fallbackContent = `Unable to retrieve live update. For immediate emergency help, please call 112 or 1070.`;
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: fallbackContent,
        },
      ]);
      if (voiceEnabled) {
        speakText(fallbackContent, language);
      }
    } finally {
      setIsLoading(false);
    }
  };

  handleSendRef.current = handleSend;

  // Start speech recognition dynamically
  const startListening = () => {
    setVoiceError(null);
    stopSpeaking();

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
      } catch {
        // Ignore
      }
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
        console.warn('[VoiceAssistant] Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          setIsListening(false);
          setVoiceError('Microphone blocked. Please click the lock or camera icon in your address bar to Allow microphone.');
        } else if (event.error === 'network') {
          setIsListening(false);
          setVoiceError('Speech service connection issue. Check internet or type your query below.');
        } else if (event.error === 'no-speech') {
          // In continuous mode, no-speech is non-fatal; notify gently without cutting off
          if (!currentTranscriptRef.current) {
            setVoiceError('Listening... Speak your weather question clearly.');
          }
        } else if (event.error !== 'aborted') {
          setIsListening(false);
          setVoiceError(`Voice input: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        // If voice captured words and hasn't sent them yet, send now!
        const textToSend = currentTranscriptRef.current.trim();
        if (textToSend && !isSentRef.current) {
          isSentRef.current = true;
          handleSendRef.current(textToSend);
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

          // Reset debounce timer on each spoken utterance
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
          }

          // Automatically send after 2 seconds of silence after speaking
          silenceTimerRef.current = setTimeout(() => {
            if (!isSentRef.current && currentTranscriptRef.current.trim()) {
              isSentRef.current = true;
              setIsListening(false);
              try {
                recognition.stop();
              } catch {}
              handleSendRef.current(currentTranscriptRef.current.trim());
            }
          }, 2000);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.warn('SpeechRecognition failed to start:', err);
      setIsListening(false);
      setVoiceError(err.message || 'Could not start speech recognition.');
    }
  };

  const toggleListening = () => {
    if (isListening) {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
      setIsListening(false);

      // When user clicks the mic button again to finish, immediately send what was heard!
      const textToSend = currentTranscriptRef.current.trim() || input.trim();
      if (textToSend && !isSentRef.current) {
        isSentRef.current = true;
        handleSendRef.current(textToSend);
      }
    } else {
      startListening();
    }
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      stopSpeaking();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }
      setIsListening(false);
    }
  }, [isOpen, stopSpeaking]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const suggestionChips = [
    { label: 'Current Weather', query: 'What is the current weather condition?' },
    { label: 'Cyclone Alert in AP', query: 'Are there any cyclone alerts in Andhra Pradesh coastal areas?' },
    { label: 'Rain Forecast', query: 'Will it rain today?' },
    { label: 'Emergency Helplines', query: 'What are the emergency helpline numbers in India?' },
  ];

  return (
    <>
      {/* Small Circular Launcher Icon (Not a wide button) */}
      <div className="fixed bottom-6 right-6 z-50">
        {!isOpen && (
          <button
            onClick={() => setIsOpen(true)}
            aria-label="Open JATAYU Assistant"
            title="Ask JATAYU Assistant"
            className="w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-950/60 hover:shadow-emerald-500/30 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer border border-emerald-400/40 relative group"
          >
            <Bot className="w-6 h-6 text-white" />
            <span className="absolute top-0 right-0 w-3 h-3 bg-emerald-300 rounded-full border-2 border-[#0d141e] animate-ping" />
            <span className="absolute top-0 right-0 w-3 h-3 bg-emerald-400 rounded-full border-2 border-[#0d141e]" />
          </button>
        )}
      </div>

      {/* Floating Popup Chat Window */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="JATAYU Assistant Chat"
          className="fixed bottom-6 right-4 sm:right-6 z-50 w-[360px] sm:w-[400px] max-w-[calc(100vw-32px)] h-[540px] max-h-[calc(100vh-100px)] flex flex-col rounded-2xl shadow-2xl overflow-hidden border border-emerald-500/30 bg-[#0d141e]/95 backdrop-blur-xl text-slate-100 animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-600/80 flex items-center justify-center text-white">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-semibold text-sm text-white">JATAYU Assistant</h3>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>Disaster & Weather Intelligence</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {/* Voice Mute/Unmute toggle */}
              <button
                onClick={() => {
                  if (isSpeaking) stopSpeaking();
                  setVoiceEnabled(!voiceEnabled);
                }}
                title={voiceEnabled ? 'Mute Voice Responses' : 'Enable Voice Responses'}
                className={`p-1.5 rounded-lg border transition-colors ${
                  voiceEnabled
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>

              {/* Language Selector */}
              <select
                aria-label="Select Language"
                value={language}
                onChange={(e) => {
                  stopSpeaking();
                  setLanguage(e.target.value as any);
                }}
                className="bg-slate-800 text-slate-200 text-xs rounded-lg px-2 py-1 border border-slate-700 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिंदी</option>
                <option value="ta">தமிழ்</option>
              </select>

              {/* Full Page Button */}
              {onOpenFullPage && (
                <button
                  onClick={() => {
                    stopSpeaking();
                    setIsOpen(false);
                    onOpenFullPage();
                  }}
                  title="Open Full Assistant Page"
                  className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Close Button */}
              <button
                onClick={() => {
                  stopSpeaking();
                  setIsOpen(false);
                }}
                title="Close"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 bg-slate-900/60 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {suggestionChips.map((chip, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(chip.query)}
                disabled={isLoading}
                className="whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] bg-slate-800 hover:bg-emerald-950/70 text-slate-300 hover:text-emerald-300 border border-slate-700 hover:border-emerald-500/40 transition-colors cursor-pointer flex-shrink-0"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 font-sans text-xs scroll-smooth">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-6 h-6 rounded-lg bg-emerald-900/60 border border-emerald-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Bot className="w-3.5 h-3.5 text-emerald-300" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl p-3 leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-none shadow-sm'
                      : 'bg-slate-900/90 text-slate-200 border border-slate-800 rounded-bl-none shadow-sm'
                  }`}
                >
                  {formatCleanText(msg.content)}
                  {msg.role === 'assistant' && voiceEnabled && (
                    <button
                      onClick={() => speakText(msg.content, language)}
                      title="Listen"
                      className="mt-2 text-slate-400 hover:text-emerald-300 flex items-center gap-1 text-[10px] transition-colors"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>Listen</span>
                    </button>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-2 justify-start">
                <div className="w-6 h-6 rounded-lg bg-emerald-900/60 border border-emerald-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Bot className="w-3.5 h-3.5 text-emerald-300 animate-pulse" />
                </div>
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl rounded-bl-none p-3 text-slate-400 flex items-center gap-2">
                  <span className="flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:0.2s]"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:0.4s]"></span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Checking weather...
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Active Voice / Listening Bar */}
          {isListening && (
            <div className="flex items-center justify-between px-3.5 py-1.5 bg-red-950/80 border-t border-red-500/30 text-[11px] text-red-200 font-mono">
              <span className="flex items-center gap-2 truncate max-w-[240px]">
                <span className="relative flex h-2 w-2 flex-shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                </span>
                <span className="truncate">
                  {input ? `Hearing: "${input}"` : 'Listening... Speak now'}
                </span>
              </span>
              <button
                type="button"
                onClick={toggleListening}
                className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-semibold cursor-pointer transition-colors flex-shrink-0"
              >
                Send Now
              </button>
            </div>
          )}

          {/* Active Speech Synthesizing Bar */}
          {isSpeaking && (
            <div className="flex items-center justify-between px-3.5 py-1.5 bg-emerald-950/80 border-t border-emerald-500/30 text-[11px] text-emerald-300 font-mono">
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 animate-bounce" />
                <span>Speaking reply...</span>
              </span>
              <button
                type="button"
                onClick={stopSpeaking}
                className="text-emerald-400 hover:text-white text-[10px] underline"
              >
                Stop
              </button>
            </div>
          )}

          {/* Voice Error Notification */}
          {voiceError && (
            <div className="flex items-center justify-between px-3.5 py-1.5 bg-amber-950/90 border-t border-amber-500/40 text-[11px] text-amber-200">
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

          {/* Input Bar with Voice asking button */}
          <div className="p-3 bg-slate-900/90 border-t border-slate-800">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-1.5"
            >
              <input
                ref={inputRef}
                type="text"
                placeholder={isListening ? 'Listening to your voice...' : 'Ask about weather or disasters...'}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isLoading}
                className={`flex-1 bg-slate-950 border ${
                  isListening ? 'border-red-500 ring-2 ring-red-500/40' : 'border-slate-800 focus:border-emerald-500'
                } rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors`}
              />

              {/* Voice Speech Recognition (Mic) */}
              <button
                type="button"
                onClick={toggleListening}
                title={isListening ? 'Stop listening' : 'Ask using your voice'}
                className={`p-2 rounded-xl transition-all cursor-pointer flex-shrink-0 ${
                  isListening
                    ? 'bg-red-600 text-white animate-pulse shadow-[0_0_12px_rgba(239,68,68,0.5)]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4 text-white" /> : <Mic className="w-4 h-4" />}
              </button>

              {/* Send Button */}
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                title="Send"
                className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer flex-shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
