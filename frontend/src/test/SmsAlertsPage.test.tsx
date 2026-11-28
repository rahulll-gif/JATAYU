import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SmsAlertsPage } from '../pages/SmsAlertsPage';
import { LanguageProvider } from '../context/LanguageContext';
import * as smsService from '../services/sms';

vi.mock('../services/sms');

describe('SmsAlertsPage Component Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(smsService.getSmsStats).mockResolvedValue({
      totalSubscribers: 8,
      totalBroadcasts: 4,
      totalMessagesDelivered: 24,
      watcherActive: true,
      lastScanTime: '2026-11-20T19:00:00Z',
      activeCycloneThreat: false,
    });

    vi.mocked(smsService.getSmsSubscribers).mockResolvedValue({
      count: 2,
      subscribers: [
        {
          id: 'sub-01',
          name: 'K. Venkateswarlu',
          phone: '+91 98480 12345',
          district: 'Bapatla',
          state: 'Andhra Pradesh',
          language: 'te',
          isActive: true,
          createdAt: '2026-11-20T18:00:00Z',
        },
        {
          id: 'sub-02',
          name: 'S. Ramanathan',
          phone: '+91 94441 56789',
          district: 'Chennai',
          state: 'Tamil Nadu',
          language: 'ta',
          isActive: true,
          createdAt: '2026-11-20T18:00:00Z',
        },
      ],
    });

    vi.mocked(smsService.getSmsBroadcasts).mockResolvedValue({
      broadcasts: [
        {
          id: 'BCAST-01',
          stage: 'PRE_WATCH_72H',
          cycloneName: 'Cyclone Michaung-02',
          severity: 'ADVISORY',
          leadTimeHours: 72,
          affectedDistricts: ['Bapatla', 'Chennai'],
          messageEn: 'Pre-cyclone watch advisory',
          messageTe: 'ముందస్తు హెచ్చరిక',
          messageHi: 'पूर्व चेतावनी',
          dispatchedAt: '2026-11-20T18:30:00Z',
          totalRecipients: 2,
          deliveredCount: 2,
          failedCount: 0,
          provider: 'FREE_HACKATHON_SIMULATOR',
          triggerSource: 'OPERATOR_EARLY_WARNING_DRILL',
        },
      ],
    });

    vi.mocked(smsService.getRecentSmsDeliveries).mockResolvedValue({
      deliveries: [
        {
          id: 'deliv-01',
          broadcastId: 'BCAST-01',
          subscriberId: 'sub-01',
          recipientName: 'K. Venkateswarlu',
          phone: '+91 98480 12345',
          district: 'Bapatla',
          language: 'te',
          message: '[జటాయు-ముందస్తు హెచ్చరిక] తుఫాను ముందస్తు గమనిక (72 గంటల ముందు)',
          status: 'DELIVERED',
          sentAt: '2026-11-20T18:30:01Z',
          provider: 'FREE_HACKATHON_SIMULATOR',
        },
      ],
    });
  });

  it('1. renders header, metric cards, and 4-stage warning triggers', async () => {
    render(
      <LanguageProvider>
        <SmsAlertsPage />
      </LanguageProvider>
    );

    expect(
      screen.getByText(/Emergency SMS Broadcast & Cyclone Early Warning Console/i)
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Pre-Cyclone Watch/i)).toBeInTheDocument();
      expect(screen.getByText(/Cyclone Alert/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Cyclone Warning/i })).toBeInTheDocument();
      expect(screen.getByText(/Landfall Emergency/i)).toBeInTheDocument();
    });
  });

  it('2. triggers an advance 72h lead-time early warning broadcast', async () => {
    vi.mocked(smsService.triggerCycloneStage).mockResolvedValue({
      success: true,
      message: 'Dispatched successfully',
      broadcast: {
        id: 'BCAST-NEW',
        stage: 'PRE_WATCH_72H',
        cycloneName: 'Cyclone Michaung-02',
        severity: 'ADVISORY',
        leadTimeHours: 72,
        affectedDistricts: ['Bapatla', 'Chennai'],
        messageEn: 'Pre-watch test',
        messageTe: 'ముందస్తు టెస్ట్',
        messageHi: 'पूर्व टेस्ट',
        dispatchedAt: '2026-11-20T19:00:00Z',
        totalRecipients: 2,
        deliveredCount: 2,
        failedCount: 0,
        provider: 'FREE_HACKATHON_SIMULATOR',
        triggerSource: 'OPERATOR_EARLY_WARNING_DRILL',
      },
    });

    render(
      <LanguageProvider>
        <SmsAlertsPage />
      </LanguageProvider>
    );

    const btn72h = await screen.findByRole('button', { name: /Send 72h Early Watch/i });
    fireEvent.click(btn72h);

    await waitFor(() => {
      expect(smsService.triggerCycloneStage).toHaveBeenCalledWith(
        expect.objectContaining({ stage: 'PRE_WATCH_72H' })
      );
    });
  });

  it('3. dispatches direct SMS to a real phone number when Send Message is clicked', async () => {
    vi.mocked(smsService.sendDirectSms).mockResolvedValue({
      success: true,
      message: 'Direct SMS dispatched to +91 98765 43210',
      provider: 'TELECOM_SIMULATOR',
      delivery: {
        id: 'deliv-direct-01',
        broadcastId: 'DIRECT-01',
        subscriberId: 'manual_1',
        recipientName: 'District Commander',
        phone: '+919876543210',
        district: 'Bapatla',
        language: 'te',
        message: 'Direct test cyclone warning',
        status: 'DELIVERED',
        sentAt: '2026-11-20T19:30:00Z',
        provider: 'TELECOM_SIMULATOR',
      },
    });

    render(
      <LanguageProvider>
        <SmsAlertsPage />
      </LanguageProvider>
    );

    // Verify Direct SMS section rendered
    expect(screen.getByText(/Direct SMS Dispatch to Real Phone Numbers/i)).toBeInTheDocument();

    const phoneInput = screen.getAllByPlaceholderText('+91 98765 43210')[0];
    fireEvent.change(phoneInput, { target: { value: '+91 98765 43210' } });

    const sendBtn = await screen.findByRole('button', { name: /Send Message/i });
    fireEvent.click(sendBtn);

    await waitFor(() => {
      expect(smsService.sendDirectSms).toHaveBeenCalledWith(
        expect.objectContaining({
          phone: '+91 98765 43210',
        })
      );
    });
  });
});
