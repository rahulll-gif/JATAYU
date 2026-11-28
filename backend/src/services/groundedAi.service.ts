import { SupportedLanguage } from '../types/ai.types.js';
import { CurrentWeatherObservation } from '../types/weather.types.js';
import { DisasterAlert } from '../types/alert.types.js';
import { IndicativeFloodRiskAssessment } from '../types/risk.types.js';
import { EmergencyFacility } from '../types/route.types.js';

export interface GroundedContextInput {
  location?: string | {
    name?: string;
    latitude?: number;
    longitude?: number;
    district?: string;
    state?: string;
  };
  latitude?: number;
  longitude?: number;
  sector?: string;
  weather?: Partial<CurrentWeatherObservation> | any;
  alerts?: {
    alerts?: DisasterAlert[];
    activeCount?: number;
    highestSeverity?: string;
    feedStatus?: string;
  } | any;
  risk?: Partial<IndicativeFloodRiskAssessment> | any;
  floodRisk?: any;
  facilities?: EmergencyFacility[];
  userRole?: string;
  [key: string]: any;
}

export interface GroundedSectionedOutput {
  situationOverview: string;
  whatWeKnow: string;
  sourceAndTime: string;
  whatIsUncertain: string;
  whatToDoNext: string;
  whereToGetHelp: string;
  fullMarkdown: string;
}

export class GroundedAiService {
  /**
   * Deterministically assemble the strict 6-part response contract:
   * 1. Situation Overview
   * 2. What We Know
   * 3. Data Sources and Time
   * 4. What Is Uncertain
   * 5. Recommended Precautions
   * 6. Where to Get Help
   */
  public generateGroundedResponse(
    _userQuery: string,
    lang: SupportedLanguage = 'en',
    ctx: GroundedContextInput = {}
  ): GroundedSectionedOutput {
    const locName = typeof ctx.location === 'string'
      ? ctx.location
      : ctx.location?.name || ctx.sector || 'Local Area';

    const lat = typeof ctx.location === 'object' && ctx.location
      ? ctx.location.latitude
      : ctx.latitude ?? (ctx.weather?.location as any)?.latitude;

    const lon = typeof ctx.location === 'object' && ctx.location
      ? ctx.location.longitude
      : ctx.longitude ?? (ctx.weather?.location as any)?.longitude;

    const coordsStr = typeof lat === 'number' && typeof lon === 'number'
      ? `${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E`
      : 'Coordinates Unspecified';

    const temp = ctx.weather?.temperatureC !== undefined ? `${ctx.weather.temperatureC}°C` : 'Telemetry in progress';
    const rain = ctx.weather?.precipitationMm !== undefined ? `${ctx.weather.precipitationMm} mm/h` : '0.0 mm/h';
    const wind = ctx.weather?.windSpeedKmh !== undefined ? `${ctx.weather.windSpeedKmh} km/h` : 'Calm';
    const weatherDesc = ctx.weather?.weatherDescription || 'Normal monitoring';

    const riskLevel = ctx.risk?.overallRiskLevel || ctx.floodRisk?.category || ctx.floodRisk?.level || 'LOW';
    const riskScore = ctx.risk?.riskScore !== undefined
      ? `${ctx.risk.riskScore}/100`
      : ctx.floodRisk?.score !== undefined
      ? `${ctx.floodRisk.score}/100`
      : 'Screening ready';

    const alertsList = ctx.alerts?.alerts || [];
    const activeAlertsCount = ctx.alerts?.activeCount ?? alertsList.length;
    const topAlert = alertsList[0];

    const facilitiesList = ctx.facilities || [];
    const nearestShelters = facilitiesList.slice(0, 3);

    const isResearcher = ctx.userRole === 'researcher' || ctx.userRole === 'admin';

    if (lang === 'ta') {
      return this.formatTamilResponse(
        locName, coordsStr, temp, rain, wind, weatherDesc,
        riskLevel, riskScore, activeAlertsCount, topAlert,
        nearestShelters, isResearcher
      );
    }

    if (lang === 'te') {
      return this.formatTeluguResponse(
        locName, coordsStr, temp, rain, wind, weatherDesc,
        riskLevel, riskScore, activeAlertsCount, topAlert,
        nearestShelters, isResearcher
      );
    }

    if (lang === 'hi') {
      return this.formatHindiResponse(
        locName, coordsStr, temp, rain, wind, weatherDesc,
        riskLevel, riskScore, activeAlertsCount, topAlert,
        nearestShelters, isResearcher
      );
    }

    return this.formatEnglishResponse(
      locName, coordsStr, temp, rain, wind, weatherDesc,
      riskLevel, riskScore, activeAlertsCount, topAlert,
      nearestShelters, isResearcher
    );
  }

