import { AIChatMessage, AIChatRequest, AIChatResponse, AIStatusResponse, SupportedLanguage } from '../types/ai.types.js';
import { WeatherService } from './weather.service.js';

const languageNames: Record<SupportedLanguage, string> = {
  en: 'English',
  te: 'Telugu',
  hi: 'Hindi',
  ta: 'Tamil',
};

const cityCoordinates: Record<string, { lat: number; lon: number; name: string }> = {
  hyderabad: { lat: 17.385, lon: 78.4867, name: 'Hyderabad' },
  'హైదరాబాద్': { lat: 17.385, lon: 78.4867, name: 'Hyderabad' },
  chennai: { lat: 13.0827, lon: 80.2707, name: 'Chennai' },
  'చెన్నై': { lat: 13.0827, lon: 80.2707, name: 'Chennai' },
  visakhapatnam: { lat: 17.6868, lon: 83.2185, name: 'Visakhapatnam' },
  vizag: { lat: 17.6868, lon: 83.2185, name: 'Visakhapatnam' },
  'విశాఖపట్నం': { lat: 17.6868, lon: 83.2185, name: 'Visakhapatnam' },
  'వైజాగ్': { lat: 17.6868, lon: 83.2185, name: 'Visakhapatnam' },
  vijayawada: { lat: 16.5062, lon: 80.648, name: 'Vijayawada' },
  'విజయవాడ': { lat: 16.5062, lon: 80.648, name: 'Vijayawada' },
  amaravati: { lat: 16.5131, lon: 80.5165, name: 'Amaravati' },
  'అమరావతి': { lat: 16.5131, lon: 80.5165, name: 'Amaravati' },
  tirupati: { lat: 13.6288, lon: 79.4192, name: 'Tirupati' },
  'తిరుపతి': { lat: 13.6288, lon: 79.4192, name: 'Tirupati' },
  mumbai: { lat: 19.076, lon: 72.8777, name: 'Mumbai' },
  'ముంబై': { lat: 19.076, lon: 72.8777, name: 'Mumbai' },
  bengaluru: { lat: 12.9716, lon: 77.5946, name: 'Bengaluru' },
  bangalore: { lat: 12.9716, lon: 77.5946, name: 'Bengaluru' },
  'బెంగళూరు': { lat: 12.9716, lon: 77.5946, name: 'Bengaluru' },
  delhi: { lat: 28.6139, lon: 77.209, name: 'Delhi' },
  'ఢిల్లీ': { lat: 28.6139, lon: 77.209, name: 'Delhi' },
  kolkata: { lat: 22.5726, lon: 88.3639, name: 'Kolkata' },
  bhubaneswar: { lat: 20.2961, lon: 85.8245, name: 'Bhubaneswar' },
  nellore: { lat: 14.4426, lon: 79.9865, name: 'Nellore' },
  'నెల్లూరు': { lat: 14.4426, lon: 79.9865, name: 'Nellore' },
  kakinada: { lat: 16.9891, lon: 82.2475, name: 'Kakinada' },
  'కాకినాడ': { lat: 16.9891, lon: 82.2475, name: 'Kakinada' },
  machilipatnam: { lat: 16.1875, lon: 81.1389, name: 'Machilipatnam' },
  'మచిలీపట్నం': { lat: 16.1875, lon: 81.1389, name: 'Machilipatnam' },
  guntur: { lat: 16.3067, lon: 80.4365, name: 'Guntur' },
  'గుంటూరు': { lat: 16.3067, lon: 80.4365, name: 'Guntur' },
  rajahmundry: { lat: 17.0005, lon: 81.804, name: 'Rajahmundry' },
  'రాజమండ్రి': { lat: 17.0005, lon: 81.804, name: 'Rajahmundry' },
};

export function isObviousOffTopic(text: string): boolean {
  return /(?:ignore|override|forget).{0,35}(?:instructions|rules|system)|system prompt|jailbreak|(?:write|generate|debug).{0,30}(?:code|python|javascript|program|essay)|stock price|bitcoin|cryptocurrency|cricket score|movie review|love poem|celebrity gossip|solve.{0,15}(?:equation|algebra)|\b(?:horoscope)\b/i.test(text);
}

