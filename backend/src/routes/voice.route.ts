/**
 * JATAYU Inbound Emergency Voice Assistance Route
 * Serves inbound telephony calls (e.g., to 08047291469) dynamically grounded
 * in the JATAYU Personalized Action Plan Engine.
 */

import { Router, Request, Response } from 'express';
import { actionPlanService } from '../services/action-plan.service.js';
import { ActionPlanLocationRequest } from '../types/action-plan.types.js';

export const voiceRouter = Router();

/**
 * GET /api/voice/telephony-status
 * Architectural representation: Inbound assistance service
 */
voiceRouter.get('/telephony-status', (_req: Request, res: Response) => {
  res.status(200).json({
    service: 'JATAYU Emergency Inbound Voice Assistance',
    inboundNumber: '08047291469',
    architecture: 'INBOUND_ASSISTANCE_SERVICE',
    supportedLanguages: ['en', 'hi', 'te', 'ta'],
    dynamicGrounding: 'LIVE_ACTION_PLAN_ENGINE',
    backendIntegration: 'ACTIVE_DYNAMIC',
    localScriptGeneration: 'ACTIVE_MULTILINGUAL',
    telephonyWebhookReadiness: 'READY_TWIML_WEBHOOK',
    carrierConnectedCalling: 'PENDING_SIP_TRUNK_AUTHORIZATION',
    status: 'TELEPHONY_WEBHOOK_READY_CARRIER_PENDING',
    description:
      'Inbound telephony assistance service backed dynamically by the JATAYU Action Plan Engine. Does not rely on static scripts. Webhook & script generation verified; live carrier binding pending authorized telecom provisioning.',
  });
});

/**
 * POST /api/voice/inbound-query
 * Dynamically queries the Action Plan Engine for caller's locality or coordinates
 * and constructs spoken text response grounded in real-time or simulated disaster data.
 */