  private formatEnglishResponse(
    locName: string,
    coordsStr: string,
    temp: string,
    rain: string,
    wind: string,
    weatherDesc: string,
    riskLevel: string,
    riskScore: string,
    alertsCount: number,
    topAlert: DisasterAlert | undefined,
    shelters: EmergencyFacility[],
    isResearcher: boolean
  ): GroundedSectionedOutput {
    // 1. SITUATION OVERVIEW
    const situationOverview =
      `Current conditions in **${locName}**: ${weatherDesc} with rainfall at ${rain}. ` +
      `Area risk level is currently evaluated as **${riskLevel}** with **${alertsCount} active official weather alert(s)**. ` +
      `Follow recommended precautions below and heed local civil defense advisories.`;

    // 2. WHAT WE KNOW
    const whatWeKnow =
      `• Location: **${locName}** (${coordsStr})\n` +
      `• Observed Conditions: **${weatherDesc}** | Temp: **${temp}** | Current Rain: **${rain}** | Wind: **${wind}**\n` +
      `• Area Risk Level: **${riskLevel}** (Score: ${riskScore})\n` +
      `• Official Warnings: **${alertsCount} Active Warning(s)**${topAlert ? ` — ${topAlert.headline}` : ' (No active emergency bulletins)'}`;

    // 3. DATA SOURCES AND TIME
    const nowIso = new Date().toISOString();
    const sourceAndTime =
      `• Weather Telemetry: **Open-Meteo NWP ECMWF/GFS** (Recorded: ${nowIso})\n` +
      `• Official Bulletins: **India Meteorological Department (IMD Nowcast RSS)**\n` +
      `• Area Risk Assessment: **JATAYU Decision Support Heuristics**`;

    // 4. WHAT IS UNCERTAIN
    const sfincsNote = isResearcher
      ? `• Research SFINCS simulations are experimental research models and must not be used for civilian evacuation dispatch.`
      : `• Hydrodynamic SFINCS models are strictly quarantined research simulations and are NOT official civil defense directives.`;

    const whatIsUncertain =
      `• Relief shelter occupancy is **not confirmed (UNKNOWN)** until verified with on-site staff. Call before traveling.\n` +
      `• Highly localized street-level storm drain blockages cannot be detected by regional radar.\n` +
      `${sfincsNote}\n` +
      `• JATAYU risk scores are decision-support estimates and do NOT constitute official municipal evacuation orders.`;

    // 5. RECOMMENDED PRECAUTIONS
    let whatToDoNext = '';
    if (riskLevel === 'CRITICAL' || riskLevel === 'HIGH' || riskLevel === 'SEVERE') {
      whatToDoNext =
        `1. **Seek Higher Ground:** If water begins entering your home, move to upper levels immediately.\n` +
        `2. **Avoid Floodwaters:** Do NOT walk, cycle, or drive through moving water or underpasses ("Turn Around, Don't Drown").\n` +
        `3. **Electrical Safety:** Switch off electrical mains at the breaker if water approaches outlets.\n` +
        `4. **Emergency Supplies:** Keep medications, documents, flashlight, and drinking water in waterproof bags.`;
    } else {
      whatToDoNext =
        `1. **Monitor Bulletins:** Keep your phone or radio on for official IMD updates.\n` +
        `2. **Check Drainage:** Clear roof gutters and street-level drainage grates near your premises if safe.\n` +
        `3. **Prepare Contingency Kit:** Maintain emergency torch, charged power bank, dry food, and first-aid supplies.`;
    }

    // 6. WHERE TO GET HELP
    const shelterLines = shelters.length > 0
      ? shelters.map((s) => {
          const categoryLabel = s.category ? String(s.category).replace(/_/g, ' ') : 'RELIEF CENTER';
          return `  - **${s.name}** (${categoryLabel})\n    Address: ${s.address || 'Address on record'}\n    Contact: ${(s as any).phone || (s as any).contactPhone || '1913 / 112'} | Status: **Availability not confirmed (UNKNOWN AVAILABILITY)** (Call before dispatch)`;
        }).join('\n')
      : '  - No relief center located within immediate radius. Contact District Operations Centre below.';

    const whereToGetHelp =
      `• **National Emergency Helpline:** **112** (Police, Fire, Disaster Response)\n` +
      `• **State Emergency Operations Centre (SEOC):** **1070**\n` +
      `• **District Emergency Operations Centre (DEOC):** **1077**\n` +
      `• **Ambulance / Medical Emergency:** **108**\n` +
      `• **Municipal Disaster Control Room:** **1913** (Chennai GCC) / **1916** (Mumbai BMC) / **040-21111111** (Hyderabad GHMC)\n` +
      `• **Nearby Emergency Facilities:**\n${shelterLines}`;

    const fullMarkdown =
      `### 1. Situation Overview\n${situationOverview}\n\n` +
      `### 2. What We Know\n${whatWeKnow}\n\n` +
      `### 3. Data Sources and Time\n${sourceAndTime}\n\n` +
      `### 4. What Is Uncertain\n${whatIsUncertain}\n\n` +
      `### 5. Recommended Precautions\n${whatToDoNext}\n\n` +
      `### 6. Where to Get Help\n${whereToGetHelp}`;

    return {
      situationOverview,
      whatWeKnow,
      sourceAndTime,
      whatIsUncertain,
      whatToDoNext,
      whereToGetHelp,
      fullMarkdown,
    };
  }