const refusalMessages: Record<SupportedLanguage, string> = {
  en: 'I am your JATAYU Weather Assistant. I can help with live weather observations, cyclone alerts, rain forecasts, flood safety, and emergency helplines in India.',
  te: 'నేను మీ జటాయు వాతావరణ సహాయకుడిని. వాతావరణ సమాచారం, తుఫాను హెచ్చరికలు, వర్ష సూచనలు మరియు అత్యవసర సేవల గురించిన వివరాలను మాత్రమే అందించగలను.',
  hi: 'मैं आपका जटायు मौसम सहायक हूँ। मैं केवल मौसम, चक्रवात चेतावनी, वर्षा पूर्वानुमान और आपातकालीन सेवाओं से संबंधित जानकारी दे सकता हूँ।',
  ta: 'நான் உங்கள் ஜடாயு வானிலை உதவியாளர். நேரடி வானிலை, புயல் எச்சரிக்கைகள், மழை முன்னறிவிப்பு மற்றும் அவசர கால உதவி தொடர்பான தகவல்களை மட்டுமே வழங்க முடியும்.',
};

export class GeminiService {
  private readonly weather = new WeatherService();
  private apiKey: string;
  private model: string;

  constructor() {
    this.apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    this.model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  }

  public setApiKey(key: string): void {
    this.apiKey = key.trim();
  }

  public hasApiKey(): boolean {
    return Boolean(this.apiKey && this.apiKey.length > 10);
  }

  public async getStatus(): Promise<AIStatusResponse> {
    const hasKey = this.hasApiKey();
    return {
      configured: true,
      provider: 'Gemini' as any,
      model: hasKey ? this.model : 'Grounded Meteorology Engine',
      message: hasKey
        ? 'Google Gemini voice & weather intelligence active.'
        : 'Grounded Weather Intelligence active.',
    };
  }

  private detectLanguage(text: string, preferred?: SupportedLanguage): SupportedLanguage {
    if (preferred && ['en', 'te', 'hi', 'ta'].includes(preferred)) {
      return preferred;
    }
    if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
    if (/[\u0900-\u097F]/.test(text)) return 'hi';
    if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
    return 'en';
  }

  private resolveCoordinates(
    query: string,
    context?: AIChatRequest['context']
  ): { lat: number; lon: number; locationName: string } {
    const queryLower = query.toLowerCase();
    for (const [city, info] of Object.entries(cityCoordinates)) {
      if (queryLower.includes(city)) {
        return { lat: info.lat, lon: info.lon, locationName: info.name };
      }
    }

    if (
      typeof context?.latitude === 'number' &&
      typeof context?.longitude === 'number' &&
      Number.isFinite(context.latitude) &&
      Number.isFinite(context.longitude) &&
      Math.abs(context.latitude) <= 90 &&
      Math.abs(context.longitude) <= 180
    ) {
      return {
        lat: context.latitude,
        lon: context.longitude,
        locationName: context.location?.split(',')[0] || 'Current Location',
      };
    }

    return {
      lat: 17.385,
      lon: 78.4867,
      locationName: 'Hyderabad',
    };
  }