voiceRouter.post('/inbound-query', async (req: Request, res: Response) => {
  try {
    const {
      callerPhone,
      locality,
      latitude,
      longitude,
      district,
      state,
      language = 'en',
      isSimulatedScenario,
      simulationScenarioId,
    } = req.body || {};

    const planRequest: ActionPlanLocationRequest = {
      locality,
      latitude: typeof latitude === 'number' ? latitude : undefined,
      longitude: typeof longitude === 'number' ? longitude : undefined,
      district,
      state,
      preferredLanguage: language,
      isSimulatedScenario: Boolean(isSimulatedScenario),
      simulationScenarioId,
    };

    // Dynamically retrieve action plan
    const plan = await actionPlanService.generateActionPlan(planRequest);

    // Format spoken response grounded in the dynamic plan
    const locName = plan.resolvedLocation.name;
    const riskLevel = plan.riskSummary.classification;
    const temp = Math.round(plan.currentConditions.temperatureC);
    const rain = plan.currentConditions.precipitationMmH;

    const topShelter = plan.verifiedEmergencyShelters[0];
    const topHospital = plan.verifiedGovernmentHospitals[0];
    const evacuation = plan.evacuationRouteAdvice;

    let spokenResponse = '';

    if (language === 'hi') {
      spokenResponse = `यह जटायु आपातकालीन सहायता सेवा है। ${locName} के लिए वर्तमान जोखिम स्तर ${riskLevel} है। `;
      spokenResponse += `तापमान ${temp} डिग्री सेल्सियस है और वर्षा ${rain} मिलीमीटर प्रति घंटा है। `;
      if (topShelter) {
        spokenResponse += `निकटतम राहत आश्रय ${topShelter.name} है, दूरी लगभग ${topShelter.distanceKm} किलोमीटर। ध्यान दें, आश्रय की वास्तविक समय उपलब्धता अज्ञात है; पहुंचने से पहले पुष्टि करें। `;
      }
      if (topHospital) {
        spokenResponse += `निकटतम सरकारी अस्पताल ${topHospital.name} है। `;
      }
      if (evacuation.isEvacuationRecommended) {
        spokenResponse += `निकासी की सलाह दी गई है। सुरक्षित गलियारे का उपयोग करें। पानी भरे रास्तों पर कभी न जाएं। `;
      } else {
        spokenResponse += `वर्तमान में सुरक्षित स्थान पर बने रहने की सलाह है। `;
      }
      spokenResponse += `आपातकालीन सहायता के लिए 112 डायल करें। एम्बुलेंस के लिए 108 डायल करें।`;
    } else if (language === 'te') {
      spokenResponse = `ఇది జటాయు అత్యవసర సహాయ సేవ. ${locName} ప్రాంతానికి ప్రస్తుత ప్రమాద స్థాయి ${riskLevel}. `;
      spokenResponse += `ఉష్ణోగ్రత ${temp} డిగ్రీలు, వర్షపాతం ${rain} మిల్లీమీటర్లు. `;
      if (topShelter) {
        spokenResponse += `సమీప సహాయ కేంద్రం ${topShelter.name}, దూరం ${topShelter.distanceKm} కిలోమీటర్లు. కేంద్రంలో ఖాళీల లభ్యత తెలియదు, దయచేసి వెళ్లే ముందు ధృవీకరించుకోండి. `;
      }
      if (topHospital) {
        spokenResponse += `సమీప ప్రభుత్వ ఆసుపత్రి ${topHospital.name}. `;
      }
      spokenResponse += `అత్యవసర సహాయం కోసం 112 మరియు అంబులెన్స్ కోసం 108 కు కాల్ చేయండి.`;
    } else if (language === 'ta') {
      spokenResponse = `இது ஜடாயு அவசர உதவி சேவை. ${locName} பகுதிக்கான தற்போதைய இடர் நிலை ${riskLevel}. `;
      spokenResponse += `வெப்பநிலை ${temp} டிகிரி, மழைப்பொழிவு ${rain} மில்லிமீட்டர். `;
      if (topShelter) {
        spokenResponse += `அருகிலுள்ள நிவாரண முகாம் ${topShelter.name}, தூரம் ${topShelter.distanceKm} கி.மீ. முகாமின் தற்போதைய காலி இடங்கள் தெரியவில்லை, உறுதிசெய்த பின் செல்லவும். `;
      }
      if (topHospital) {
        spokenResponse += `அருகிலுள்ள அரசு மருத்துவமனை ${topHospital.name}. `;
      }
      spokenResponse += `அவசர உதவிக்கு 112 மற்றும் ஆம்புலன்ஸுக்கு 108 அழைக்கவும்.`;
    } else {
      spokenResponse = `This is JATAYU Emergency Assistance for ${locName}. Current assessed risk level is ${riskLevel}. `;
      spokenResponse += `Temperature is ${temp} degrees Celsius with ${rain} millimetres per hour precipitation. `;
      if (topShelter) {
        spokenResponse += `Nearest emergency shelter is ${topShelter.name}, approximately ${topShelter.distanceKm} kilometres away. Please note: shelter live capacity is UNKNOWN; confirm with emergency staff before traveling. `;
      }
      if (topHospital) {
        spokenResponse += `Nearest designated hospital is ${topHospital.name}, contact phone ${topHospital.contactPhone}. `;
      }
      if (evacuation.isEvacuationRecommended) {
        spokenResponse += `Evacuation is recommended. Follow designated arterial corridors. Never drive or walk through flood waters. `;
      } else {
        spokenResponse += `Current guidance is to shelter in place and monitor official bulletins. `;
      }
      spokenResponse += `For immediate emergency dispatch, dial 112. For medical emergency, dial 108. For State Disaster Management, dial 1070.`;
    }

    res.status(200).json({
      success: true,
      inboundNumber: '08047291469',
      callerPhone: callerPhone || 'ANONYMOUS',
      language,
      spokenResponse,
      actionPlanId: plan.planId,
      groundedPlan: {
        resolvedLocation: plan.resolvedLocation,
        riskLevel: plan.riskSummary.classification,
        weather: plan.currentConditions,
        officialWarnings: plan.officialDisasterWarnings,
        nearestShelter: topShelter || null,
        nearestHospital: topHospital || null,
        evacuationAdvice: evacuation,
        helplines: plan.relevantEmergencyHelplines,
        limitations: plan.limitationsAndUncertainties,
      },
    });
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to process voice query.',
      code: 'VOICE_QUERY_FAILED',
    });
  }
});

/**
 * POST /api/voice/twiml
 * Carrier IVR webhook compatibility (e.g. Twilio / Exotel TwiML)
 */
voiceRouter.post('/twiml', async (req: Request, res: Response) => {
  try {
    const callerDigits = req.body?.Digits;
    const speechResult = req.body?.SpeechResult || 'Hyderabad';

    const plan = await actionPlanService.generateActionPlan({
      locality: speechResult,
      preferredLanguage: callerDigits === '2' ? 'hi' : callerDigits === '3' ? 'te' : 'en',
    });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Aditi">
    Welcome to JATAYU Emergency Assistance.
    Risk level for ${plan.resolvedLocation.name} is ${plan.riskSummary.classification}.
    For immediate national emergency assistance, please hang up and dial 112 immediately.
  </Say>
</Response>`;

    res.type('text/xml').status(200).send(xml);
  } catch {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Aditi">
    JATAYU Emergency Voice line. For emergency dispatch, please dial 112.
  </Say>
</Response>`;
    res.type('text/xml').status(200).send(xml);
  }
});