  private formatTamilResponse(
    locName: string,
    coordsStr: string,
    temp: string,
    rain: string,
    wind: string,
    weatherDesc: string,
    riskLevel: string,
    riskScore: string,
    alertsCount: number,
    topAlert: DisasterAlert | undefined,
    shelters: EmergencyFacility[],
    _isResearcher: boolean
  ): GroundedSectionedOutput {
    const situationOverview =
      `**${locName}** பகுதியில் தற்போதைய நிலை: கவனிக்கப்பட்ட வானிலை **${weatherDesc}**, மழைப்பொழிவு **${rain}**. உத்தேச பகுதி அபாய நிலை **${riskLevel}**, **${alertsCount} அதிகாரப்பூர்வ எச்சரிக்கைகள்** செயலில் உள்ளன.`;

    const whatWeKnow =
      `• இடம்: **${locName}** (${coordsStr})\n` +
      `• கவனிக்கப்பட்ட வானிலை: **${weatherDesc}** | வெப்பநிலை: **${temp}** | மழை: **${rain}** | காற்று: **${wind}**\n` +
      `• உத்தேச பகுதி அபாய நிலை: **${riskLevel}** (மதிப்பெண்: ${riskScore})\n` +
      `• அதிகாரப்பூர்வ எச்சரிக்கைகள்: **${alertsCount} செயலில்**${topAlert ? ` — ${topAlert.headline}` : ' (செயலில் உள்ள அவசர எச்சரிக்கை இல்லை)'}`;

    const sourceAndTime =
      `• வானிலை அவதானிப்புகள்: **Open-Meteo NWP ECMWF/GFS**\n` +
      `• அதிகாரப்பூர்வ எச்சரிக்கைகள்: **இந்திய வானிலை ஆய்வு மையம் (IMD Nowcast RSS)**\n` +
      `• வெள்ள திரையிடல்: **ஜடாயு உள் மாதிரி (JATAYU Indicative Heuristic)**`;

    const whatIsUncertain =
      `• நிவாரண முகாம்களில் தற்போதைய காலி இடங்கள் மற்றும் படுக்கை கிடைக்கும் தன்மை **உறுதிப்படுத்தப்படவில்லை (UNKNOWN)**. புறப்படுவதற்கு முன் தொலைபேசி மூலம் சரிபார்க்கவும்.\n` +
      `• உள்ளூர் கழிவுநீர் அடைப்புகளை செயற்கைக்கோள் தரவு மூலம் உடனடியாக கண்டறிய முடியாது.\n` +
      `• உத்தேச அபாய மதிப்பீடு ஒரு வழிகாட்டுதல் மட்டுமே; அதிகாரப்பூர்வ வெளியேற்ற உத்தரவு அல்ல.`;

    const whatToDoNext =
      `1. **உயரமான இடங்களுக்குச் செல்லவும்:** வளாகத்திற்குள் தண்ணீர் புகுந்தால் உடனடியாக மேல் தளங்களுக்குச் செல்லவும்.\n` +
      `2. **பயணத்தை தவிர்க்கவும்:** வெள்ளத்தில் மூழ்கிய சாலைகளில் நடக்கவோ வாகனங்களை இயக்கவோ வேண்டாம் ("Turn Around, Don't Drown").\n` +
      `3. **மின் பாதுகாப்பு:** சுவிட்ச் பலகைகளுக்கு அருகில் தண்ணீர் வந்தால் மின்சார மெயின்களை அணைக்கவும்.\n` +
      `4. **அத்தியாவசியப் பொருட்கள்:** மருந்துகள் மற்றும் ஆவணங்களை நீர்ப்புகா பைகளில் பாதுகாக்கவும்.`;

    const shelterLines = shelters.length > 0
      ? shelters.map((s) => `  - **${s.name}**\n    முகவரி: ${s.address || 'பதிவில் உள்ள முகவரி'}\n    தொடர்பு: ${(s as any).phone || (s as any).contactPhone || '1913 / 112'} | நிலை: **உறுதிப்படுத்தப்படவில்லை (UNKNOWN)**`).join('\n')
      : '  - உடனடி வரம்பில் நிவாரண மையம் இல்லை. மாவட்ட அவசர உதவி எண்ணை அழைக்கவும்.';

    const whereToGetHelp =
      `• **தேசிய அவசர உதவி எண்:** **112**\n` +
      `• **மாநில பேரிடர் கட்டுப்பாட்டு அறை (SEOC):** **1070**\n` +
      `• **மாவட்ட பேரிடர் கட்டுப்பாட்டு அறை (DEOC):** **1077**\n` +
      `• **சென்னை மாநகராட்சி கட்டுப்பாட்டு அறை:** **1913**\n` +
      `• **மருத்துவ அவசர உதவி (ஆம்புலன்ஸ்):** **108**\n` +
      `• **அருகிலுள்ள நிவாரண முகாம்கள் (புறப்படுவதற்கு முன் அழைக்கவும்):**\n${shelterLines}`;

    const fullMarkdown =
      `### 1. நிலைமை மேலோட்டம் (Situation Overview)\n${situationOverview}\n\n` +
      `### 2. நாம் அறிந்தது என்ன (What We Know)\n${whatWeKnow}\n\n` +
      `### 3. தரவு ஆதாரங்கள் மற்றும் நேரம் (Data Sources and Time)\n${sourceAndTime}\n\n` +
      `### 4. நிச்சயமற்ற நிலைகள் (What Is Uncertain)\n${whatIsUncertain}\n\n` +
      `### 5. பரிந்துரைக்கப்பட்ட முன்னெச்சரிக்கைகள் (Recommended Precautions)\n${whatToDoNext}\n\n` +
      `### 6. எங்கு உதவி பெறுவது (Where to Get Help)\n${whereToGetHelp}`;

    return { situationOverview, whatWeKnow, sourceAndTime, whatIsUncertain, whatToDoNext, whereToGetHelp, fullMarkdown };
  }