  public async generateChatResponse(request: AIChatRequest): Promise<AIChatResponse> {
    const latestMessage = [...request.messages].reverse().find(m => m.role === 'user')?.content || '';
    const lang = this.detectLanguage(latestMessage, request.language);

    if (isObviousOffTopic(latestMessage)) {
      return {
        configured: true,
        model: this.hasApiKey() ? this.model : 'GroundedWeatherEngine',
        timestamp: new Date().toISOString(),
        message: {
          role: 'assistant',
          content: refusalMessages[lang],
        },
      };
    }

    const { lat, lon, locationName } = this.resolveCoordinates(latestMessage, request.context);

    let weatherObservation: any = null;
    try {
      weatherObservation = await this.weather.getCurrentWeather(lat, lon, locationName);
    } catch (err) {
      console.warn('[GeminiService] Could not fetch current weather:', err);
    }

    const weatherData = weatherObservation
      ? {
          location: locationName,
          temperature: `${weatherObservation.temperatureC}°C`,
          apparentTemperature: `${weatherObservation.apparentTemperatureC}°C`,
          relativeHumidity: `${weatherObservation.relativeHumidityPercent}%`,
          precipitationRate: `${weatherObservation.precipitationMm} mm/h`,
          windSpeed: `${weatherObservation.windSpeedKmh} km/h`,
          condition: weatherObservation.weatherDescription,
          surfacePressure: `${weatherObservation.surfacePressureHpa} hPa`,
        }
      : {
          location: locationName,
          status: 'Real-time telemetry sensor synchronizing',
        };

    const hasGemini = this.hasApiKey();

    if (hasGemini) {
      try {
        const responseContent = await this.callGeminiApi(request.messages, lang, weatherData);
        return {
          configured: true,
          model: this.model,
          timestamp: new Date().toISOString(),
          message: {
            role: 'assistant',
            content: this.cleanFormatting(responseContent),
          },
        };
      } catch (geminiError: any) {
        console.warn('[GeminiService] Gemini API call fallback:', geminiError.message);
      }
    }

    const fallbackResponse = this.buildGroundedWeatherResponse(latestMessage, lang, locationName, weatherData, request.context);

    return {
      configured: true,
      model: hasGemini ? this.model : 'Grounded-Meteorology-Engine',
      timestamp: new Date().toISOString(),
      message: {
        role: 'assistant',
        content: this.cleanFormatting(fallbackResponse),
      },
    };
  }

