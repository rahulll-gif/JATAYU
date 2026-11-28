import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  Radio,
  Send,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Users,
  Smartphone,
  RefreshCw,
  PlusCircle,
  Trash2,
  Bell,
  Clock,
  Zap,
  Lock,
  Key,
  Sparkles,
  ArrowRight,
  Settings2,
  Check,
  Phone,
} from 'lucide-react';
import { SectionHeader } from '../components/common/SectionHeader';
import { MetricCard } from '../components/common/MetricCard';
import { CitizenPhoneSimulator } from '../components/sms/CitizenPhoneSimulator';
import { SmsConfirmModal } from '../components/sms/SmsConfirmModal';
import { LoginModal } from '../components/auth/LoginModal';
import { AuthContext } from '../context/AuthContext';
import {
  SmsSubscriber,
  SmsBroadcast,
  SmsDeliveryRecord,
  SmsStats,
  EarlyWarningStage,
} from '../types';
import {
  getSmsStats,
  getSmsSubscribers,
  addSmsSubscriber,
  deleteSmsSubscriber,
  getSmsBroadcasts,
  getRecentSmsDeliveries,
  triggerCycloneStage,
  toggleSmsWatcher,
  scanSmsWatcherNow,
  sendDirectSms,
  sendDemoSms,
  getSmsGatewayStatus,
  configureSmsGateway,
  checkTextBeeDevice,
} from '../services/sms';
import {
  isFcmSupported,
  requestNotificationPermission,
  getFcmToken,
  registerDeviceToken,
  subscribeToDemoTopic,
  unsubscribeFromDemoTopic,
  getDemoDeviceCount,
  sendPushBroadcast,
  onForegroundMessage,
  FCM_DEMO_TOPIC,
} from '../services/fcm';

// Standard 4-Stage Multilingual Warning Templates
const TEMPLATES: Record<string, Record<'en' | 'te' | 'hi' | 'ta', string>> = {
  PRE_WATCH_72H: {
    en: '[JATAYU-EARLY-WARNING] STAGE-1 PRE-CYCLONE WATCH (72h Lead-Time): Depression detected in Bay of Bengal. Coastal advisory issued. Stock essentials and secure vessels. Helpline: 1070',
    te: '[జటాయు-ముందస్తు హెచ్చరిక] స్టేజ్-1 ముందస్తు గమనిక (72 గంటల ముందు): బంగాళాఖాతంలో అల్పపీడనం బలపడుతోంది. నిత్యావసరాలు సిద్ధం చేసుకోండి. హెల్ప్‌లైన్: 1070',
    hi: '[जटायु-पूर्व चेतावनी] स्टेज-1 पूर्व सतर्कता (72 घंटे पहले): बंगाल की खाड़ी में चक्रवात का दबाव बढ़ रहा है। सुरक्षा सामग्री तैयार रखें। हेल्पलाइन: 1070',
    ta: '[ஜடாயு எச்சரிக்கை] நிலை-1 புயல் முன்னெச்சரிக்கை (72 மணிநேரம்): வங்காள விரிகுடாவில் புயல் சின்னம் உருவாகியுள்ளது. பாதுகாப்பு ஏற்பாடுகளை செய்யவும். உதவி: 1070',
  },
  ALERT_48H: {
    en: '[JATAYU-EARLY-WARNING] STAGE-2 CYCLONE ALERT (48h Lead-Time): Cyclonic storm intensified. Total ban on sea venturing. Prepare emergency Go-Bags. Helplines: 112 / 1070',
    te: '[జటాయు-హెచ్చరిక] స్టేజ్-2 తుఫాను అలర్ట్ (48 గంటల ముందు): తుఫానుగా బలపడి దూసుకొస్తోంది. మత్స్యకారులు సముద్రంలోకి వెళ్లరాదు. అత్యవసర సంచులు సిద్ధం చేసుకోండి. 112/1070',
    hi: '[जटायु चेतावनी] स्टेज-2 चक्रवात अलर्ट (48 घंटे पहले): चक्रवात आगे बढ़ रहा है। समुद्र में जाना प्रतिबंधित। छत की वस्तुएं सुरक्षित करें। हेल्पलाइन: 112',
    ta: '[ஜடாயு எச்சரிக்கை] நிலை-2 புயல் தீவிர எச்சரிக்கை (48 மணிநேரம்): கடலுக்கு செல்ல தடை. அவசர பாதுகாப்பு பைகளை தயாராக வைக்கவும். 112 / 1070',
  },
  WARNING_24H: {
    en: '[EMERGENCY WARNING] STAGE-3 CYCLONE WARNING (24h Lead-Time): Severe cyclonic storm approaching coastal sector. Low-lying residents must evacuate to designated relief shelters immediately.',
    te: '[అత్యవసర హెచ్చరిక] స్టేజ్-3 తుఫాను వార్నింగ్ (24 గంటల ముందు): తీవ్ర తుఫాను తీరం దాటనుంది. లోతట్టు ప్రజలు వెంటనే పునరావాస కేంద్రాలకు తరలివెళ్లండి. అధికారుల సూచనలు పాటించండి.',
    hi: '[आपातकालीन चेतावनी] स्टेज-3 चक्रवात चेतावनी (24 घंटे पहले): भीषण चक्रवात टकराने वाला है। तुरंत नजदीकी राहत शिविरों में जाएं।',
    ta: '[அவசர எச்சரிக்கை] நிலை-3 புயல் எச்சரிக்கை (24 மணிநேரம்): கரையோர மக்கள் உடனடியாக நிவாரண முகாம்களுக்கு செல்லவும்.',
  },
  LANDFALL_12H: {
    en: '[RED ALERT CRITICAL] STAGE-4 LANDFALL IMMINENT (12h/Live): Extreme gale winds and surge underway. STRICTLY REMAIN INDOORS. Avoid power lines and windows. Emergency: 112 / 1070',
    te: '[రెడ్ అలర్ట్ ప్రాణరక్షణ] స్టేజ్-4 తుఫాను తీరం దాటుతోంది: తీవ్ర గాలులు, వరద ప్రమాదం. ఎవరూ బయటకు రావద్దు. కిటికీలకు దూరంగా ఉండండి. అత్యవసరం: 112 / 1070',
    hi: '[रेड अलर्ट आपातकाल] स्टेज-4 चक्रवात लैंडफॉल शुरू: भारी आंधी-तूफान। घर के अंदर रहें, खिड़कियों से दूर रहें। आपातकालीन: 112 / 1070',
    ta: '[சிவப்பு எச்சரிக்கை] நிலை-4 புயல் கரையை கடக்கிறது: பலத்த காற்று மற்றும் வெள்ள அபாயம். வீட்டிலேயே பாதுகாப்பாக இருக்கவும். அவசரம்: 112 / 1070',
  },
  CUSTOM: {
    en: '[JATAYU EMERGENCY ALERT] Urgent civil protection advisory issued for coastal sector. Comply with local disaster management directives.',
    te: '[జటాయు అత్యవసర సందేశం] తీరప్రాంత ప్రజలకు అత్యవసర సూచన. స్థానిక విపత్తు నిర్వహణ అధికారుల ఆదేశాలను పాటించండి.',
    hi: '[जटायु आपातकालीन संदेश] तटीय क्षेत्र के लिए आवश्यक सुरक्षा निर्देश जारी। स्थानीय आपदा प्रबंधन के निर्देशों का पालन करें।',
    ta: '[ஜடாயு அவசர செய்தி] கரையோரப் பகுதிக்கு அவசர பாதுகாப்பு வழிகாட்டுதல். பேரிடர் மேலாண்மை உத்தரவுகளைப் பின்பற்றவும்.',
  },
};

