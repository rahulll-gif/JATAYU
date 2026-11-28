import React, { useState, useEffect, useCallback, useMemo, Suspense, lazy } from 'react';
import { AppShell } from './components/layout/AppShell';
import { HomePage } from './pages/HomePage';
import { OverviewPage } from './pages/OverviewPage';
import { ForecastPage } from './pages/ForecastPage';
import { LiveMapPage } from './pages/LiveMapPage';
import { RiskAssessmentPage } from './pages/RiskAssessmentPage';
import { AlertsPage } from './pages/AlertsPage';
import { SmsAlertsPage } from './pages/SmsAlertsPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { PreparednessPage } from './pages/PreparednessPage';
import { SafeRoutePage } from './pages/SafeRoutePage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { ClimateResearchPage } from './pages/ClimateResearchPage';
import { AdminPage } from './pages/AdminPage';
import { DisasterActionPlanPanel } from './components/actionplan/DisasterActionPlanPanel';
import { MultiHazardDashboard } from './components/hazard/MultiHazardDashboard';
import { HazardType } from './types/multi-hazard.types';
import { LoginModal } from './components/auth/LoginModal';
import { Command3DLoading } from './components/command3d/Command3DLoading';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { generateTacticalSitrep } from './utils/sitrepGenerator';
import { SitrepExportModal } from './components/sitrep/SitrepExportModal';
import { DemoReplayBanner } from './components/layout/DemoReplayBanner';
import { FloatingAssistantWidget } from './components/chat/FloatingAssistantWidget';
import {
  EmergencyFacility,
  NavigationTab,
  CurrentWeatherObservation,
  WeatherForecastResponse,
  IndicativeFloodRiskAssessment,
  AIStatusResponse,
  AlertFeedResponse,
} from './types';
import { getCurrentWeather, getWeatherForecast } from './services/weather';
import { getFloodRiskAssessment } from './services/risk';
import { getAIStatus } from './services/ai';
import { getDisasterAlerts } from './services/alerts';
import { reverseGeocodeLocation } from './services/route';

// Lazy-load Cesium 3D Command Container on-demand so it is completely excluded from the citizen entry bundle
const LazyCommand3DContainer = lazy(() => import('./components/command3d/Command3DContainer'));