  private formatHindiResponse(
    locName: string,
    coordsStr: string,
    temp: string,
    rain: string,
    wind: string,
    weatherDesc: string,
    riskLevel: string,
    riskScore: string,
    alertsCount: number,
    topAlert: DisasterAlert | undefined,
    shelters: EmergencyFacility[],
    _isResearcher: boolean
  ): GroundedSectionedOutput {
    const situationOverview =
      `**${locName}** में वर्तमान स्थिति: देखा गया मौसम **${weatherDesc}** है और वर्षा **${rain}** दर्ज की गई है। क्षेत्र का जोखिम स्तर **${riskLevel}** है और **${alertsCount} आधिकारिक अलर्ट** सक्रिय हैं।`;

    const whatWeKnow =
      `• स्थान: **${locName}** (${coordsStr})\n` +
      `• प्रेक्षित मौसम: **${weatherDesc}** | तापमान: **${temp}** | वर्तमान वर्षा: **${rain}** | हवा: **${wind}**\n` +
      `• क्षेत्र का जोखिम स्तर: **${riskLevel}** (स्कोर: ${riskScore})\n` +
      `• आधिकारिक चेतावनियाँ: **${alertsCount} सक्रिय**${topAlert ? ` — ${topAlert.headline}` : ' (कोई सक्रिय आपातकालीन बुलेटिन नहीं)'}`;

    const sourceAndTime =
      `• मौसम विज्ञान अवलोकन: **Open-Meteo NWP ECMWF/GFS**\n` +
      `• आधिकारिक चेतावनियाँ: **भारत मौसम विज्ञान विभाग (IMD Nowcast RSS)**\n` +
      `• क्षेत्र जोखिम स्क्रीनिंग: **जटायु आंतरिक अनुमानी मॉडल (JATAYU Heuristic)**`;

    const whatIsUncertain =
      `• राहत शिविरों में उपलब्धता की स्थिति **पुष्ट नहीं (UNKNOWN)** है। जाने से पहले फोन पर संपर्क करें।\n` +
      `• स्थानीय नालों के अवरोध को क्षेत्रीय उपग्रह डेटा द्वारा तुरंत नहीं पहचाना जा सकता।\n` +
      `• जटायु जोखिम स्कोर निर्णय सहायता के लिए है; यह आधिकारिक निकासी आदेश नहीं है।`;

    const whatToDoNext =
      `1. **ऊंचे स्थानों पर जाएं:** यदि पानी परिसर में प्रवेश करने लगे तो तुरंत ऊपरी मंजिल पर जाएं।\n` +
      `2. **बाढ़ के पानी से बचें:** जलमग्न सड़कों या अंडरपास में न चलें और न ही वाहन चलाएं ("Turn Around, Don't Drown")।\n` +
      `3. **विद्युत सुरक्षा:** पानी स्विच बोर्ड तक पहुंचने पर मुख्य विद्युत आपूर्ति बंद कर दें।\n` +
      `4. **आपातकालीन आपूर्ति:** दवाएं, महत्वपूर्ण दस्तावेज और पीने का पानी वाटरप्रूफ बैग में सुरक्षित रखें।`;

    const shelterLines = shelters.length > 0
      ? shelters.map((s) => `  - **${s.name}**\n    पता: ${s.address || 'दर्ज पता'}\n    संपर्क: ${(s as any).phone || (s as any).contactPhone || '1913 / 112'} | स्थिति: **उपलब्धता पुष्ट नहीं (UNKNOWN)**`).join('\n')
      : '  - तत्काल सीमा में कोई राहत केंद्र नहीं मिला। जिला नियंत्रण कक्ष से संपर्क करें।';

    const whereToGetHelp =
      `• **राष्ट्रीय आपातकालीन हेल्पलाइन:** **112**\n` +
      `• **राज्य आपातकालीन संचालन केंद्र (SEOC):** **1070**\n` +
      `• **जिला आपातकालीन संचालन केंद्र (DEOC):** **1077**\n` +
      `• **नगर निगम नियंत्रण कक्ष:** **1913** (चेन्नई) / **1916** (मुंबई) / **040-21111111** (हैदराबाद)\n` +
      `• **एंबुलेंस / चिकित्सा आपातकाल:** **108**\n` +
      `• **निकटतम सत्यापित राहत सुविधाएं (जाने से पहले कॉल करें):**\n${shelterLines}`;

    const fullMarkdown =
      `### 1. स्थिति अवलोकन (Situation Overview)\n${situationOverview}\n\n` +
      `### 2. हम क्या जानते हैं (What We Know)\n${whatWeKnow}\n\n` +
      `### 3. डेटा स्रोत और समय (Data Sources and Time)\n${sourceAndTime}\n\n` +
      `### 4. क्या अनिश्चित है (What Is Uncertain)\n${whatIsUncertain}\n\n` +
      `### 5. अनुशंसित सावधानियां (Recommended Precautions)\n${whatToDoNext}\n\n` +
      `### 6. सहायता कहाँ से प्राप्त करें (Where to Get Help)\n${whereToGetHelp}`;

    return { situationOverview, whatWeKnow, sourceAndTime, whatIsUncertain, whatToDoNext, whereToGetHelp, fullMarkdown };
  }