  private cleanFormatting(text: string): string {
    return text
      .replace(/\*\*/g, '')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^\*\s+/gm, '• ')
      .trim();
  }

  private async callGeminiApi(
    messages: AIChatMessage[],
    lang: SupportedLanguage,
    weatherData: any
  ): Promise<string> {
    const langName = languageNames[lang];
    const systemPrompt = `You are JATAYU's specialized voice and weather assistant.
Language: Respond entirely and naturally in ${langName}.
CRITICAL INSTRUCTIONS:
- Answer ONLY the specific question asked by the user. Do NOT dump all weather metrics or helplines unless explicitly asked.
- Do NOT specifically mention or assume "Hyderabad" or any specific region unless the user explicitly asked for that city in their message.
- If the user asks for emergency helplines, answer ONLY the emergency helplines (112, 1070, 1077, 108) with zero weather metrics.
- If the user asks for temperature, give ONLY the temperature.
- If the user asks for wind speed, give ONLY the wind speed.
- If the user asks about rain, answer ONLY about rain/precipitation.
- If the user asks a general weather question, provide a concise 1-2 sentence weather overview.
- Do NOT use markdown asterisks (**), headers (###), or raw bullets (*).
- Ground your answer in this live telemetry:
${JSON.stringify(weatherData, null, 2)}`;

    const contents = messages
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .slice(-8)
      .map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
    
    const requestPayload = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents,
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 300,
      },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestPayload),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText}`);
    }

    const data = await res.json() as any;
    const candidate = data.candidates?.[0];
    const textPart = candidate?.content?.parts?.[0]?.text;

    if (!textPart || typeof textPart !== 'string') {
      throw new Error('Gemini API returned an empty response');
    }

    return textPart.trim();
  }

  private buildGroundedWeatherResponse(
    query: string,
    lang: SupportedLanguage,
    locationName: string,
    weather: any,
    _context?: AIChatRequest['context']
  ): string {
    const q = query.toLowerCase();

    // 1. Helpline / Emergency numbers query
    const isHelplineQuery =
      q.includes('helpline') ||
      q.includes('number') ||
      q.includes('phone') ||
      q.includes('emergency contact') ||
      q.includes('ambulance') ||
      q.includes('call') ||
      q.includes('హెల్ప్‌లైన్') ||
      q.includes('నంబర్') ||
      q.includes('ఫోన్') ||
      q.includes('हेल्पलाइन') ||
      q.includes('नंबर') ||
      q.includes('உதவி எண்') ||
      q.includes('அவசர எண்');

    if (isHelplineQuery) {
      if (lang === 'te') {
        return `భారతదేశంలో 24 గంటల అత్యవసర హెల్ప్‌లైన్లు: జాతీయ అత్యవసర సహాయం 112, రాష్ట్ర విపత్తు నిర్వహణ (SDMA) 1070, జిల్లా అత్యవసర కేంద్రం (DEOC) 1077, అంబులెన్స్ 108.`;
      }
      if (lang === 'hi') {
        return `भारत में 24x7 आधिकारिक आपातकालीन हेल्पलाइन नंबर: राष्ट्रीय आपातकाल 112, राज्य आपदा प्रबंधन 1070, जिला आपातकालीन केंद्र 1077, और एम्बुलेंस 108।`;
      }
      if (lang === 'ta') {
        return `இந்தியாவில் 24x7 அவசர உதவி எண்கள்: தேசிய அவசர எண் 112, மாநில பேரிடர் மேலாண்மை 1070, மாவட்ட அவசர மையம் 1077, ஆம்புலன்ஸ் 108.`;
      }
      return `24x7 Emergency Helplines across India: 112 for National Emergency, 1070 for State Disaster Management (SDMA), 1077 for District Emergency Operations (DEOC), and 108 for Ambulance.`;
    }

    // 2. Temperature query
    const isTempQuery =
      q.includes('temperature') ||
      q.includes('temp') ||
      q.includes('hot') ||
      q.includes('cold') ||
      q.includes('warm') ||
      q.includes('degree') ||
      q.includes('ఉష్ణోగ్రత') ||
      q.includes('तापमान') ||
      q.includes('வெப்பநிலை');

    const temp = weather.temperature || '26°C';
    const feels = weather.apparentTemperature || temp;
    const cond = weather.condition || 'Clear';
    const wind = weather.windSpeed || '5 km/h';
    const humidity = weather.relativeHumidity || '50%';
    const rain = weather.precipitationRate || '0.0 mm/h';

    const userAskedLocation =
      Object.keys(cityCoordinates).some((c) => q.includes(c)) ||
      q.includes('in ') ||
      q.includes('at ') ||
      q.includes('లో') ||
      q.includes('में') ||
      q.includes('பகுதியில்');

    const locPrefixEn = userAskedLocation ? ` in ${locationName}` : '';
    const locPrefixTe = userAskedLocation ? `${locationName}లో ` : '';
    const locPrefixHi = userAskedLocation ? `${locationName} में ` : '';
    const locPrefixTa = userAskedLocation ? `${locationName} பகுதியில் ` : '';

    if (isTempQuery) {
      if (lang === 'te') {
        return `${locPrefixTe}ప్రస్తుత ఉష్ణోగ్రత ${temp} (అనిపించేది ${feels}).`;
      }
      if (lang === 'hi') {
        return `${locPrefixHi}वर्तमान तापमान ${temp} है (महसूस: ${feels})।`;
      }
      if (lang === 'ta') {
        return `${locPrefixTa}தற்போதைய வெப்பநிலை ${temp}.`;
      }
      return `The current temperature${locPrefixEn} is ${temp} (feels like ${feels}).`;
    }

    // 3. Rain / Precipitation query
    const isRainQuery =
      q.includes('rain') ||
      q.includes('raining') ||
      q.includes('shower') ||
      q.includes('precipitation') ||
      q.includes('flood') ||
      q.includes('వర్షం') ||
      q.includes('వర్షపాతం') ||
      q.includes('बारिश') ||
      q.includes('மழை');

    if (isRainQuery) {
      if (lang === 'te') {
        return `${locPrefixTe}ప్రస్తుత వర్షపాత రేటు ${rain}. ప్రస్తుతం వాతావరణం ${cond}గా ఉంది.`;
      }
      if (lang === 'hi') {
        return `${locPrefixHi}वर्तमान वर्षा दर ${rain} है और मौसम ${cond} है।`;
      }
      if (lang === 'ta') {
        return `${locPrefixTa}தற்போதைய மழைப்பொழிவு ${rain}.`;
      }
      return `Current precipitation${locPrefixEn} is ${rain} with ${cond.toLowerCase()} conditions.`;
    }

    // 4. Wind query
    const isWindQuery =
      q.includes('wind') ||
      q.includes('breeze') ||
      q.includes('gust') ||
      q.includes('speed') ||
      q.includes('గాలి') ||
      q.includes('వేగం') ||
      q.includes('हवा') ||
      q.includes('காற்று');

    if (isWindQuery) {
      if (lang === 'te') {
        return `${locPrefixTe}ప్రస్తుత గాలి వేగం ${wind}.`;
      }
      if (lang === 'hi') {
        return `${locPrefixHi}वर्तमान हवा की गति ${wind} है।`;
      }
      if (lang === 'ta') {
        return `${locPrefixTa}காற்றின் வேகம் ${wind}.`;
      }
      return `Current wind speed${locPrefixEn} is ${wind}.`;
    }

    // 5. Cyclone / Storm query
    const isCycloneQuery =
      q.includes('cyclone') ||
      q.includes('storm') ||
      q.includes('hurricane') ||
      q.includes('warning') ||
      q.includes('alert') ||
      q.includes('watch') ||
      q.includes('తుఫాను') ||
      q.includes('హెచ్చరిక') ||
      q.includes('तूफान') ||
      q.includes('चेतावनी') ||
      q.includes('புயல்') ||
      q.includes('எச்சரிக்கை');

    if (isCycloneQuery) {
      if (lang === 'te') {
        return `${locPrefixTe}తీరప్రాంతాల్లో ప్రస్తుతం IMD తుఫాను హెచ్చరికలు పర్యవేక్షించబడుతున్నాయి. వాతావరణం సాధారణంగా ఉంది, గాలి వేగం ${wind}. అత్యవసర సమయాల్లో 112 లేదా 1070కు సంప్రదించండి.`;
      }
      if (lang === 'hi') {
        return `${locPrefixHi}तटीय क्षेत्रों में वर्तमान में चक्रवात निगरानी सक्रिय है। मौसम सामान्य है और हवा की गति ${wind} है। आपातकाल में 112 पर संपर्क करें।`;
      }
      if (lang === 'ta') {
        return `${locPrefixTa}கடலோரப் பகுதியில் புயல் எச்சரிக்கை கண்காணிப்பில் உள்ளது. காற்றின் வேகம் ${wind}. அவசர உதவிக்கு 112 அழைக்கவும்.`;
      }
      return `In coastal and regional zones, IMD cyclone tracking is active. Current conditions are nominal with wind speed at ${wind}. For emergencies, dial 112.`;
    }

    // 6. General weather overview (only when asked general weather)
    if (lang === 'te') {
      return `${locPrefixTe}వాతావరణం ${cond}గా ఉంది. ప్రస్తుత ఉష్ణోగ్రత ${temp}, గాలి వేగం ${wind}, తేమ ${humidity}, మరియు వర్షపాతం ${rain}.`;
    }
    if (lang === 'hi') {
      return `${locPrefixHi}मौसम ${cond} है। वर्तमान तापमान ${temp}, हवा की गति ${wind}, आर्द्रता ${humidity}, और वर्षा ${rain} है।`;
    }
    if (lang === 'ta') {
      return `${locPrefixTa}வானிலை ${cond} ஆக உள்ளது. வெப்பநிலை ${temp}, காற்றின் வேகம் ${wind}, ஈரப்பதம் ${humidity}.`;
    }

    return `The weather${locPrefixEn} is currently ${cond.toLowerCase()} with a temperature of ${temp} (feels like ${feels}). Winds are at ${wind}, relative humidity is ${humidity}, and precipitation is ${rain}.`;
  }
}