export const AppContent: React.FC<{ initialTab?: NavigationTab }> = ({ initialTab = 'home' }) => {
  const { user } = useAuth();
  const { language } = useLanguage();
  const [routeFacility, setRouteFacility] = useState<EmergencyFacility | null>(null);
  const [actionPlanHazard, setActionPlanHazard] = useState<HazardType | 'ALL'>('ALL');
  const [activeTab, setActiveTab] = useState<NavigationTab>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (hash.includes('admin') || path === '/admin') return 'admin';
      if (hash.includes('actionplan') || path === '/actionplan') return 'actionplan';
      if (hash.includes('multihazard') || path === '/multihazard') return 'multihazard';
    }
    return initialTab;
  });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isSitrepModalOpen, setIsSitrepModalOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const targetHash = `#${activeTab}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
    }
  }, [activeTab]);

  useEffect(() => {
    const handleLocationChange = () => {
      const hash = window.location.hash.toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (hash.includes('admin') || path === '/admin') {
        setActiveTab('admin');
      } else if (hash.includes('actionplan') || path === '/actionplan') {
        setActiveTab('actionplan');
      } else if (hash.includes('multihazard') || path === '/multihazard') {
        setActiveTab('multihazard');
      }
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  const [isReplayMode, setIsReplayMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const urlParams = new URLSearchParams(window.location.search);
    return (
      urlParams.get('demo') === 'replay' ||
      urlParams.get('replay') === 'true' ||
      sessionStorage.getItem('jatayu_replay_mode') === 'true'
    );
  });

  const [replayScenario, setReplayScenario] = useState<string>(() => {
    if (typeof window === 'undefined') return 'chennai_deluge_2023';
    return sessionStorage.getItem('jatayu_replay_scenario') || 'chennai_deluge_2023';
  });

  const SCENARIO_LOCATIONS: Record<string, { name: string; lat: number; lon: number }> = useMemo(
    () => ({
      'montha-2026': { name: 'Bapatla / Machilipatnam Coastal Sector', lat: 15.9042, lon: 80.4674 },
      'shakhti-2026': { name: 'Visakhapatnam Coastal Sector', lat: 17.6868, lon: 83.2185 },
      'michaung-2023': { name: 'Bapatla Coastal Landfall Sector', lat: 15.9042, lon: 80.4674 },
      'remal-2024': { name: 'Bay of Bengal Coastal Zone', lat: 21.80, lon: 89.20 },
      'asani-2022': { name: 'Machilipatnam Coastal Sector', lat: 16.1875, lon: 81.1389 },
      'gulab-2021': { name: 'Kalingapatnam Coastal Sector', lat: 18.3344, lon: 84.1311 },
      'titli-2018': { name: 'Palasa / Srikakulam Coastal Sector', lat: 18.7712, lon: 84.4128 },
      'hudhud-2014': { name: 'Visakhapatnam Landfall Sector', lat: 17.6868, lon: 83.2185 },
      chennai_deluge_2023: { name: 'Chennai Central', lat: 13.0827, lon: 80.2707 },
      hyderabad_musi_2020: { name: 'Hyderabad Old City', lat: 17.385, lon: 78.4867 },
      mumbai_monsoon_2023: { name: 'Mumbai Bandra-Kurla Complex', lat: 19.06, lon: 72.8656 },
    }),
    []
  );

  const [selectedLocation, setSelectedLocation] = useState(() => {
    if (typeof window !== 'undefined') {
      const isReplay =
        new URLSearchParams(window.location.search).get('demo') === 'replay' ||
        sessionStorage.getItem('jatayu_replay_mode') === 'true';
      if (isReplay) {
        const scen = sessionStorage.getItem('jatayu_replay_scenario') || 'montha-2026';
        return (
          {
            'montha-2026': { name: 'Bapatla / Machilipatnam Coastal Sector', lat: 15.9042, lon: 80.4674 },
            'shakhti-2026': { name: 'Visakhapatnam Coastal Sector', lat: 17.6868, lon: 83.2185 },
            'michaung-2023': { name: 'Bapatla Coastal Landfall Sector', lat: 15.9042, lon: 80.4674 },
            'remal-2024': { name: 'Bay of Bengal Coastal Zone', lat: 21.80, lon: 89.20 },
            'asani-2022': { name: 'Machilipatnam Coastal Sector', lat: 16.1875, lon: 81.1389 },
            'gulab-2021': { name: 'Kalingapatnam Coastal Sector', lat: 18.3344, lon: 84.1311 },
            'titli-2018': { name: 'Palasa / Srikakulam Coastal Sector', lat: 18.7712, lon: 84.4128 },
            'hudhud-2014': { name: 'Visakhapatnam Landfall Sector', lat: 17.6868, lon: 83.2185 },
            chennai_deluge_2023: { name: 'Chennai Central', lat: 13.0827, lon: 80.2707 },
            hyderabad_musi_2020: { name: 'Hyderabad Old City', lat: 17.385, lon: 78.4867 },
            mumbai_monsoon_2023: { name: 'Mumbai Bandra-Kurla Complex', lat: 19.06, lon: 72.8656 },
          }[scen] || { name: 'Bapatla / Machilipatnam Coastal Sector', lat: 15.9042, lon: 80.4674 }
        );
      }
    }
    return {
      name: 'Hyderabad Metropolitan Region',
      lat: 17.385,
      lon: 78.4867,
    };
  });

  const handleToggleReplay = useCallback(
    (enabled: boolean) => {
      setIsReplayMode(enabled);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('jatayu_replay_mode', String(enabled));
        if (enabled) {
          sessionStorage.setItem('jatayu_replay_scenario', replayScenario);
          const loc = SCENARIO_LOCATIONS[replayScenario] || SCENARIO_LOCATIONS['montha-2026'] || SCENARIO_LOCATIONS.chennai_deluge_2023;
          setSelectedLocation(loc);
        } else {
          sessionStorage.removeItem('jatayu_replay_mode');
          setSelectedLocation({
            name: 'Hyderabad Metropolitan Region',
            lat: 17.385,
            lon: 78.4867,
          });
        }
      }
    },
    [replayScenario, SCENARIO_LOCATIONS]
  );

  const handleScenarioChange = useCallback(
    (newScenario: string) => {
      setReplayScenario(newScenario);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('jatayu_replay_scenario', newScenario);
        const loc = SCENARIO_LOCATIONS[newScenario] || SCENARIO_LOCATIONS['montha-2026'] || SCENARIO_LOCATIONS.chennai_deluge_2023;
        setSelectedLocation(loc);
      }
    },
    [SCENARIO_LOCATIONS]
  );

  const [weather, setWeather] = useState<CurrentWeatherObservation | null>(null);
  const [forecast, setForecast] = useState<WeatherForecastResponse | null>(null);
  const [riskAssessment, setRiskAssessment] = useState<IndicativeFloodRiskAssessment | null>(null);
  const [alertFeed, setAlertFeed] = useState<AlertFeedResponse | null>(null);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [alertsError, setAlertsError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AIStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const requestSeqRef = React.useRef(0);

  const loadData = useCallback(async () => {
    // Validate coordinates
    const { lat, lon, name } = selectedLocation;
    if (
      typeof lat !== 'number' ||
      typeof lon !== 'number' ||
      isNaN(lat) ||
      isNaN(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      setWeatherError(`Invalid coordinates: lat=${lat}, lon=${lon}`);
      return;
    }

    const currentSeq = ++requestSeqRef.current;
    setIsLoading(true);
    setAlertsLoading(true);
    setWeatherError(null);
    setAlertsError(null);

    try {
      const [currentRes, forecastRes, riskRes, aiRes, alertsRes] = await Promise.allSettled([
        getCurrentWeather(lat, lon, name),
        getWeatherForecast(lat, lon, name),
        getFloodRiskAssessment(lat, lon, name),
        getAIStatus(),
        getDisasterAlerts(lat, lon, name),
      ]);

      // Guard against stale async responses if user changed location while request was in-flight
      if (currentSeq !== requestSeqRef.current) {
        return;
      }

      if (currentRes.status === 'fulfilled') {
        setWeather(currentRes.value);
      } else {
        setWeather(null);
        setWeatherError(`Failed to fetch live weather: ${currentRes.reason?.message || 'Upstream error'}`);
      }

      if (forecastRes.status === 'fulfilled') {
        setForecast(forecastRes.value);
      } else {
        setForecast(null);
        setWeatherError((prev) =>
          prev
            ? `${prev} | Forecast: ${forecastRes.reason?.message || 'Upstream forecast error'}`
            : `Failed to fetch forecast: ${forecastRes.reason?.message || 'Upstream forecast error'}`
        );
      }

      if (riskRes.status === 'fulfilled') {
        setRiskAssessment(riskRes.value);
      } else {
        setRiskAssessment(null);
      }

      if (alertsRes.status === 'fulfilled') {
        setAlertFeed(alertsRes.value);
      } else {
        setAlertFeed(null);
        setAlertsError(`Failed to fetch alerts: ${alertsRes.reason?.message || 'Upstream alert service error'}`);
      }

      if (aiRes.status === 'fulfilled') {
        setAiStatus(aiRes.value);
      }
    } catch (err: any) {
      if (currentSeq === requestSeqRef.current) {
        console.error('Failed to load operational data:', err);
        setWeatherError(err.message || 'Operational communication error');
      }
    } finally {
      if (currentSeq === requestSeqRef.current) {
        setIsLoading(false);
        setAlertsLoading(false);
      }
    }
  }, [selectedLocation]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRequestLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const name = await reverseGeocodeLocation(pos.coords.latitude, pos.coords.longitude);
            setSelectedLocation({ name, lat: pos.coords.latitude, lon: pos.coords.longitude });
          } catch {
            setSelectedLocation({
              name: `My Location (${pos.coords.latitude.toFixed(4)}°N, ${pos.coords.longitude.toFixed(4)}°E)`,
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
            });
          }
        },
        (err) => console.warn('Geolocation denied or unavailable:', err),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  };

  const sitrepMarkdown = useMemo(() => {
    return generateTacticalSitrep({
      location: selectedLocation,
      weather,
      forecast,
      riskAssessment,
      alertFeed,
      alertsError,
      weatherError,
      language,
      user,
    });
  }, [
    selectedLocation,
    weather,
    forecast,
    riskAssessment,
    alertFeed,
    alertsError,
    weatherError,
    language,
    user,
  ]);

  return (
    <div className="app-root">
      <DemoReplayBanner
        isReplayMode={isReplayMode}
        scenarioId={replayScenario}
        onScenarioChange={handleScenarioChange}
        onToggleReplay={handleToggleReplay}
      />

      <AppShell
        weather={weather}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        selectedLocation={selectedLocation}
        onSelectLocation={setSelectedLocation}
        onRefresh={loadData}
        isRefreshing={isLoading}
        openRouterConfigured={aiStatus?.configured}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        onExportSitrep={() => setIsSitrepModalOpen(true)}
      >
        {activeTab === 'home' && (
          <HomePage
            riskAssessment={riskAssessment}
            isLoading={isLoading}
            error={weatherError}
            onRetry={loadData}
            location={selectedLocation}
            onSelectLocation={setSelectedLocation}
            weather={weather}
            forecast={forecast}
            alertFeed={alertFeed}
            alertsLoading={alertsLoading}
            alertsError={alertsError}
            onSelectTab={setActiveTab}
            onRequestLocation={handleRequestLocation}
          />
        )}

        {activeTab === 'multihazard' && (
          <MultiHazardDashboard
            initialLocation={selectedLocation}
            onSelectTab={setActiveTab}
            onSelectHazardForActionPlan={(hz) => {
              setActionPlanHazard(hz);
              setActiveTab('actionplan');
            }}
          />
        )}

        {activeTab === 'actionplan' && (
          <DisasterActionPlanPanel
            initialLat={selectedLocation.lat}
            initialLon={selectedLocation.lon}
            initialLocationName={selectedLocation.name}
            initialHazardType={actionPlanHazard}
            onNavigateToSafeRoute={(dest) => {
              if (dest) {
                setRouteFacility({
                  id: 'dest_evac',
                  name: dest.name,
                  category: 'SHELTER',
                  location: { latitude: dest.lat, longitude: dest.lon },
                  address: dest.name,
                } as any);
              }
              setActiveTab('saferoute');
            }}
          />
        )}

        {activeTab === 'overview' && (
          <OverviewPage
            onSelectTab={setActiveTab}
            onSelectLocation={setSelectedLocation}
            alertsLoading={alertsLoading}
            location={selectedLocation}
            weather={weather}
            forecast={forecast}
            riskAssessment={riskAssessment}
            alertFeed={alertFeed}
            alertsError={alertsError}
            isLoading={isLoading}
            error={weatherError}
            onRetry={loadData}
          />
        )}

        {activeTab === 'weather' && (
          <ForecastPage
            location={selectedLocation}
            onSelectLocation={setSelectedLocation}
            weather={weather}
            forecast={forecast}
            alertFeed={alertFeed}
            isLoading={isLoading}
            error={weatherError}
            onSelectTab={setActiveTab}
            onRetry={loadData}
          />
        )}

        {activeTab === 'map' && (
          <LiveMapPage
            location={selectedLocation}
            onSelectLocation={setSelectedLocation}
            weather={weather}
            forecast={forecast}
            riskAssessment={riskAssessment}
            alertFeed={alertFeed}
            isLoading={isLoading}
            onSelectTab={setActiveTab}
          />
        )}

        {activeTab === 'saferoute' && (
          <SafeRoutePage currentSector={selectedLocation} initialFacility={routeFacility} onFacilityConsumed={() => setRouteFacility(null)} />
        )}

        {activeTab === 'facilities' && (
          <FacilitiesPage
            location={selectedLocation}
            onPlanRouteToFacility={(facility) => { setRouteFacility(facility); setActiveTab('saferoute'); }}
          />
        )}

        {activeTab === 'research' && (
          <ClimateResearchPage
            location={selectedLocation}
            onLaunch3DGlobe={() => setActiveTab('command3d')}
            onOpenLogin={() => setIsLoginModalOpen(true)}
          />
        )}

        {activeTab === 'risk' && (
          <RiskAssessmentPage location={selectedLocation} assessment={riskAssessment} />
        )}

        {activeTab === 'alerts' && (
          <AlertsPage
            location={selectedLocation}
            alertFeed={alertFeed}
            isLoading={alertsLoading}
            error={alertsError}
            onRetry={loadData}
            onNavigateToSms={() => setActiveTab('sms')}
          />
        )}

        {activeTab === 'sms' && (
          <SmsAlertsPage />
        )}

        {activeTab === 'ai' && (
          <AIAssistantPage
            location={selectedLocation}
            weather={weather}
            forecast={forecast}
            riskAssessment={riskAssessment}
            alertFeed={alertFeed}
          />
        )}

        {activeTab === 'preparedness' && (
          <PreparednessPage
            location={selectedLocation}
            weather={weather}
            riskAssessment={riskAssessment}
            alertFeed={alertFeed}
          />
        )}

        {activeTab === 'admin' && (
          <AdminPage onOpenLogin={() => setIsLoginModalOpen(true)} />
        )}

        {activeTab === 'command3d' && (
          <Suspense fallback={<Command3DLoading />}>
            <LazyCommand3DContainer selectedLocation={selectedLocation} onSelectLocation={setSelectedLocation} onReturnTo2D={() => setActiveTab('map')} />
          </Suspense>
        )}
      </AppShell>

      <FloatingAssistantWidget
        location={selectedLocation}
        weather={weather}
        forecast={forecast}
        riskAssessment={riskAssessment}
        alertFeed={alertFeed}
        onOpenFullPage={() => setActiveTab('ai')}
      />

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onSuccess={() => {
          // If user logs in while viewing an access-denied state, refresh
        }}
      />

      <SitrepExportModal
        isOpen={isSitrepModalOpen}
        onClose={() => setIsSitrepModalOpen(false)}
        sitrepMarkdown={sitrepMarkdown}
        locationName={selectedLocation.name}
      />
    </div>
  );
};

export const App: React.FC<{ initialTab?: NavigationTab }> = ({ initialTab = 'home' }) => {
  return (
    <AuthProvider>
      <LanguageProvider>
        <AppContent initialTab={initialTab} />
      </LanguageProvider>
    </AuthProvider>
  );
};

export default App;
