import { randomUUID } from 'node:crypto';
import {
  EarlyWarningStage,
  SmsBroadcast,
  SmsDeliveryRecord,
  SmsStats,
} from '../types/sms.types.js';
import { SmsStore } from './sms-store.js';
import { AlertService } from './alert.service.js';
import { DisasterAlert } from '../types/alert.types.js';

export interface CycloneBroadcastParams {
  stage: EarlyWarningStage;
  cycloneName?: string;
  affectedDistricts?: string[];
  customMessage?: string;
  triggerSource?: 'AUTOMATED_IMD_WATCHER' | 'OPERATOR_EARLY_WARNING_DRILL' | 'MANUAL_DISPATCH';
}

export interface SmsEncodingAnalysis {
  encoding: 'GSM-7' | 'UCS-2';
  characterCount: number;
  segmentCount: number;
  maxSegmentCharacters: number;
  emergencyContactPreserved: boolean;
  preservedEmergencyNumbers: string[];
}

export interface RealSmsResult {
  success: boolean;
  provider: string;
  phone: string;
  status: 'DELIVERED' | 'QUEUED' | 'FAILED';
  externalId?: string;
  note?: string;
  error?: string;
  encodingAnalysis?: SmsEncodingAnalysis;
}

export interface SmsGatewayConfig {
  textbeeApiKey?: string;
  textbeeDeviceId?: string;
}

export interface TextBeeDeviceStatus {
  success: boolean;
  deviceId?: string;
  deviceName?: string;
  enabled?: boolean;
  online?: boolean;
  lastHeartbeat?: string;
  error?: string;
}

export interface DemoSmsResult {
  success: boolean;
  totalRecipients: number;
  accepted: number;
  failed: number;
  results: Array<{ phone: string; name: string; accepted: boolean; messageId?: string; error?: string }>;
}

export class SmsService {
  private store: SmsStore;
  private alertService: AlertService;
  private watcherInterval: NodeJS.Timeout | null = null;
  private watcherActive: boolean = false;
  private lastScanTime: string | null = null;
  private seenAlertGuids: Set<string> = new Set();

  // Dynamic carrier SMS gateway configuration (TextBee only)
  private textbeeApiKey: string = process.env.TEXTBEE_API_KEY || '';
  private textbeeDeviceId: string = process.env.TEXTBEE_DEVICE_ID || '';

  // Broadcast deduplication: track last broadcast message to prevent duplicates
  private lastBroadcastKey: string | null = null;
  private lastBroadcastTime: number = 0;
  private readonly BROADCAST_DEDUP_WINDOW_MS = 60000;

  // Delay between sequential SMS sends to avoid carrier rate limiting
  private readonly SMS_SEND_DELAY_MS = 15000;

  constructor(store?: SmsStore, alertService?: AlertService) {
    this.store = store || new SmsStore();
    this.alertService = alertService || new AlertService();
  }

  public getStore(): SmsStore {
    return this.store;
  }

  public startAutomatedWatcher(intervalMs = 60000): void {
    if (this.watcherActive) return;
    this.watcherActive = true;
    console.log('[JATAYU SMS] Automated Cyclone Alert Watcher started (interval: 60s)');

    // Run first scan immediately
    this.scanAndDispatchCycloneAlerts().catch((err) =>
      console.warn('[JATAYU SMS] Initial scan note:', err.message)
    );

    this.watcherInterval = setInterval(() => {
      this.scanAndDispatchCycloneAlerts().catch((err) =>
        console.warn('[JATAYU SMS] Periodic watcher scan note:', err.message)
      );
    }, intervalMs);
  }

  public stopAutomatedWatcher(): void {
    if (this.watcherInterval) {
      clearInterval(this.watcherInterval);
      this.watcherInterval = null;
    }
    this.watcherActive = false;
    console.log('[JATAYU SMS] Automated Cyclone Alert Watcher stopped');
  }

  public isWatcherActive(): boolean {
    return this.watcherActive;
  }