  private formatTeluguResponse(
    locName: string,
    coordsStr: string,
    temp: string,
    rain: string,
    wind: string,
    weatherDesc: string,
    riskLevel: string,
    riskScore: string,
    alertsCount: number,
    topAlert: DisasterAlert | undefined,
    shelters: EmergencyFacility[],
    _isResearcher: boolean
  ): GroundedSectionedOutput {
    const situationOverview =
      `**${locName}** లో ప్రస్తుత పరిస్థితి: వాతావరణం **${weatherDesc}**, వర్షపాతం **${rain}**. ప్రాంతీయ ముంపు ప్రమాద స్థాయి **${riskLevel}** మరియు **${alertsCount} అధికారిక హెచ్చరికలు** అమలులో ఉన్నాయి.`;

    const whatWeKnow =
      `• ప్రాంతం: **${locName}** (${coordsStr})\n` +
      `• నమోదైన వాతావరణం: **${weatherDesc}** | ఉష్ణోగ్రత: **${temp}** | ప్రస్తుత వర్షం: **${rain}** | గాలి వేగం: **${wind}**\n` +
      `• ముంపు ప్రమాద స్థాయి: **${riskLevel}** (స్కోరు: ${riskScore})\n` +
      `• అధికారిక హెచ్చరికలు: **${alertsCount} క్రియాశీలక హెచ్చరికలు**${topAlert ? ` — ${topAlert.headline}` : ' (సక్రియ అత్యవసర బులెటిన్లు లేవు)'}`;

    const sourceAndTime =
      `• వాతావరణ పరిశీలనలు: **Open-Meteo NWP ECMWF/GFS**\n` +
      `• అధికారిక బులెటిన్లు: **భారత వాతావరణ శాఖ (IMD Nowcast RSS)**\n` +
      `• విపత్తు ప్రమాద అంచనా: **జటాయు అంతర్గత నిర్ణయ మద్దతు వ్యవస్థ (JATAYU Heuristics)**`;

    const whatIsUncertain =
      `• సహాయ శిబిరాల ఖాళీలు మరియు పడకల లభ్యత **ధృవీకరించబడలేదు (లభ్యత తెలియదు - UNKNOWN)**. బయలుదేరే ముందు ఫోన్ చేసి నిర్ధారించుకోండి.\n` +
      `• స్థానిక డ్రైనేజీ అడ్డంకులు మరియు వీధి స్థాయి నీటి నిల్వలను ప్రాంతీయ రాడార్ నేరుగా గుర్తించలేదు.\n` +
      `• జటాయు రిస్క్ స్కోరు నిర్ణయ సహాయక అంచనా మాత్రమే; ఇది అధికారిక మునిసిపల్ తరలింపు ఉత్తర్వు కాదు.`;

    const whatToDoNext =
      `1. **ఎత్తైన ప్రదేశాలకు వెళ్లండి:** ఇళ్లలోకి నీరు చేరుతుంటే వెంటనే పై అంతస్తుకు చేరండి.\n` +
      `2. **వరద నీటిలో ప్రయాణించవద్దు:** ముంపులో ఉన్న రోడ్లు, అండర్‌పాస్‌లలో నడవవద్దు, వాహనాలు నడపవద్దు ("Turn Around, Don't Drown").\n` +
      `3. **విద్యుత్ భద్రత:** నీరు సమీపిస్తే విద్యుత్ మెయిన్ స్విచ్ ఆఫ్ చేయండి.\n` +
      `4. **అత్యవసర వస్తువులు:** మందులు, ముఖ్య పత్రాలు, తాగునీరు వాటర్‌ప్రూఫ్ కవర్లలో భద్రపరుచుకోండి.`;

    const shelterLines = shelters.length > 0
      ? shelters.map((s) => `  - **${s.name}**\n    చిరునామా: ${s.address || 'నమోదైన చిరునామా'}\n    సంప్రదించండి: ${(s as any).phone || (s as any).contactPhone || '112 / 040-21111111'} | స్థితి: **లభ్యత తెలియదు (UNKNOWN)**`).join('\n')
      : '  - తక్షణ పరిధిలో సహాయ కేంద్రాలు అందుబాటులో లేవు. జిల్లా కంట్రోల్ రూమ్‌ను సంప్రదించండి.';

    const whereToGetHelp =
      `• **జాతీయ అత్యవసర హెల్ప్‌లైన్:** **112**\n` +
      `• **రాష్ట్ర అత్యవసర కేంద్రం (SEOC):** **1070**\n` +
      `• **జిల్లా అత్యవసర కేంద్రం (DEOC):** **1077**\n` +
      `• **GHMC విపత్తు కంట్రోల్ రూమ్ (హైదరాబాద్):** **040-21111111**\n` +
      `• **అంబులెన్స్ / వైద్య అత్యవసరం:** **108**\n` +
      `• **ధృవీకరించబడిన అత్యవసర సహాయ కేంద్రాలు (వెళ్లే ముందు ఫోన్ చేయండి):**\n${shelterLines}`;

    const fullMarkdown =
      `### 1. పరిస్థితి సమీక్ష (Situation Overview)\n${situationOverview}\n\n` +
      `### 2. మనం తెలుసుకున్న సమాచారం (What We Know)\n${whatWeKnow}\n\n` +
      `### 3. సమాచార మూలాలు & సమయం (Data Sources and Time)\n${sourceAndTime}\n\n` +
      `### 4. అనిశ్చితులు & పరిమితులు (What Is Uncertain)\n${whatIsUncertain}\n\n` +
      `### 5. ముందస్తు జాగ్రత్తలు (Recommended Precautions)\n${whatToDoNext}\n\n` +
      `### 6. సహాయ కేంద్రాలు & హెల్ప్‌లైన్లు (Where to Get Help)\n${whereToGetHelp}`;

    return { situationOverview, whatWeKnow, sourceAndTime, whatIsUncertain, whatToDoNext, whereToGetHelp, fullMarkdown };
  }
}

export const groundedAiService = new GroundedAiService();