export const SmsAlertsPage: React.FC = () => {
  const auth = useContext(AuthContext);
  const { user } = auth ?? {};
  const userRole = user?.role;
  const ROLE_LABELS: Record<string, string> = {
    ADMIN: 'System Administrator',
    RESPONDER: 'Authorized Response Commander',
    RESEARCHER: 'QA Commander',
    GOVERNMENT: 'Government Liaison',
    CITIZEN: 'Citizen',
  };
  const roleLabel = user ? (ROLE_LABELS[userRole ?? 'CITIZEN'] || (userRole ?? 'Public')) : 'Public';
  const pageTitle = `Emergency SMS Console · ${roleLabel}`;

  const isAuthorized = !auth || Boolean(
    auth.user &&
      (auth.user.role === 'RESPONDER' ||
        auth.user.role === 'GOVERNMENT' ||
        auth.user.role === 'ADMIN' ||
        auth.user.role === 'RESEARCHER')
  );

  const canSendDirectSms = Boolean(auth?.user && (auth.user.role === 'RESPONDER' || auth.user.role === 'ADMIN'));
  const canSendBroadcast = Boolean(auth?.user && (auth.user.role === 'RESPONDER' || auth.user.role === 'ADMIN'));
  const canSendDemo = Boolean(auth?.user && (auth.user.role === 'RESPONDER' || auth.user.role === 'ADMIN' || auth.user.role === 'RESEARCHER'));
  const canConfigureGateway = Boolean(auth?.user && auth.user.role === 'ADMIN');
  const canViewAll = Boolean(auth?.user && (auth.user.role === 'RESPONDER' || auth.user.role === 'ADMIN' || auth.user.role === 'RESEARCHER'));

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isLoggingInDemo, setIsLoggingInDemo] = useState(false);

  const [stats, setStats] = useState<SmsStats | null>(null);
  const [subscribers, setSubscribers] = useState<SmsSubscriber[]>([]);
  const [broadcasts, setBroadcasts] = useState<SmsBroadcast[]>([]);
  const [deliveries, setDeliveries] = useState<SmsDeliveryRecord[]>([]);
  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [dispatchSuccess, setDispatchSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Direct SMS to Real Phone Number States
  const [directPhone, setDirectPhone] = useState('+91 ');
  const [directName, setDirectName] = useState('');
  const [directDistrict, setDirectDistrict] = useState('Bapatla');
  const [directLanguage, setDirectLanguage] = useState<'en' | 'te' | 'hi' | 'ta'>('te');
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>('WARNING_24H');
  const [directMessageText, setDirectMessageText] = useState<string>(
    TEMPLATES.WARNING_24H.te
  );
  const [isSendingDirect, setIsSendingDirect] = useState(false);
  const [directSmsSuccess, setDirectSmsSuccess] = useState<string | null>(null);

  // Demo SMS Broadcast (TextBee) States
  const [demoSmsMessage, setDemoSmsMessage] = useState<string>('');
  const [isSendingDemoSms, setIsSendingDemoSms] = useState(false);
  const [demoSmsResult, setDemoSmsResult] = useState<{
    success: boolean;
    totalRecipients: number;
    accepted: number;
    failed: number;
    results: Array<{ phone: string; name: string; accepted: boolean; messageId?: string; error?: string }>;
  } | null>(null);
  const [demoSmsError, setDemoSmsError] = useState<string | null>(null);
  const [textbeeDeviceStatus, setTextbeeDeviceStatus] = useState<{ success: boolean; deviceId?: string; deviceName?: string; enabled?: boolean; online?: boolean; lastHeartbeat?: string; error?: string } | null>(null);
  const [hasTextBeeKey, setHasTextBeeKey] = useState(false);

  // Gateway Configuration States
  const [gatewayStatus, setGatewayStatus] = useState<{
    activeProvider: string;
    hasTextBee: boolean;
    hasTelegram: boolean;
  } | null>(null);
  const [showGatewayDrawer, setShowGatewayDrawer] = useState(false);
  const [textbeeApiKeyInput, setTextbeeApiKeyInput] = useState('');
  const [textbeeDeviceIdInput, setTextbeeDeviceIdInput] = useState('');
  const [gatewayConfigSaved, setGatewayConfigSaved] = useState(false);

  // Firebase Cloud Messaging States
  const [fcmSupported, setFcmSupported] = useState<boolean>(false);
  const [notificationPermission, setNotificationPermission] = useState<'granted' | 'denied' | 'default' | null>(null);
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [deviceRegistered, setDeviceRegistered] = useState<boolean>(false);
  const [subscribedToDemo, setSubscribedToDemo] = useState<boolean>(false);
  const [demoDeviceCount, setDemoDeviceCount] = useState<number>(0);
  const [isEnablingPush, setIsEnablingPush] = useState<boolean>(false);
  const [isSubscribing, setIsSubscribing] = useState<boolean>(false);
  const [isBroadcastingPush, setIsBroadcastingPush] = useState<boolean>(false);
  const [pushMessage, setPushMessage] = useState<string>('');

  // Form State for Adding Citizen to Registry
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('+91 ');
  const [newDistrict, setNewDistrict] = useState('Chennai');
  const [newLanguage, setNewLanguage] = useState<'en' | 'te' | 'hi' | 'ta'>('te');

  // Custom drill storm name
  const [stormName, setStormName] = useState('Cyclone Michaung-02');

  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    type: 'direct' | 'stage' | 'demo';
    data: {
      alertTitle: string;
      severity: 'ADVISORY' | 'WATCH' | 'WARNING' | 'EMERGENCY' | 'CUSTOM';
      message: string;
      targetDistrict: string;
      recipientCount: number;
      recipientPhones?: string[];
      language: string;
      provider: string;
      isRealSms: boolean;
    };
  } | null>(null);

  // Submission prevention ref to avoid duplicate requests
  const submissionRef = React.useRef(false);

  const loadAllData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [statsRes, subsRes, bcastRes, delivRes, gwRes] = await Promise.all([
        getSmsStats(),
        getSmsSubscribers(),
        getSmsBroadcasts(15),
        getRecentSmsDeliveries(30),
        getSmsGatewayStatus().catch(() => null),
      ]);
      setStats(statsRes);
      setSubscribers(subsRes.subscribers || []);
      setBroadcasts(bcastRes.broadcasts || []);
      setDeliveries(delivRes.deliveries || []);
      if (gwRes) setGatewayStatus(gwRes);
      if (!selectedSubId && subsRes.subscribers?.length > 0) {
        setSelectedSubId(subsRes.subscribers[0].id);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load SMS system data.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedSubId]);

  useEffect(() => {
    if (isAuthorized) {
      loadAllData();
      void checkTextBeeDeviceHandler();
      const interval = setInterval(loadAllData, 10000);
      return () => clearInterval(interval);
    }
  }, [isAuthorized, loadAllData]);

  // Firebase Cloud Messaging initialization
  useEffect(() => {
    const initFcm = async () => {
      const supported = isFcmSupported();
      setFcmSupported(supported);
      if (!supported) return;

      // Check current notification permission
      setNotificationPermission(Notification.permission as any);

      // Listen to foreground messages
      onForegroundMessage((payload) => {
        console.log('[JATAYU FCM] Foreground message received:', payload);
        setDispatchSuccess(
          `Push notification received: ${payload.notification?.title || 'JATAYU Alert'} - ${payload.notification?.body || ''}`
        );
      });
    };

    initFcm();
  }, [isAuthorized]);

  // Sync message template when user selects a different stage or language
  useEffect(() => {
    const templateObj = TEMPLATES[selectedTemplateKey];
    if (templateObj && templateObj[directLanguage]) {
      setDirectMessageText(templateObj[directLanguage]);
    }
  }, [selectedTemplateKey, directLanguage]);

  const handleInstantDemoLogin = async () => {
    if (!auth) return;
    try {
      setIsLoggingInDemo(true);
      setError(null);
      await auth.login('responder_officer', 'JatayuResponder2026!');
    } catch (err: any) {
      // If responder_officer not yet provisioned in older db instance, fall back to qa_commander
      try {
        await auth.login('qa_commander', 'JatayuResearcher2026!');
      } catch (innerErr: any) {
        setError(innerErr.message || 'Failed to authenticate demo response account.');
      }
    } finally {
      setIsLoggingInDemo(false);
    }
  };

  const handleTriggerStage = async (stage: EarlyWarningStage) => {
    if (submissionRef.current) return;
    submissionRef.current = true;

    const stageLabels: Record<string, { title: string; severity: 'ADVISORY' | 'WATCH' | 'WARNING' | 'EMERGENCY'; districts: string[] }> = {
      PRE_WATCH_72H: { title: '72H Pre-Cyclone Watch', severity: 'ADVISORY', districts: ['Bapatla', 'Chennai', 'Nellore', 'Machilipatnam', 'Tiruvallur'] },
      ALERT_48H: { title: '48H Cyclone Alert', severity: 'WATCH', districts: ['Bapatla', 'Chennai', 'Nellore', 'Machilipatnam', 'Tiruvallur'] },
      WARNING_24H: { title: '24H Cyclone Warning / Evacuation', severity: 'WARNING', districts: ['Bapatla', 'Chennai', 'Nellore', 'Machilipatnam', 'Tiruvallur'] },
      LANDFALL_12H: { title: '12H Landfall Emergency', severity: 'EMERGENCY', districts: ['Bapatla', 'Chennai', 'Nellore', 'Machilipatnam', 'Tiruvallur'] },
    };

    const stageInfo = stageLabels[stage];
    const message = TEMPLATES[stage as keyof typeof TEMPLATES]?.[directLanguage] || TEMPLATES[stage as keyof typeof TEMPLATES]?.en;

    setConfirmModal({
      isOpen: true,
      type: 'stage',
      data: {
        alertTitle: stageInfo.title,
        severity: stageInfo.severity,
        message,
        targetDistrict: stageInfo.districts.join(', '),
        recipientCount: subscribers.length,
        recipientPhones: subscribers.map(s => s.phone),
        language: directLanguage,
        provider: gatewayStatus?.hasTextBee ? 'TEXTBEE (Android Gateway)' : 'Telecom Simulator',
        isRealSms: true,
      },
    });
  };

  const handleSendDirectSms = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = directPhone.trim();
    if (!cleanPhone || cleanPhone.length < 8) {
      setError('Please enter a valid phone number with country code (e.g. +91 98765 43210).');
      return;
    }
    if (!directMessageText.trim()) {
      setError('Emergency SMS message content cannot be empty.');
      return;
    }

    if (submissionRef.current) return;
    submissionRef.current = true;

    setConfirmModal({
      isOpen: true,
      type: 'direct',
      data: {
        alertTitle: 'Direct SMS Dispatch',
        severity: 'CUSTOM',
        message: directMessageText.trim(),
        targetDistrict: directDistrict,
        recipientCount: 1,
        recipientPhones: [cleanPhone],
        language: directLanguage,
        provider: gatewayStatus?.hasTextBee ? 'TEXTBEE (Android Gateway)' : 'Telecom Simulator',
        isRealSms: true,
      },
    });
  };

  const handleConfirmSend = async () => {
    if (!confirmModal) return;
    const { type, data } = confirmModal;

    setError(null);
    setDispatchSuccess(null);
    setDemoSmsResult(null);
    setDemoSmsError(null);

    try {
      if (type === 'direct') {
        setIsSendingDirect(true);
        const res = await sendDirectSms({
          phone: data.recipientPhones![0],
          message: data.message,
          recipientName: directName.trim() || 'Field Response Contact',
          district: data.targetDistrict,
          language: data.language as any,
        });
        setDirectSmsSuccess(
          `Direct SMS dispatched to ${res.delivery.phone}! Status: ${res.delivery.status} (Carrier Gateway: ${res.provider})`
        );
        await loadAllData();
      } else if (type === 'stage') {
        setIsDispatching(true);
        const stageMap: Record<string, EarlyWarningStage> = {
          '72H Pre-Cyclone Watch': 'PRE_WATCH_72H',
          '48H Cyclone Alert': 'ALERT_48H',
          '24H Cyclone Warning / Evacuation': 'WARNING_24H',
          '12H Landfall Emergency': 'LANDFALL_12H',
        };
        const stage = stageMap[data.alertTitle] || 'PRE_WATCH_72H';
        const res = await triggerCycloneStage({
          stage,
          cycloneName: stormName,
          affectedDistricts: data.targetDistrict.split(', ').filter(Boolean),
        });
        setDispatchSuccess(
          `Emergency SMS broadcast dispatched (${stage}) to ${res.broadcast.deliveredCount} citizens!`
        );
        await loadAllData();
      } else if (type === 'demo') {
        setIsSendingDemoSms(true);
        const res = await sendDemoSms(data.message);
        setDemoSmsResult(res);
        if (res.success) {
          setDispatchSuccess(`Demo SMS sent: ${res.accepted}/${res.totalRecipients} accepted by TextBee.`);
        } else {
          setDemoSmsError(`Demo SMS partially failed: ${res.accepted} accepted, ${res.failed} failed.`);
        }
      }
    } catch (err: any) {
      if (type === 'demo') {
        setDemoSmsError(err.message || 'Failed to send demo SMS.');
      } else {
        setError(err.message || 'Failed to send SMS.');
      }
    } finally {
      setIsSendingDirect(false);
      setIsDispatching(false);
      setIsSendingDemoSms(false);
      setConfirmModal(null);
      submissionRef.current = false;
    }
  };

  const handleCancelSend = () => {
    setConfirmModal(null);
    submissionRef.current = false;
  };

  const checkTextBeeDeviceHandler = async () => {
    setDemoSmsError(null);
    try {
      const res = await checkTextBeeDevice();
      setTextbeeDeviceStatus(res);
      setHasTextBeeKey(Boolean(res.success));
      if (res.success) {
        setDispatchSuccess(`TextBee device check successful. Device: ${res.deviceName ?? 'Unknown'} (${res.online ? 'ONLINE' : 'OFFLINE'})`);
      } else {
        setDemoSmsError(res.error || 'TextBee device check failed.');
      }
    } catch (err: any) {
      setDemoSmsError(err.message || 'TextBee device check failed.');
    }
  };

  const handleSendDemoSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoSmsMessage.trim()) {
      setDemoSmsError('Please enter a message.');
      return;
    }

    if (submissionRef.current) return;
    submissionRef.current = true;

    setConfirmModal({
      isOpen: true,
      type: 'demo',
      data: {
        alertTitle: 'Demo / Test SMS Broadcast',
        severity: 'CUSTOM',
        message: demoSmsMessage.trim(),
        targetDistrict: 'Demo Recipients (Test Only)',
        recipientCount: 4,
        recipientPhones: [
          '+91 9550579999',
          '+91 9912542120',
          '+91 6281004378',
          '+91 9959964747',
        ],
        language: 'en',
        provider: 'TEXTBEE (Demo Gateway)',
        isRealSms: true,
      },
    });
  };

  const handleSaveGatewayConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textbeeApiKeyInput.trim()) return;
    try {
      const res = await configureSmsGateway({
        textbeeApiKey: textbeeApiKeyInput.trim(),
        textbeeDeviceId: textbeeDeviceIdInput.trim(),
      });
      setGatewayStatus(res.status);
      setHasTextBeeKey(Boolean(res.status.hasTextBee));
      setGatewayConfigSaved(true);
      setTimeout(() => setGatewayConfigSaved(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update TextBee gateway configuration.');
    }
  };

  const handleScanNow = async () => {
    try {
      setIsDispatching(true);
      const res = await scanSmsWatcherNow();
      setDispatchSuccess(
        `Scanned IMD feed: ${res.result.scannedAlerts} bulletins checked. ${res.result.broadcastsDispatched} broadcasts issued.`
      );
      await loadAllData();
    } catch (err: any) {
      setError(err.message || 'Failed to scan IMD feed.');
    } finally {
      setIsDispatching(false);
    }
  };

  const handleToggleWatcher = async () => {
    if (!stats) return;
    try {
      const res = await toggleSmsWatcher(!stats.watcherActive);
      setStats((prev) => (prev ? { ...prev, watcherActive: res.watcherActive } : null));
    } catch (err: any) {
      setError(err.message || 'Failed to toggle watcher.');
    }
  };

  // Firebase Cloud Messaging handlers
  const handleEnablePushNotifications = async () => {
    setIsEnablingPush(true);
    setError(null);
    try {
      // Check Firebase config availability
      const env = (import.meta as any).env;
      const vapidKey = env.VITE_FCM_VAPID_PUBLIC_KEY;
      if (!vapidKey) {
        setError('Firebase VAPID key not configured. Please add VITE_FCM_VAPID_PUBLIC_KEY to .env');
        setIsEnablingPush(false);
        return;
      }

      const perm = await requestNotificationPermission();
      if (!perm.granted) {
        setError(perm.error || 'Notification permission was not granted.');
        setNotificationPermission('denied');
        setIsEnablingPush(false);
        return;
      }
      setNotificationPermission('granted');

      const token = await getFcmToken();
      if (!token) {
        setError('Failed to generate FCM registration token.');
        setIsEnablingPush(false);
        return;
      }
      setFcmToken(token);

      const reg = await registerDeviceToken(token);
      if (!reg.success) {
        setError(reg.error || 'Failed to register device token with backend.');
        setIsEnablingPush(false);
        return;
      }
      setDeviceRegistered(true);

      const sub = await subscribeToDemoTopic(token);
      if (!sub.success) {
        setError(sub.error || 'Device registered but failed to subscribe to demo alerts.');
        setIsEnablingPush(false);
        return;
      }
      setSubscribedToDemo(Boolean(sub.subscribed));

      await loadDemoDeviceCount();
      setDispatchSuccess('Push notifications enabled. Device registered and subscribed to JATAYU demo alerts.');
    } catch (err: any) {
      setError(err.message || 'Failed to enable push notifications.');
    } finally {
      setIsEnablingPush(false);
    }
  };

  const handleSubscribeDemoTopic = async () => {
    if (!fcmToken) return;
    setIsSubscribing(true);
    setError(null);
    try {
      const sub = await subscribeToDemoTopic(fcmToken);
      if (!sub.success) {
        setError(sub.error || 'Failed to subscribe to demo topic.');
        return;
      }
      setSubscribedToDemo(Boolean(sub.subscribed));
      await loadDemoDeviceCount();
      setDispatchSuccess('Subscribed to JATAYU demo alerts.');
    } catch (err: any) {
      setError(err.message || 'Failed to subscribe to demo topic.');
    } finally {
      setIsSubscribing(false);
    }
  };

  const handleUnsubscribeDemoTopic = async () => {
    if (!fcmToken) return;
    setIsSubscribing(true);
    setError(null);
    try {
      const sub = await unsubscribeFromDemoTopic(fcmToken);
      if (!sub.success) {
        setError(sub.error || 'Failed to unsubscribe from demo topic.');
        return;
      }
      setSubscribedToDemo(false);
      await loadDemoDeviceCount();
      setDispatchSuccess('Unsubscribed from JATAYU demo alerts.');
    } catch (err: any) {
      setError(err.message || 'Failed to unsubscribe from demo topic.');
    } finally {
      setIsSubscribing(false);
    }
  };

  const loadDemoDeviceCount = async () => {
    try {
      const res = await getDemoDeviceCount();
      setDemoDeviceCount(res.count);
    } catch {
      // Silent - count is informational only
    }
  };

  const handleSendPushBroadcast = async () => {
    if (!pushMessage.trim()) {
      setError('Please enter a push notification message.');
      return;
    }
    setIsBroadcastingPush(true);
    setError(null);
    try {
      const res = await sendPushBroadcast(pushMessage.trim());
      if (!res.success) {
        setError(res.error || 'Failed to send push broadcast.');
        return;
      }
      setDispatchSuccess(
        `Push broadcast sent to ${res.sent ?? 0} device(s) on topic ${FCM_DEMO_TOPIC}.`
      );
      setPushMessage('');
      await loadAllData();
    } catch (err: any) {
      setError(err.message || 'Failed to send push broadcast.');
    } finally {
      setIsBroadcastingPush(false);
    }
  };

  const handleAddCitizen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim() || !newDistrict.trim()) return;

    try {
      const res = await addSmsSubscriber({
        name: newName.trim(),
        phone: newPhone.trim(),
        district: newDistrict.trim(),
        language: newLanguage,
      });
      setNewName('');
      setNewPhone('+91 ');
      setDispatchSuccess(`Added ${res.subscriber.name} to emergency SMS broadcast registry.`);
      await loadAllData();
      setSelectedSubId(res.subscriber.id);
    } catch (err: any) {
      setError(err.message || 'Failed to add citizen subscriber.');
    }
  };

  const handleDeleteCitizen = async (id: string, name: string) => {
    if (!confirm(`Remove ${name} from emergency broadcast registry?`)) return;
    try {
      await deleteSmsSubscriber(id);
      await loadAllData();
    } catch (err: any) {
      setError(err.message || 'Failed to delete subscriber.');
    }
  };

  // 1. Authorized Response Access Gate: If not authorized, display Security Protocol Gate
  if (!isAuthorized) {
    return (
      <div className="max-w-4xl mx-auto py-10 px-4 space-y-6">
        <div className="bento-card p-8 border border-amber-500/40 bg-gradient-to-br from-charcoal/95 via-obsidian/90 to-amber-950/25 rounded-3xl shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-white/10">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.25)] shrink-0">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    AUTHORIZED RESPONSE PROTOCOL
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/5 text-slate-400 border border-white/10">
                    RESTRICTED GATE
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white tracking-tight">
                  SMS Cyclone Warning & Real-Phone Gateway
                </h2>
                <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
                  Live cellular emergency alerts, 4-Stage IMD Lead-Time sirens, and real mobile number SMS dispatching are strictly restricted to authorized disaster response commanders, district collectors, and NDRF coordinators to prevent unverified alerts.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-obsidian/60 border border-white/10 rounded-2xl space-y-3">
              <h4 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Key className="w-4 h-4 text-emerald-400" />
                Sign In with Response Credentials
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">
                Enter your verified operator credentials (State Disaster Management Authority / Incident Commander).
              </p>
              <button
                onClick={() => setIsLoginModalOpen(true)}
                className="w-full py-2.5 px-4 bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/50 rounded-xl text-emerald-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_0_15px_rgba(0,217,154,0.15)]"
              >
                <span>Authenticate with Responder Credentials</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-4 bg-obsidian/60 border border-amber-500/30 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-mono font-bold text-amber-300 uppercase tracking-wider flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Instant Evaluator Demo Access
                </h4>
                <span className="text-[10px] font-mono text-amber-400/80">1-CLICK</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">
                Pre-configured evaluation account for testing live SMS broadcasting to real phone numbers and IMD early warnings.
              </p>
              <button
                onClick={handleInstantDemoLogin}
                disabled={isLoggingInDemo}
                className="w-full py-2.5 px-4 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 rounded-xl text-amber-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_0_15px_rgba(245,158,11,0.15)]"
              >
                <span>{isLoggingInDemo ? 'Authorizing...' : '⚡ Unlock as Demo Response Commander'}</span>
              </button>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span>Security Policy: Multi-stage tamper-evident broadcast log</span>
            <span>Current Identity: {auth?.user?.role || 'PUBLIC_CITIZEN'}</span>
          </div>
        </div>

        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
        />
      </div>
    );
  }

  // 2. Authorized Console: Renders Full Early Warning & Real Phone Dispatcher
  return (
    <div className="space-y-6">
      {/* Header */}
      <SectionHeader
        title={pageTitle}
        subtitle="Authorized Disaster Response Interface · IMD 4-Stage Lead-Time Protocol & Real Telecom Carrier Dispatch"
        action={
          <div className="flex items-center gap-2">
            {canConfigureGateway && (
              <button
                onClick={() => setShowGatewayDrawer(!showGatewayDrawer)}
                className="px-3.5 py-1.5 text-xs font-mono bg-obsidian/80 hover:bg-white/5 border border-white/10 rounded-xl text-amber-300 flex items-center gap-1.5 shadow-subtle transition-all cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Gateway Settings</span>
              </button>
            )}
            <button
              onClick={loadAllData}
              disabled={isLoading}
              className="px-3.5 py-1.5 text-xs font-mono bg-obsidian/80 hover:bg-white/5 border border-white/10 rounded-xl text-emerald-300 flex items-center gap-1.5 shadow-subtle disabled:opacity-50 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Logs</span>
            </button>
          </div>
        }
      />

      {/* Metric Cards Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Automated IMD Watcher"
          value={stats?.watcherActive ? 'ACTIVE (60s)' : 'PAUSED'}
          icon={<Radio className="w-5 h-5" />}
          trend={{
            value: stats?.watcherActive ? 'Scanning Live RSS' : 'Manual Trigger Only',
            isPositive: Boolean(stats?.watcherActive),
          }}
        />
        <MetricCard
          label="Registered Contacts"
          value={stats?.totalSubscribers?.toString() || '0'}
          icon={<Users className="w-5 h-5" />}
          trend={{ value: 'Coastal Target Groups', isNeutral: true }}
        />
        <MetricCard
          label="Carrier Gateway"
          value={gatewayStatus?.hasTextBee ? 'TEXTBEE (ANDROID)' : 'TELECOM SIM'}
          icon={<Smartphone className="w-5 h-5" />}
          trend={{
            value: gatewayStatus?.hasTextBee ? 'Live Android Gateway Active' : 'Real Phone Sim Ready',
            isPositive: true,
          }}
        />
        <MetricCard
          label="Total Broadcasts"
          value={stats?.totalBroadcasts?.toString() || '0'}
          icon={<ShieldAlert className="w-5 h-5" />}
          trend={{ value: '4-Stage Lead Time', isNeutral: true }}
        />
      </div>

      {/* Gateway Configuration Drawer */}
      {canConfigureGateway && showGatewayDrawer && (
        <div className="bento-card p-5 border border-amber-500/30 bg-charcoal/90 rounded-2xl animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-amber-400" />
              <h4 className="text-sm font-bold text-white">Carrier SMS Gateway Configuration</h4>
            </div>
            <button
              onClick={() => setShowGatewayDrawer(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-slate-300 mb-2 leading-relaxed font-sans">
                To dispatch physical SMS messages over Indian telecom towers to real phone numbers, you can configure TextBee API credentials (entered via backend/.env).
              </p>
              <form onSubmit={handleSaveGatewayConfig} className="space-y-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">
                    TextBee API Key
                  </label>
                  <input
                    type="password"
                    value={textbeeApiKeyInput}
                    onChange={(e) => setTextbeeApiKeyInput(e.target.value)}
                    placeholder="Paste TextBee API key..."
                    className="w-full bg-obsidian/80 border border-white/15 rounded-lg px-3 py-1.5 text-white font-mono focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-mono">
                    TextBee Device ID
                  </label>
                  <input
                    type="text"
                    value={textbeeDeviceIdInput}
                    onChange={(e) => setTextbeeDeviceIdInput(e.target.value)}
                    placeholder="Paste TextBee device ID (optional)..."
                    className="w-full bg-obsidian/80 border border-white/15 rounded-lg px-3 py-1.5 text-white font-mono focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="py-1.5 px-4 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 rounded-xl text-amber-300 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Gateway Key</span>
                  </button>
                  {gatewayConfigSaved && (
                    <span className="text-emerald-400 font-mono text-[11px]">
                      Saved to memory!
                    </span>
                  )}
                </div>
              </form>
            </div>

            <div className="p-3 bg-obsidian/60 border border-white/5 rounded-xl space-y-2">
              <div className="font-mono text-slate-300 font-bold">Active Gateway Status:</div>
              <div className="text-emerald-400 font-mono text-[11px] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{gatewayStatus?.activeProvider || 'TELECOM_SIMULATOR'}</span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                When an API key is not entered, the gateway operates in zero-cost hackathon mode: it formats real E.164 phone numbers, validates operator templates, records full delivery logs, and powers the interactive handset simulator.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Alerts or notifications */}
      {dispatchSuccess && (
        <div className="p-3 bg-emerald-950/60 border border-emerald-500/50 rounded-xl text-emerald-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{dispatchSuccess}</span>
          </div>
          <button
            onClick={() => setDispatchSuccess(null)}
            className="text-emerald-400 hover:text-white text-xs font-mono"
          >
            Dismiss
          </button>
        </div>
      )}

      {directSmsSuccess && (
        <div className="p-3 bg-cyan-950/60 border border-cyan-500/50 rounded-xl text-cyan-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>{directSmsSuccess}</span>
          </div>
          <button
            onClick={() => setDirectSmsSuccess(null)}
            className="text-cyan-400 hover:text-white text-xs font-mono"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-red-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-red-400 hover:text-white text-xs font-mono"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* NEW: DIRECT SMS DISPATCHER TO REAL PHONE NUMBERS */}
      {canSendDirectSms && (
      <div className="bento-card p-5 border border-cyan-500/30 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Phone className="w-4 h-4 text-cyan-400" />
              <span>Direct SMS Dispatch to Real Phone Numbers</span>
              <span className="px-2 py-0.5 text-[9px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded">
                LIVE DISPATCH
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Enter any real mobile number (e.g. your personal phone) to send an immediate cyclone warning advisory in your preferred language.
            </p>
          </div>
          {!canSendDirectSms && (
            <span className="px-2 py-0.5 text-[9px] font-mono font-bold bg-red-500/20 text-red-300 border border-red-500/30 rounded">
              RESTRICTED
            </span>
          )}
        </div>

        <form onSubmit={handleSendDirectSms} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1 font-mono">
                Real Phone Number <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                placeholder="+91 98765 43210"
                value={directPhone}
                onChange={(e) => setDirectPhone(e.target.value)}
                className="w-full bg-obsidian/80 border border-white/15 rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-mono">
                Recipient Contact Name
              </label>
              <input
                type="text"
                placeholder="e.g. Field Response Lead / Self"
                value={directName}
                onChange={(e) => setDirectName(e.target.value)}
                className="w-full bg-obsidian/80 border border-white/15 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-mono">
                Target District
              </label>
              <select
                value={directDistrict}
                onChange={(e) => setDirectDistrict(e.target.value)}
                aria-label="Select Target District"
                className="w-full bg-obsidian/80 border border-white/15 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
              >
                <option value="Bapatla">Bapatla (Andhra Pradesh)</option>
                <option value="Machilipatnam">Machilipatnam (Andhra Pradesh)</option>
                <option value="Nellore">Nellore (Andhra Pradesh)</option>
                <option value="Chennai">Chennai (Tamil Nadu)</option>
                <option value="Visakhapatnam">Visakhapatnam (Andhra Pradesh)</option>
                <option value="Mumbai">Mumbai (Maharashtra)</option>
                <option value="ALL">ALL (Nationwide Emergency Broadcast)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-mono">
                Language
              </label>
              <select
                value={directLanguage}
                onChange={(e) => setDirectLanguage(e.target.value as any)}
                aria-label="Select Direct SMS Language"
                className="w-full bg-obsidian/80 border border-white/15 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
              >
                <option value="te">తెలుగు (Telugu)</option>
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-slate-400 font-mono">
                Select Warning Stage Template or Type Custom Advisory:
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTemplateKey('PRE_WATCH_72H')}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-all ${
                    selectedTemplateKey === 'PRE_WATCH_72H'
                      ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/50'
                      : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  72H Pre-Watch
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTemplateKey('ALERT_48H')}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-all ${
                    selectedTemplateKey === 'ALERT_48H'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                      : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  48H Alert
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTemplateKey('WARNING_24H')}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-all ${
                    selectedTemplateKey === 'WARNING_24H'
                      ? 'bg-orange-500/20 text-orange-300 border-orange-500/50'
                      : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  24H Warning
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTemplateKey('LANDFALL_12H')}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-all ${
                    selectedTemplateKey === 'LANDFALL_12H'
                      ? 'bg-red-500/20 text-red-300 border-red-500/50'
                      : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  12H Landfall
                </button>
              </div>
            </div>

            <textarea
              rows={3}
              value={directMessageText}
              onChange={(e) => setDirectMessageText(e.target.value)}
              className="w-full bg-obsidian/90 border border-white/15 rounded-xl p-3 text-white text-xs leading-relaxed font-sans focus:outline-none focus:border-cyan-400"
              placeholder="Type your emergency cyclone message here..."
              required
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400 font-mono">
              Message length: {directMessageText.length} characters (1 SMS credit)
            </span>
            <button
              type="submit"
              disabled={isSendingDirect}
              className="py-2.5 px-6 bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/50 rounded-xl text-cyan-200 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_0_20px_rgba(6,182,212,0.2)] disabled:opacity-50"
            >
              <Send className={`w-3.5 h-3.5 ${isSendingDirect ? 'animate-bounce' : ''}`} />
              <span>{isSendingDirect ? 'Sending Message...' : 'Send Message'}</span>
            </button>
          </div>
        </form>
      </div>
      )}

      {/* Demo SMS Broadcast via TextBee */}
      {canSendDemo && (
      <div className="bento-card p-5 border border-cyan-500/30 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-cyan-400" />
              <span>Demo SMS Broadcast (TextBee)</span>
              <span className="px-2 py-0.5 text-[9px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded">
                {userRole === 'RESEARCHER' ? 'QA TEST' : 'LIVE SMS'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Send an alert message to all 5 configured demo recipients via TextBee gateway.{' '}
              {hasTextBeeKey ? 'TextBee API key configured.' : 'TextBee API key not configured.'}
              {userRole === 'RESEARCHER' && <span className="text-amber-400 ml-2">(QA Commander - Test Only)</span>}
            </p>
          </div>
          {hasTextBeeKey && textbeeDeviceStatus && textbeeDeviceStatus.success && (
            <div className="text-xs text-cyan-300 font-mono">
              Device: {textbeeDeviceStatus.deviceName ?? 'Unknown'}
            </div>
          )}
        </div>

        {textbeeDeviceStatus && !textbeeDeviceStatus.success && (
          <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-red-200 text-xs flex items-center gap-2">
            <span>⚠️</span>
            <span>{textbeeDeviceStatus.error || 'TextBee not configured. Add TEXTBEE_API_KEY to backend/.env'}</span>
          </div>
        )}

        {!hasTextBeeKey && !textbeeDeviceStatus && (
          <div className="p-3 bg-obsidian/60 border border-white/10 rounded-xl text-xs text-slate-400">
            <button
              onClick={checkTextBeeDeviceHandler}
              disabled={isSendingDemoSms}
              className="w-full sm:w-auto py-2 px-4 bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/50 rounded-lg text-cyan-200 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
            >
              Check TextBee Connection & Device
            </button>
          </div>
        )}

        <form onSubmit={handleSendDemoSms} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1 font-mono text-xs">
                Alert Message <span className="text-red-400">*</span>
              </label>
              <textarea
                rows={3}
                value={demoSmsMessage}
                onChange={(e) => setDemoSmsMessage(e.target.value)}
                className="w-full bg-obsidian/90 border border-white/15 rounded-xl p-3 text-white text-xs leading-relaxed font-sans focus:outline-none focus:border-cyan-400"
                placeholder="Type your emergency alert message..."
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-mono">
              {demoSmsMessage.length} characters · 4 demo recipients
            </span>
            <button
              type="submit"
              disabled={isSendingDemoSms || !demoSmsMessage.trim() || !hasTextBeeKey}
              className="py-2.5 px-6 bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/50 rounded-xl text-cyan-200 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              <Send className={`w-3.5 h-3.5 ${isSendingDemoSms ? 'animate-bounce' : ''}`} />
              <span>{isSendingDemoSms ? 'Sending Demo SMS...' : 'Send Demo SMS to 4 Numbers'}</span>
            </button>
          </div>
        </form>

        {demoSmsResult && (
          <div className={`p-4 rounded-xl ${demoSmsResult.success ? 'bg-emerald-950/60 border border-emerald-500/50 text-emerald-200' : 'bg-red-950/60 border border-red-500/50 text-red-200'}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold uppercase">
                Demo SMS Results
              </span>
              <span className="text-xs font-mono">
                {demoSmsResult.accepted} accepted · {demoSmsResult.failed} failed of {demoSmsResult.totalRecipients}
              </span>
            </div>
            <div className="max-h-48 overflow-y-auto space-y-2 text-xs">
              {demoSmsResult.results.map((r) => (
                <div key={r.phone} className="flex items-center justify-between p-2 bg-white/5 rounded-lg">
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${r.accepted ? 'bg-emerald-400' : 'bg-red-400'}`} />
                    <span className="font-mono">{r.phone}</span>
                    <span className="text-slate-400">{r.accepted ? 'ACCEPTED' : 'FAILED'}</span>
                    {r.messageId && <span className="text-[9px] text-slate-500">ID: {r.messageId}</span>}
                    {!r.accepted && r.error && <span className="text-[9px] text-red-400">{r.error}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {demoSmsError && (
          <div className="p-3 bg-red-950/60 border border-red-500/50 rounded-xl text-red-200 text-xs">
            {demoSmsError}
          </div>
        )}
      </div>
      )}

      {/* NEW: FIREBASE PUSH NOTIFICATIONS SECTION */}
      <div className="bento-card p-5 border border-emerald-500/30 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-400" />
              <span>Firebase Push Notifications</span>
              <span className="px-2 py-0.5 text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded">
                BROWSER PUSH
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Browser push notifications via Firebase Cloud Messaging. Subscribed devices receive alerts on topic{' '}
              <span className="font-mono text-emerald-300">{FCM_DEMO_TOPIC}</span>.
            </p>
          </div>
        </div>

        {/* Push Notification Status */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-obsidian/60 border border-white/10 rounded-xl">
            <div className="text-slate-400 font-mono text-[10px] uppercase mb-1">Browser Support</div>
            <div className={`flex items-center gap-2 ${fcmSupported ? 'text-emerald-400' : 'text-red-400'}`}>
              <span className={`w-2 h-2 rounded-full ${fcmSupported ? 'bg-emerald-400' : 'bg-red-400'}`} />
              <span>{fcmSupported ? 'Supported' : 'Not Supported'}</span>
            </div>
          </div>
          <div className="p-3 bg-obsidian/60 border border-white/10 rounded-xl">
            <div className="text-slate-400 font-mono text-[10px] uppercase mb-1">Notification Permission</div>
            <div className={`flex items-center gap-2 ${
              notificationPermission === 'granted' ? 'text-emerald-400' : notificationPermission === 'denied' ? 'text-red-400' : 'text-slate-400'
            }`}>
              <span className={`w-2 h-2 rounded-full ${notificationPermission === 'granted' ? 'bg-emerald-400' : notificationPermission === 'denied' ? 'bg-red-400' : 'bg-slate-500'}`} />
              <span>{notificationPermission || 'Not requested'}</span>
            </div>
          </div>
          <div className="p-3 bg-obsidian/60 border border-white/10 rounded-xl">
            <div className="text-slate-400 font-mono text-[10px] uppercase mb-1">Subscribed Demo Devices</div>
            <div className="text-emerald-400 font-mono font-bold text-lg">{demoDeviceCount}</div>
          </div>
        </div>

        {/* Enable Push Notifications */}
        {!deviceRegistered && fcmSupported && notificationPermission !== 'granted' && (
          <div className="p-4 bg-obsidian/60 border border-emerald-500/30 rounded-xl space-y-3">
            <div>
              <div className="text-sm font-bold text-white mb-2">Enable Push Notifications</div>
              <p className="text-xs text-slate-400 mb-3">
                Click below to allow browser notifications, register your device, and subscribe to JATAYU demo alerts.
              </p>
              <button
                onClick={handleEnablePushNotifications}
                disabled={isEnablingPush}
                className="w-full sm:w-auto py-3 px-4 bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/50 rounded-xl text-emerald-200 text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Bell className={`w-4 h-4 ${isEnablingPush ? 'animate-spin' : ''}`} />
                <span>{isEnablingPush ? 'Enabling...' : 'Enable Notifications'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Subscribe / Unsubscribe Demo Topic */}
        {deviceRegistered && fcmSupported && (
          <div className="p-4 bg-obsidian/60 border border-emerald-500/30 rounded-xl space-y-3">
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-2 mb-2">
                <span>Demo Topic Subscription</span>
                <span className={`px-2 py-0.5 text-[9px] font-mono font-bold rounded ${
                  subscribedToDemo ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50' : 'bg-white/5 text-slate-400 border-white/10'
                }`}>
                  {subscribedToDemo ? 'SUBSCRIBED' : 'NOT SUBSCRIBED'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mb-3">
                Devices subscribed to <span className="font-mono text-emerald-300">{FCM_DEMO_TOPIC}</span> receive push broadcasts from the dashboard.
              </p>
              <button
                onClick={subscribedToDemo ? handleUnsubscribeDemoTopic : handleSubscribeDemoTopic}
                disabled={isSubscribing}
                className="w-full sm:w-auto py-3 px-4 bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/50 rounded-xl text-emerald-200 text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {subscribedToDemo ? (
                  <>
                    <Bell className="w-4 h-4" />
                    <span>Unsubscribe from Demo Alerts</span>
                  </>
                ) : (
                  <>
                    <Bell className={`w-4 h-4 ${isSubscribing ? 'animate-spin' : ''}`} />
                    <span>{isSubscribing ? 'Subscribing...' : 'Subscribe to Demo Alerts'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Push Notification Broadcast (Admin) */}
        {isAuthorized && deviceRegistered && (
          <div className="p-4 bg-obsidian/60 border border-cyan-500/30 rounded-xl space-y-3">
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-2 mb-1">
                <Send className="w-4 h-4 text-cyan-400" />
                <span>Push Notification Broadcast</span>
              </div>
              <p className="text-xs text-slate-400 mb-3">
                Send a Firebase push notification to all devices subscribed to{' '}
                <span className="font-mono text-cyan-300">{FCM_DEMO_TOPIC}</span>. Existing SMS and Telegram functionality is unchanged.
              </p>
              <textarea
                rows={2}
                value={pushMessage}
                onChange={(e) => setPushMessage(e.target.value)}
                className="w-full bg-obsidian/90 border border-white/15 rounded-xl p-3 text-white text-xs leading-relaxed font-sans focus:outline-none focus:border-cyan-400 mb-3"
                placeholder="Type your push notification message..."
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400 font-mono whitespace-nowrap">
                  Message length: {pushMessage.length} characters
                </span>
                <button
                  onClick={handleSendPushBroadcast}
                  disabled={isBroadcastingPush || !pushMessage.trim()}
                  className="w-full sm:w-auto py-2.5 px-4 bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/50 rounded-xl text-cyan-200 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Send className={`w-3.5 h-3.5 ${isBroadcastingPush ? 'animate-bounce' : ''}`} />
                  <span>{isBroadcastingPush ? 'Broadcasting...' : 'Send Push Broadcast'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {!isAuthorized && deviceRegistered && (
          <div className="p-3 bg-white/5 border border-white/10 rounded-xl text-xs text-slate-400">
            Sign in as an authorized responder to send push notification broadcasts.
          </div>
        )}
      </div>

      {/* 4-Stage Cyclone Early Warning Dispatch Center */}
      {canSendBroadcast && (
      <div className="bento-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Cyclone Early Warning Lead-Time Triggers (Official IMD Protocol)</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Broadcast urgent localized warnings way before landfall to mobilize coastal communities, fishermen, and relief camps.
            </p>
          </div>
          <span className={`px-2 py-0.5 text-[9px] font-mono font-bold rounded bg-amber-500/20 text-amber-300 border-amber-500/50`}>
            AUTHORIZED BROADCAST
          </span>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-mono">Storm Name:</span>
            <input
              type="text"
              value={stormName}
              onChange={(e) => setStormName(e.target.value)}
              className="bg-obsidian/80 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white font-mono w-48 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {/* 1-Click Action Buttons for 4 Stages */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Stage 1: 72 Hours */}
          <div className="p-3.5 bg-yellow-950/20 border border-yellow-500/30 rounded-2xl flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between text-yellow-400 text-xs font-bold font-mono">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>72H LEAD TIME</span>
                </span>
                <span className="px-1.5 py-0.5 bg-yellow-500/20 text-[10px] rounded">STAGE 1</span>
              </div>
              <h4 className="text-sm font-bold text-white mt-1">Pre-Cyclone Watch</h4>
              <p className="text-[11px] text-slate-300 mt-1">
                Early advisory on Bay of Bengal depression formation. Alerts coastal districts to verify stock & shelters.
              </p>
            </div>
            <button
              onClick={() => handleTriggerStage('PRE_WATCH_72H')}
              disabled={isDispatching}
              className="w-full py-2 bg-yellow-500/20 hover:bg-yellow-500/30 border border-yellow-500/40 rounded-xl text-yellow-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3 h-3" />
              <span>Send 72h Early Watch</span>
            </button>
          </div>

          {/* Stage 2: 48 Hours */}
          <div className="p-3.5 bg-amber-950/20 border border-amber-500/30 rounded-2xl flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between text-amber-400 text-xs font-bold font-mono">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>48H LEAD TIME</span>
                </span>
                <span className="px-1.5 py-0.5 bg-amber-500/20 text-[10px] rounded">STAGE 2</span>
              </div>
              <h4 className="text-sm font-bold text-white mt-1">Cyclone Alert</h4>
              <p className="text-[11px] text-slate-300 mt-1">
                Storm intensification. Total ban on sea venturing. Instructs citizens to prepare emergency Go-Bags.
              </p>
            </div>
            <button
              onClick={() => handleTriggerStage('ALERT_48H')}
              disabled={isDispatching}
              className="w-full py-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 rounded-xl text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3 h-3" />
              <span>Send 48h Alert</span>
            </button>
          </div>

          {/* Stage 3: 24 Hours */}
          <div className="p-3.5 bg-orange-950/25 border border-orange-500/40 rounded-2xl flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between text-orange-400 text-xs font-bold font-mono">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>24H LEAD TIME</span>
                </span>
                <span className="px-1.5 py-0.5 bg-orange-500/20 text-[10px] rounded">STAGE 3</span>
              </div>
              <h4 className="text-sm font-bold text-white mt-1">Cyclone Warning</h4>
              <p className="text-[11px] text-slate-300 mt-1">
                Severe cyclonic winds 100-120 kmph expected. Mandatory evacuation notice for vulnerable low-lying zones.
              </p>
            </div>
            <button
              onClick={() => handleTriggerStage('WARNING_24H')}
              disabled={isDispatching}
              className="w-full py-2 bg-orange-500/25 hover:bg-orange-500/35 border border-orange-500/50 rounded-xl text-orange-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3 h-3" />
              <span>Send 24h Evacuation</span>
            </button>
          </div>

          {/* Stage 4: 12 Hours / Landfall */}
          <div className="p-3.5 bg-red-950/30 border border-red-500/50 rounded-2xl flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between text-red-400 text-xs font-bold font-mono">
                <span className="flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>12H / LIVE</span>
                </span>
                <span className="px-1.5 py-0.5 bg-red-500/30 text-[10px] rounded font-bold">STAGE 4</span>
              </div>
              <h4 className="text-sm font-bold text-white mt-1">Landfall Emergency</h4>
              <p className="text-[11px] text-slate-300 mt-1">
                Life-safety critical orders: Remain strictly indoors, avoid windows, emergency helplines 112 / 1070 active.
              </p>
            </div>
            <button
              onClick={() => handleTriggerStage('LANDFALL_12H')}
              disabled={isDispatching}
              className="w-full py-2 bg-red-600/30 hover:bg-red-600/50 border border-red-500/60 rounded-xl text-red-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 shadow-[0_0_15px_rgba(239,68,68,0.2)]"
            >
              <Send className="w-3 h-3" />
              <span>Send Landfall Red Alert</span>
            </button>
          </div>
        </div>

        {/* Real-time automated IMD scan bar */}
        <div className="p-3 bg-white/5 border border-white/10 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-slate-300 font-medium">Real-Time IMD Bulletin Watcher:</span>
            <span className="text-emerald-300 font-mono">
              {stats?.watcherActive ? 'Listening to https://mausam.imd.gov.in (Every 60s)' : 'Watcher Paused'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleWatcher}
              className="px-3 py-1 bg-obsidian border border-white/15 hover:bg-white/5 rounded-lg text-slate-300 text-[11px] font-mono transition-all cursor-pointer"
            >
              {stats?.watcherActive ? 'Pause Watcher' : 'Resume Watcher'}
            </button>
            <button
              onClick={handleScanNow}
              disabled={isDispatching}
              className="px-3 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 rounded-lg text-emerald-300 text-[11px] font-mono font-semibold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isDispatching ? 'animate-spin' : ''}`} />
              <span>Scan IMD RSS Now</span>
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Main Section: Phone Simulator & Live Delivery Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Col: Smartphone Mockup (5 cols) */}
        <div className="lg:col-span-5 bento-card p-5 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-4 pb-2 border-b border-white/10">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-400" />
              <span>Live Citizen Device Simulation</span>
            </div>
            <span className="px-2 py-0.5 text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded font-mono">
              0-COST AUDIT
            </span>
          </div>

          <CitizenPhoneSimulator
            subscribers={subscribers}
            deliveries={deliveries}
            selectedSubscriberId={selectedSubId}
            onSelectSubscriber={(id) => setSelectedSubId(id)}
          />
        </div>

        {/* Right Col: Live Delivery Stream & Citizen Management (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Quick Register Citizen Box */}
          {canViewAll && (
          <div className="bento-card p-5">
            <div className="text-sm font-bold text-white flex items-center gap-2 mb-1">
              <PlusCircle className="w-4 h-4 text-emerald-400" />
              <span>Register Citizen Phone Number for Live Broadcast</span>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Add your mobile number or team member's phone to simulate receiving cyclone warnings in your language during the demo.
            </p>

            <form onSubmit={handleAddCitizen} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1 font-mono">Citizen / Contact Name</label>
                <input
                  type="text"
                  placeholder="e.g. Anirudh / District Rescue Lead"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-obsidian/80 border border-white/15 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-mono">Phone Number</label>
                <input
                  type="text"
                  placeholder="+91 98765 43210"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full bg-obsidian/80 border border-white/15 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-mono">District / Region</label>
                <select
                  value={newDistrict}
                  onChange={(e) => setNewDistrict(e.target.value)}
                  aria-label="Select District / Region"
                  className="w-full bg-obsidian/80 border border-white/15 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-emerald-400"
                >
                  <option value="Bapatla">Bapatla (Andhra Pradesh)</option>
                  <option value="Machilipatnam">Machilipatnam (Andhra Pradesh)</option>
                  <option value="Nellore">Nellore (Andhra Pradesh)</option>
                  <option value="Chennai">Chennai (Tamil Nadu)</option>
                  <option value="Visakhapatnam">Visakhapatnam (Andhra Pradesh)</option>
                  <option value="Mumbai">Mumbai (Maharashtra)</option>
                  <option value="ALL">ALL (Nationwide Emergency Broadcast)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-mono">Preferred SMS Language</label>
                <select
                  value={newLanguage}
                  onChange={(e) => setNewLanguage(e.target.value as any)}
                  aria-label="Select Preferred SMS Language"
                  className="w-full bg-obsidian/80 border border-white/15 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-emerald-400"
                >
                  <option value="te">తెలుగు (Telugu)</option>
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="ta">தமிழ் (Tamil)</option>
                </select>
              </div>

              <div className="sm:col-span-2 mt-1">
                <button
                  type="submit"
                  className="w-full py-2 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 rounded-xl text-emerald-300 font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Register Contact in JATAYU Emergency Registry</span>
                </button>
              </div>
            </form>
          </div>
          )}

          {/* Real-time SMS Dispatch Audit Log */}
          <div className="bento-card p-5">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-cyan-400" />
                <span>Live SMS Dispatch & Delivery Log</span>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                {deliveries.length} Records Logged
              </span>
            </div>

            {broadcasts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="text-[10px] font-mono text-slate-400 uppercase">Recent Broadcasts:</span>
                {broadcasts.slice(0, 3).map((b) => (
                  <span
                    key={b.id}
                    className="px-2 py-0.5 bg-white/5 border border-white/10 rounded-lg text-[10px] text-slate-300 font-mono"
                  >
                    {b.stage} · {b.cycloneName} ({b.deliveredCount} delivered)
                  </span>
                ))}
              </div>
            )}

            <div className="max-h-80 overflow-y-auto space-y-2.5">
              {deliveries.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">
                  No SMS broadcasts sent yet. Use the Direct SMS form or 4-Stage Lead-Time buttons above to test.
                </div>
              ) : (
                deliveries.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-obsidian/60 hover:bg-white/5 border border-white/5 rounded-xl text-xs space-y-1 transition-all"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{item.recipientName}</span>
                        <span className="text-slate-400 font-mono text-[10px]">{item.phone}</span>
                        <span className="px-1.5 py-0.2 bg-white/10 text-slate-300 rounded text-[9px] font-mono">
                          {item.district}
                        </span>
                        <span className="px-1.5 py-0.2 bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded text-[9px] font-mono uppercase">
                          {item.language}
                        </span>
                      </div>
                      <span className="text-slate-400 font-mono text-[10px]">
                        {new Date(item.sentAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>

                    <p className="text-slate-300 text-[11px] font-sans leading-relaxed">
                      {item.message}
                    </p>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono pt-1">
                      <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        <span>STATUS: {item.status}</span>
                      </span>
                      <span>Gateway: {item.provider}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Registered Citizens Table */}
      {canViewAll && (
      <div className="bento-card p-5">
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-white/10">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              <span>Registered Coastal Community Subscribers ({subscribers.length})</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Verified local contacts and emergency desks mapped to specific coastal cyclone vulnerability sectors.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 font-mono text-[11px]">
                <th className="pb-2">Name</th>
                <th className="pb-2">Phone</th>
                <th className="pb-2">District / State</th>
                <th className="pb-2">Language</th>
                <th className="pb-2">Status</th>
                <th className="pb-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono">
              {subscribers.map((s) => (
                <tr key={s.id} className="hover:bg-white/5">
                  <td className="py-2.5 font-sans font-medium text-white">{s.name}</td>
                  <td className="py-2.5 text-slate-300">{s.phone}</td>
                  <td className="py-2.5 text-slate-300 font-sans">
                    {s.district}, {s.state}
                  </td>
                  <td className="py-2.5">
                    <span className="px-2 py-0.5 bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded text-[10px] uppercase font-bold">
                      {s.language}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded text-[10px]">
                      ACTIVE
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={() => handleDeleteCitizen(s.id, s.name)}
                      className="p-1 hover:bg-red-500/20 text-red-400 hover:text-red-300 rounded transition-all cursor-pointer"
                      title="Remove subscriber"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* SMS Confirmation Modal */}
      {confirmModal && (
        <SmsConfirmModal
          isOpen={confirmModal.isOpen}
          onClose={handleCancelSend}
          onConfirm={handleConfirmSend}
          isConfirming={isSendingDirect || isDispatching || isSendingDemoSms}
          alertTitle={confirmModal.data.alertTitle}
          severity={confirmModal.data.severity}
          message={confirmModal.data.message}
          targetDistrict={confirmModal.data.targetDistrict}
          recipientCount={confirmModal.data.recipientCount}
          recipientPhones={confirmModal.data.recipientPhones}
          language={confirmModal.data.language}
          provider={confirmModal.data.provider}
          isRealSms={confirmModal.data.isRealSms}
        />
      )}
    </div>
  );
};