  public async scanAndDispatchCycloneAlerts(): Promise<{
    scannedAlerts: number;
    newCycloneAlertsFound: number;
    broadcastsDispatched: number;
  }> {
    this.lastScanTime = new Date().toISOString();
    try {
      const feed = await this.alertService.fetchRawIMDAlerts();
      const alerts = feed.alerts || [];

      // Filter for active Cyclone category or cyclonic wind alerts
      const cycloneAlerts = alerts.filter(
        (a) =>
          a.category === 'CYCLONE' ||
          a.headline.toUpperCase().includes('CYCLONE') ||
          a.description.toUpperCase().includes('CYCLONE') ||
          a.description.toUpperCase().includes('CYCLONIC')
      );

      let dispatched = 0;
      for (const alert of cycloneAlerts) {
        if (!this.seenAlertGuids.has(alert.id)) {
          this.seenAlertGuids.add(alert.id);

          const districtName = alert.affectedArea?.name || 'Coastal Zone';
          await this.dispatchLiveImdCycloneAlert(alert, [districtName]);
          dispatched++;
        }
      }

      return {
        scannedAlerts: alerts.length,
        newCycloneAlertsFound: cycloneAlerts.length,
        broadcastsDispatched: dispatched,
      };
    } catch (err: any) {
      console.warn('[JATAYU SMS] Watcher scan error:', err.message);
      return { scannedAlerts: 0, newCycloneAlertsFound: 0, broadcastsDispatched: 0 };
    }
  }

  public async dispatchLiveImdCycloneAlert(
    alert: DisasterAlert,
    targetDistricts: string[]
  ): Promise<SmsBroadcast> {
    const cycloneName = this.extractCycloneName(alert.description) || 'Bay of Bengal Storm';
    const districtStr = targetDistricts.join(', ') || 'Coastal Districts';

    const messageEn = `[JATAYU-IMD EMERGENCY SMS] Real-Time Cyclone Alert: IMD has issued a ${alert.severity} for ${districtStr}. Gale winds & squalls likely. Avoid coastal areas. Stay sheltered. Info: 1070. Ref: ${alert.id}`;
    const messageTe = `[జటాయు-IMD అత్యవసర హెచ్చరిక] ప్రత్యక్ష తుఫాను అలర్ట్: ${districtStr} జిల్లాలకు IMD ${alert.severity} హెచ్చరిక జారీ చేసింది. బలమైన గాలులు, వర్షం ఉండవచ్చు. సురక్షిత ప్రాంతాల్లో ఉండండి. సహాయం: 1070`;
    const messageHi = `[जटायु-IMD आपातकालीन SMS] लाइव चक्रवात चेतावनी: IMD द्वारा ${districtStr} के लिए ${alert.severity} जारी। तटीయ क्षेत्रों से दूर रहें और सुरक्षित आश्रय में रहें। हेल्पलाइन: 1070`;

    return this.executeBroadcast({
      stage: 'IMD_REALTIME',
      cycloneName,
      severity: alert.severity,
      leadTimeHours: 0,
      affectedDistricts: targetDistricts,
      messageEn,
      messageTe,
      messageHi,
      triggerSource: 'AUTOMATED_IMD_WATCHER',
    });
  }

  public async dispatchEarlyWarningStage(params: CycloneBroadcastParams): Promise<SmsBroadcast> {
    const cycloneName = params.cycloneName || 'Cyclone Remal / Sagar Watch';
    const districts = params.affectedDistricts && params.affectedDistricts.length > 0
      ? params.affectedDistricts
      : ['Bapatla', 'Chennai', 'Nellore', 'Machilipatnam', 'Tiruvallur'];
    const distStr = districts.join(', ');

    let leadTime = 72;
    let severity: 'ADVISORY' | 'WATCH' | 'WARNING' | 'EMERGENCY' = 'ADVISORY';
    let messageEn = '';
    let messageTe = '';
    let messageHi = '';

    switch (params.stage) {
      case 'PRE_WATCH_72H':
        leadTime = 72;
        severity = 'ADVISORY';
        messageEn = `[JATAYU-EARLY-WARNING] STAGE-1 PRE-CYCLONE WATCH (72h Lead-Time): Low pressure system forming in Bay of Bengal with high cyclogenesis probability towards ${distStr}. Review disaster supplies and shelter readiness. Helpline: 1070`;
        messageTe = `[జటాయు-ముందస్తు హెచ్చరిక] స్టేజ్-1 ముందస్తు గమనిక (72 గంటల ముందు): బంగాళాఖాతంలో అల్పపీడనం ${distStr} వైపు బలపడుతోంది. నిత్యావసరాలు, టార్పాలిన్లు సిద్ధం చేసుకోండి. హెల్ప్‌లైన్: 1070`;
        messageHi = `[जटायु-पूर्व चेतावनी] स्टेज-1 पूर्व सतर्कता (72 घंटे पहले): बंगाल की खाड़ी में चक्रवात का दबाव ${distStr} की ओर बढ़ रहा है। अपनी सुरक्षा सामग्री तैयार रखें। हेल्पलाइन: 1070`;
        break;

      case 'ALERT_48H':
        leadTime = 48;
        severity = 'WATCH';
        messageEn = `[JATAYU-EARLY-WARNING] STAGE-2 CYCLONE ALERT (48h Lead-Time): Cyclonic Storm '${cycloneName}' intensified, tracking towards ${distStr}. Total ban on sea venturing. Secure rooftop items and prepare Go-Bags. Helplines: 112 / 1070`;
        messageTe = `[జటాయు-హెచ్చరిక] స్టేజ్-2 తుఫాను అలర్ట్ (48 గంటల ముందు): '${cycloneName}' తుఫానుగా బలపడి ${distStr} వైపు దూసుకొస్తోంది. మత్స్యకారులు సముద్రంలోకి వెళ్లరాదు. అత్యవసర సంచులు సిద్ధం చేసుకోండి. 112/1070`;
        messageHi = `[जटायु चेतावनी] स्टेज-2 चक्रवात अलर्ट (48 घंटे पहले): चक्रवात '${cycloneName}' ${distStr} की ओर अग्रसर। समुद्र में जाना प्रतिबंधित। छत की वस्तुएं सुरक्षित करें। हेल्पलाइन: 112`;
        break;

      case 'WARNING_24H':
        leadTime = 24;
        severity = 'WARNING';
        messageEn = `[EMERGENCY WARNING] STAGE-3 CYCLONE WARNING (24h Lead-Time): Severe Storm '${cycloneName}' to make landfall near ${distStr}. Wind gusts 100-120 kmph & tidal surge. Low-lying residents must evacuate to designated relief camps now.`;
        messageTe = `[అత్యవసర హెచ్చరిక] స్టేజ్-3 తుఫాను వార్నింగ్ (24 గంటల ముందు): తీవ్ర తుఫాను '${cycloneName}' ${distStr} వద్ద తీరం దాటనుంది. గాలివేగం 100-120 కిమీ. లోతట్టు ప్రజలు వెంటనే పునరావాస కేంద్రాలకు తరలివెళ్లండి.`;
        messageHi = `[आपातकालीन चेतावनी] स्टेज-3 चक्रवात चेतावनी (24 घंटे पहले): भीषण चक्रवात '${cycloneName}' ${distStr} के पास टकराएगा। 100-120 किमी/घंटा हवाएं। तुरंत नजदीकी राहत शिविरों में जाएं।`;
        break;

      case 'LANDFALL_12H':
        leadTime = 12;
        severity = 'EMERGENCY';
        messageEn = `[RED ALERT CRITICAL] STAGE-4 LANDFALL IMMINENT (12h/Live): Cyclone '${cycloneName}' landfall underway near ${distStr}. Extreme gale winds & flooding. STRICTLY REMAIN INDOORS. Avoid powerlines and glass windows. Emergency: 112 / 1070`;
        messageTe = `[రెడ్ అలర్ట్ ప్రాణరక్షణ] స్టేజ్-4 తుఫాను తీరం దాటుతోంది (12 గంటలు/ప్రత్యక్షం): '${cycloneName}' తీరాన్ని తాకుతోంది. తీవ్ర గాలులు, వరద ప్రమాదం. ఎవరూ బయటకు రావద్దు. కిటికీలకు దూరంగా ఉండండి. అత్యవసరం: 112 / 1070`;
        messageHi = `[रेड अलर्ट आपातकाल] स्टेज-4 चक्रवात लैंडफॉल शुरू: चक्रवात '${cycloneName}' टकरा रहा है। प्रचंड हवाएं व भारी बारिश। घर के अंदर रहें, खिड़कियों से दूर रहें। आपातकालीन: 112 / 1070`;
        break;

      case 'IMD_REALTIME':
      default:
        leadTime = 0;
        severity = 'WARNING';
        messageEn = `[JATAYU-IMD ALERT]: Cyclone warning active for ${distStr}. Follow DDMA safety orders. Emergency Helpline: 1070`;
        messageTe = `[జటాయు-IMD అలర్ట్]: ${distStr} జిల్లాల్లో తుఫాను ప్రభావం. అధికారిక భద్రతా సూచనలు పాటించండి. హెల్ప్‌లైన్: 1070`;
        messageHi = `[जटायु-IMD अलर्ट]: ${distStr} के लिए चक्रवात चेतावनी सक्रिय। प्रशासन के निर्देशों का पालन करें। हेल्पलाइन: 1070`;
        break;
    }

    if (params.customMessage) {
      messageEn = params.customMessage;
    }

    return this.executeBroadcast({
      stage: params.stage,
      cycloneName,
      severity,
      leadTimeHours: leadTime,
      affectedDistricts: districts,
      messageEn,
      messageTe,
      messageHi,
      triggerSource: params.triggerSource || 'OPERATOR_EARLY_WARNING_DRILL',
    });
  }

  private async executeBroadcast(broadcastData: {
    stage: EarlyWarningStage;
    cycloneName: string;
    severity: 'ADVISORY' | 'WATCH' | 'WARNING' | 'EMERGENCY';
    leadTimeHours: number;
    affectedDistricts: string[];
    messageEn: string;
    messageTe: string;
    messageHi: string;
    triggerSource: 'AUTOMATED_IMD_WATCHER' | 'OPERATOR_EARLY_WARNING_DRILL' | 'MANUAL_DISPATCH';
  }): Promise<SmsBroadcast> {
    // Broadcast deduplication: prevent duplicate broadcasts within the dedup window
    const dedupKey = `${broadcastData.stage}:${broadcastData.affectedDistricts.join(',')}:${broadcastData.messageEn}`;
    const dedupNow = Date.now();
    if (this.lastBroadcastKey === dedupKey && (dedupNow - this.lastBroadcastTime) < this.BROADCAST_DEDUP_WINDOW_MS) {
      const remainingMs = this.BROADCAST_DEDUP_WINDOW_MS - (dedupNow - this.lastBroadcastTime);
      throw new Error(`Duplicate broadcast blocked. Same stage and message already dispatched. Try again in ${Math.ceil(remainingMs / 1000)} seconds.`);
    }
    this.lastBroadcastKey = dedupKey;
    this.lastBroadcastTime = dedupNow;

    const broadcastId = `BCAST-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;
    const now = new Date().toISOString();

    // Query subscribers matching affected districts
    const recipients = this.store.getSubscribersByDistricts(broadcastData.affectedDistricts);

    // Deliver to recipients using Free Hackathon Virtual Simulator (with optional Telegram / Twilio webhook)
    const deliveryRecords: SmsDeliveryRecord[] = [];
    let deliveredCount = 0;

    for (const sub of recipients) {
      let localizedMsg = broadcastData.messageEn;
      if (sub.language === 'te') localizedMsg = broadcastData.messageTe;
      else if (sub.language === 'hi') localizedMsg = broadcastData.messageHi;

      // Simulated instant zero-cost telecom delivery
      deliveryRecords.push({
        id: randomUUID(),
        broadcastId,
        subscriberId: sub.id,
        recipientName: sub.name,
        phone: sub.phone,
        district: sub.district,
        language: sub.language,
        message: localizedMsg,
        status: 'DELIVERED',
        sentAt: now,
        provider: 'FREE_HACKATHON_SIMULATOR',
      });
      deliveredCount++;
    }

    // Optional: If user configured a free Telegram Bot webhook in environment variables, dispatch notification
    const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
    const telegramChatId = process.env.TELEGRAM_CHAT_ID;
    if (telegramToken && telegramChatId) {
      try {
        const tgText = `🚨 *JATAYU CYCLONE SMS BROADCAST* 🚨\n*Stage:* ${broadcastData.stage} (${broadcastData.leadTimeHours}h Lead-Time)\n*Storm:* ${broadcastData.cycloneName}\n*Districts:* ${broadcastData.affectedDistricts.join(', ')}\n\n*English:*\n${broadcastData.messageEn}\n\n*Telugu:*\n${broadcastData.messageTe}`;
        await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: telegramChatId,
            text: tgText,
            parse_mode: 'Markdown',
          }),
        });
      } catch (tgErr: any) {
        console.warn('[JATAYU SMS] Telegram gateway dispatch note:', tgErr.message);
      }
    }

    const broadcast: SmsBroadcast = {
      id: broadcastId,
      stage: broadcastData.stage,
      cycloneName: broadcastData.cycloneName,
      severity: broadcastData.severity,
      leadTimeHours: broadcastData.leadTimeHours,
      affectedDistricts: broadcastData.affectedDistricts,
      messageEn: broadcastData.messageEn,
      messageTe: broadcastData.messageTe,
      messageHi: broadcastData.messageHi,
      dispatchedAt: now,
      totalRecipients: recipients.length,
      deliveredCount,
      failedCount: 0,
      provider: 'FREE_HACKATHON_SIMULATOR',
      triggerSource: broadcastData.triggerSource,
    };

    // Store in persistent SQLite
    this.store.recordBroadcast(broadcast);
    this.store.recordDeliveries(deliveryRecords);

    console.log(
      `[JATAYU SMS] Broadcast ${broadcastId} dispatched to ${deliveredCount} citizens across [${broadcastData.affectedDistricts.join(', ')}] (Stage: ${broadcastData.stage})`
    );

    return broadcast;
  }

  public setGatewayConfig(conf: SmsGatewayConfig): void {
    if (conf.textbeeApiKey !== undefined) this.textbeeApiKey = conf.textbeeApiKey.trim();
    if (conf.textbeeDeviceId !== undefined) this.textbeeDeviceId = conf.textbeeDeviceId.trim();
    console.log('[JATAYU SMS] TextBee gateway credentials updated in memory.');
  }

  public getGatewayStatus(): {
    activeProvider: string;
    hasTextBee: boolean;
    hasTelegram: boolean;
  } {
    const hasTextBee = Boolean(this.textbeeApiKey);
    const hasTelegram = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);

    let activeProvider = 'VIRTUAL_TELECOM_SIMULATOR (Demo Mode)';
    if (hasTextBee) activeProvider = 'TEXTBEE_ANDROID_GATEWAY (Live Cellular SMS)';

    return {
      activeProvider,
      hasTextBee,
      hasTelegram,
    };
  }

  /**
   * Analyzes GSM-7 vs UCS-2 (Unicode) encoding, message segmentation, and emergency contact retention.
   * GSM-7: 160 chars for single segment, 153 chars for concatenated parts.
   * UCS-2 (Unicode: Hindi, Telugu, Tamil): 70 chars for single segment, 67 chars for concatenated parts.
   */
  public analyzeSmsEncoding(message: string): SmsEncodingAnalysis {
    // GSM 03.38 Basic Character Set
    const gsm7Regex = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1bÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà|^{}\[~\]\\€]*$/;
    const isGsm7 = gsm7Regex.test(message);
    const charCount = Array.from(message).length;

    let segmentCount = 1;
    let maxSegmentChars = isGsm7 ? 160 : 70;

    if (isGsm7) {
      if (charCount > 160) {
        segmentCount = Math.ceil(charCount / 153);
      }
    } else {
      if (charCount > 70) {
        segmentCount = Math.ceil(charCount / 67);
      }
    }

    // Emergency contact numbers that must be preserved
    const expectedHelplines = ['112', '108', '1070', '1077', '1913', '040-21111111'];
    const preserved = expectedHelplines.filter((num) => message.includes(num));
    const emergencyContactPreserved = preserved.length > 0;

    return {
      encoding: isGsm7 ? 'GSM-7' : 'UCS-2',
      characterCount: charCount,
      segmentCount,
      maxSegmentCharacters: maxSegmentChars,
      emergencyContactPreserved,
      preservedEmergencyNumbers: preserved,
    };
  }

  public async sendRealSms(
    phone: string,
    message: string,
    isSimulation = false
  ): Promise<RealSmsResult> {
    const encodingAnalysis = this.analyzeSmsEncoding(message);

    // STRICT ADAPTER-LAYER SIMULATION ISOLATION:
    // If marked as simulation, NEVER invoke physical telecom gateways.
    if (isSimulation) {
      const simId = `SIM-${Date.now().toString(36).toUpperCase()}`;
      return {
        success: true,
        provider: 'TELECOM_SIMULATOR',
        phone: phone.trim(),
        status: 'DELIVERED',
        externalId: simId,
        note: 'Simulated disaster alert dispatched strictly to isolated telecom sandbox.',
        encodingAnalysis,
      };
    }

    const rawClean = phone.trim().replace(/[^\d+]/g, '');
    const digitsOnly = rawClean.replace(/\D/g, '');
    const formattedE164 = rawClean.startsWith('+')
      ? rawClean
      : digitsOnly.length === 10
      ? `+91${digitsOnly}`
      : `+${digitsOnly}`;

    // TextBee is the ONLY SMS provider. No Fast2SMS, Twilio, or custom gateway fallbacks.
    if (!this.textbeeApiKey) {
      return {
        success: false,
        provider: 'TEXTBEE_ANDROID_GATEWAY',
        phone: formattedE164,
        status: 'FAILED',
        error: 'TextBee API key not configured. Add TEXTBEE_API_KEY and TEXTBEE_DEVICE_ID to backend/.env.',
        encodingAnalysis,
      };
    }

    try {
      console.log(`[JATAYU SMS] Dispatching live SMS via TextBee to ${formattedE164}...`);
      const response = await fetch('https://api.textbee.dev/api/v1/gateway/send-sms', {
        method: 'POST',
        headers: {
          'x-api-key': this.textbeeApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recipients: [formattedE164],
          message,
          deviceId: this.textbeeDeviceId || undefined,
        }),
      });
      const data = (await response.json()) as any;

      if (response.ok && data?.data?.success === true) {
        console.log(`[JATAYU SMS] TextBee accepted SMS! Batch ID: ${data?.data?.smsBatchId}`);
        return {
          success: true,
          provider: 'TEXTBEE_ANDROID_GATEWAY',
          phone: formattedE164,
          status: 'QUEUED',
          externalId: data?.data?.smsBatchId || `TEXTBEE-${Date.now()}`,
          note: 'Message accepted by TextBee and queued for delivery via Android gateway. A 200 response means accepted, not yet delivered.',
          encodingAnalysis,
        };
      }

      console.warn('[JATAYU SMS] TextBee returned non-success:', response.status, data?.message || data);
      return {
        success: false,
        provider: 'TEXTBEE_ANDROID_GATEWAY',
        phone: formattedE164,
        status: 'FAILED',
        error: data?.message || `TextBee API returned HTTP ${response.status}`,
        encodingAnalysis,
      };
    } catch (err: any) {
      console.warn('[JATAYU SMS] TextBee exception:', err.message);
      return {
        success: false,
        provider: 'TEXTBEE_ANDROID_GATEWAY',
        phone: formattedE164,
        status: 'FAILED',
        error: err.message || 'TextBee request failed.',
        encodingAnalysis,
      };
    }
  }

  // Demo SMS recipient numbers (configured demo recipients)
  private static readonly DEMO_RECIPIENTS: Array<{ name: string; phone: string }> = [
    { name: 'Demo Recipient 1', phone: '+91 9550579999' },
    { name: 'Demo Recipient 2', phone: '+91 9912542120' },
    { name: 'Demo Recipient 3', phone: '+91 6281004378' },
    { name: 'Demo Recipient 4', phone: '+91 9959964747' },
  ];

  public async checkTextBeeDevice(): Promise<TextBeeDeviceStatus> {
    if (!this.textbeeApiKey) {
      return { success: false, error: 'TextBee API key not configured.' };
    }

    try {
      const response = await fetch('https://api.textbee.dev/api/v1/gateway/devices', {
        method: 'GET',
        headers: {
          'x-api-key': this.textbeeApiKey,
          'Content-Type': 'application/json',
        },
      });
      const data = (await response.json()) as any;

      if (!response.ok || !data?.data || !Array.isArray(data.data)) {
        return {
          success: false,
          error: data?.message || `TextBee devices API returned HTTP ${response.status}`,
        };
      }

      const devices = data.data as Array<{
        _id: string;
        name: string;
        enabled: boolean;
        isDefault: boolean;
        lastHeartbeat?: string;
      }>;

      const targetDevice = this.textbeeDeviceId
        ? devices.find((d) => d._id === this.textbeeDeviceId)
        : devices.find((d) => d.enabled && d.isDefault) || devices.find((d) => d.enabled);

      if (!targetDevice) {
        return {
          success: false,
          error: this.textbeeDeviceId
            ? `Configured device ID '${this.textbeeDeviceId}' not found on your TextBee account.`
            : 'No enabled TextBee device found. Register an Android device in the TextBee dashboard.',
        };
      }

      const lastHb = targetDevice.lastHeartbeat ? new Date(targetDevice.lastHeartbeat).getTime() : 0;
      const now = Date.now();
      const heartbeatAgeMinutes = lastHb > 0 ? (now - lastHb) / (1000 * 60) : Infinity;
      const online = targetDevice.enabled && heartbeatAgeMinutes < 60;

      return {
        success: true,
        deviceId: targetDevice._id,
        deviceName: targetDevice.name,
        enabled: targetDevice.enabled,
        online,
        lastHeartbeat: targetDevice.lastHeartbeat,
      };
    } catch (err: any) {
      return { success: false, error: err.message || 'TextBee device check failed.' };
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  public async checkMessageStatus(batchId?: string): Promise<{
    success: boolean;
    total: number;
    delivered: number;
    failed: number;
    dispatched: number;
    messages: Array<{
      id: string;
      recipient: string;
      message: string;
      status: string;
      requestedAt: string;
      dispatchedAt?: string;
    }>;
    error?: string;
  }> {
    if (!this.textbeeApiKey) {
      return { success: false, total: 0, delivered: 0, failed: 0, dispatched: 0, messages: [], error: 'TextBee API key not configured.' };
    }

    try {
      const path = batchId ? `/api/v1/gateway/messages?batchId=${encodeURIComponent(batchId)}` : '/api/v1/gateway/messages?limit=100';
      const response = await fetch('https://api.textbee.dev' + path, {
        method: 'GET',
        headers: {
          'x-api-key': this.textbeeApiKey,
          'Content-Type': 'application/json',
        },
      });
      const data = (await response.json()) as any;

      if (!response.ok || !data?.data) {
        return {
          success: false,
          total: 0,
          delivered: 0,
          failed: 0,
          dispatched: 0,
          messages: [],
          error: data?.message || `TextBee messages API returned HTTP ${response.status}`,
        };
      }

      const messages = data.data as Array<{
        _id: string;
        recipient: string;
        message: string;
        status: string;
        requestedAt: string;
        dispatchedAt?: string;
        smsBatch?: string;
      }>;

      const filtered = batchId ? messages.filter((m) => m.smsBatch === batchId) : messages;
      const delivered = filtered.filter((m) => m.status === 'delivered').length;
      const failed = filtered.filter((m) => m.status === 'failed').length;
      const dispatched = filtered.filter((m) => m.status === 'dispatched').length;

      return {
        success: true,
        total: filtered.length,
        delivered,
        failed,
        dispatched,
        messages: filtered.map((m) => ({
          id: m._id,
          recipient: m.recipient,
          message: m.message,
          status: m.status,
          requestedAt: m.requestedAt,
          dispatchedAt: m.dispatchedAt,
        })),
      };
    } catch (err: any) {
      return { success: false, total: 0, delivered: 0, failed: 0, dispatched: 0, messages: [], error: err.message || 'Message status check failed.' };
    }
  }

  public async sendSmsToDemoNumbers(message: string): Promise<DemoSmsResult> {
    if (!this.textbeeApiKey) {
      return {
        success: false,
        totalRecipients: 0,
        accepted: 0,
        failed: 0,
        results: [],
      };
    }

    const results: DemoSmsResult['results'] = [];
    let accepted = 0;
    let failed = 0;

    const cleanRecipients = SmsService.DEMO_RECIPIENTS.map((r) => ({
      name: r.name,
      phone: r.phone.replace(/[^\d+]/g, ''),
    }));

    // Validate all numbers before sending
    const invalid = cleanRecipients.filter((r) => {
      const digitsOnly = r.phone.replace(/\D/g, '');
      return !(digitsOnly.length === 10 || (digitsOnly.length === 12 && digitsOnly.startsWith('91')));
    });

    if (invalid.length > 0) {
      for (const r of invalid) {
        results.push({ phone: r.phone, name: r.name, accepted: false, error: 'Invalid phone number format.' });
        failed++;
      }
      for (const r of cleanRecipients.filter((r) => !invalid.includes(r))) {
        results.push({ phone: r.phone, name: r.name, accepted: false, error: 'Batch aborted due to invalid recipient.' });
        failed++;
      }
      return { success: false, totalRecipients: cleanRecipients.length, accepted, failed, results };
    }

    try {
      console.log(`[JATAYU SMS] Dispatching demo SMS via TextBee to ${cleanRecipients.length} recipients sequentially...`);
      for (let i = 0; i < cleanRecipients.length; i++) {
        const r = cleanRecipients[i];
        try {
          const response = await fetch('https://api.textbee.dev/api/v1/gateway/send-sms', {
            method: 'POST',
            headers: {
              'x-api-key': this.textbeeApiKey,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              recipients: [r.phone],
              message,
              deviceId: this.textbeeDeviceId || undefined,
            }),
          });
          const data = (await response.json()) as any;

          if (response.ok && data?.data?.success === true) {
            const batchId = data?.data?.smsBatchId || `TEXTBEE-${Date.now()}`;
            results.push({ phone: r.phone, name: r.name, accepted: true, messageId: batchId });
            accepted++;
            console.log(`[JATAYU SMS] SMS accepted for ${r.phone} (${i + 1}/${cleanRecipients.length}), batch: ${batchId}`);
          } else {
            const errMsg = data?.message || `TextBee API returned HTTP ${response.status}`;
            results.push({ phone: r.phone, name: r.name, accepted: false, error: errMsg });
            failed++;
            console.warn(`[JATAYU SMS] SMS rejected for ${r.phone}:`, errMsg);
          }
        } catch (err: any) {
          const errMsg = err.message || 'Request failed.';
          results.push({ phone: r.phone, name: r.name, accepted: false, error: errMsg });
          failed++;
          console.warn(`[JATAYU SMS] SMS exception for ${r.phone}:`, errMsg);
        }

        // Delay between sends to avoid carrier rate limiting (skip delay after last recipient)
        if (i < cleanRecipients.length - 1) {
          await this.sleep(this.SMS_SEND_DELAY_MS);
        }
      }
      console.log(`[JATAYU SMS] Demo SMS sequence complete: ${accepted} accepted, ${failed} failed of ${cleanRecipients.length}`);
    } catch (err: any) {
      const errMsg = err.message || 'Sequence failed.';
      console.warn('[JATAYU SMS] Demo sequence exception:', errMsg);
    }

    return {
      success: failed === 0,
      totalRecipients: cleanRecipients.length,
      accepted,
      failed,
      results,
    };
  }

  public async sendDirectSms(params: {
    phone: string;
    message: string;
    recipientName?: string;
    district?: string;
    language?: 'en' | 'te' | 'hi' | 'ta';
  }): Promise<{
    success: boolean;
    delivery: SmsDeliveryRecord;
    provider: string;
    note?: string;
  }> {
    const rawPhone = params.phone.trim();
    const smsRes = await this.sendRealSms(rawPhone, params.message);

    const now = new Date().toISOString();
    const deliveryId = randomUUID();
    const delivery: SmsDeliveryRecord = {
      id: deliveryId,
      broadcastId: `DIRECT-${Date.now().toString(36).toUpperCase()}`,
      subscriberId: `manual_${Date.now()}`,
      recipientName: params.recipientName || 'Authorized Field Contact',
      phone: smsRes.phone,
      district: params.district || 'Command Central',
      language: params.language || 'en',
      message: params.message,
      status: smsRes.status,
      sentAt: now,
      provider: smsRes.provider,
    };

    // Store in persistent SQLite
    this.store.recordDeliveries([delivery]);

    console.log(
      `[JATAYU SMS] Direct SMS sent to real number ${smsRes.phone} (${smsRes.provider}, status: ${smsRes.status})`
    );

    return {
      success: smsRes.success,
      delivery,
      provider: smsRes.provider,
      note: smsRes.note,
    };
  }

  public getStats(): SmsStats {
    return this.store.getStats(this.watcherActive, this.lastScanTime);
  }

  private extractCycloneName(desc: string): string | null {
    const match = desc.match(/(?:CYCLONE|CYCLONIC STORM)\s+["']?([A-Z0-9_\-]+)["']?/i);
    return match ? match[1] : null;
  }
}

export const smsService = new SmsService();
