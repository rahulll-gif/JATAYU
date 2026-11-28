import React from 'react';
import {
  Smartphone,
  Signal,
  Wifi,
  Battery,
  AlertOctagon,
  ShieldAlert,
  PhoneCall,
  User,
  MapPin,
  CheckCheck,
  Languages,
} from 'lucide-react';
import { SmsSubscriber, SmsDeliveryRecord } from '../../types';

interface CitizenPhoneSimulatorProps {
  subscribers: SmsSubscriber[];
  deliveries: SmsDeliveryRecord[];
  selectedSubscriberId?: string;
  onSelectSubscriber?: (id: string) => void;
}

export const CitizenPhoneSimulator: React.FC<CitizenPhoneSimulatorProps> = ({
  subscribers,
  deliveries,
  selectedSubscriberId,
  onSelectSubscriber,
}) => {
  const activeSubId = selectedSubscriberId || subscribers[0]?.id;
  const currentSubscriber = subscribers.find((s) => s.id === activeSubId) || subscribers[0];

  // Filter messages delivered to this subscriber (or all matching by phone)
  const citizenMessages = deliveries.filter(
    (d) =>
      (currentSubscriber && d.subscriberId === currentSubscriber.id) ||
      (currentSubscriber && d.phone === currentSubscriber.phone)
  );

  const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="flex flex-col items-center">
      {/* Citizen Selector */}
      <div className="w-full mb-3 flex items-center justify-between gap-2">
        <label className="text-xs font-mono uppercase tracking-wider text-jatayu-secondary flex items-center gap-1.5">
          <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
          <span>Simulated Citizen Device:</span>
        </label>
        <select
          value={activeSubId}
          onChange={(e) => onSelectSubscriber?.(e.target.value)}
          aria-label="Select Citizen Device"
          className="bg-obsidian/90 text-xs text-white border border-white/15 rounded-lg px-2.5 py-1 font-mono focus:outline-none focus:border-emerald-500"
        >
          {subscribers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.district} · {s.language.toUpperCase()})
            </option>
          ))}
        </select>
      </div>

      {/* Realistic Smartphone Chassis */}
      <div className="relative w-[310px] sm:w-[330px] h-[580px] bg-slate-950 rounded-[44px] p-3 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8),0_0_0_8px_#1e293b,0_0_0_10px_#0f172a] border border-white/10 flex flex-col overflow-hidden">
        {/* Dynamic Island / Speaker Notch */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full z-20 flex items-center justify-between px-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-700/50" />
          <div className="w-2 h-2 rounded-full bg-emerald-500/80 animate-pulse" />
        </div>

        {/* Screen Bezel */}
        <div className="relative flex-1 bg-gradient-to-b from-slate-900 via-slate-950 to-black rounded-[36px] overflow-hidden flex flex-col border border-white/5">
          {/* Status Bar */}
          <div className="h-10 pt-2 px-6 flex items-center justify-between text-[11px] font-semibold text-slate-300 z-10 select-none">
            <span>{currentTime}</span>
            <div className="flex items-center gap-1.5">
              <Signal className="w-3 h-3 text-slate-300" />
              <span className="text-[9px] font-mono tracking-tighter">5G</span>
              <Wifi className="w-3 h-3 text-slate-300" />
              <Battery className="w-3.5 h-3.5 text-slate-300" />
            </div>
          </div>

          {/* App Header: Emergency Cell Broadcast */}
          <div className="bg-slate-900/90 backdrop-blur-md border-b border-white/10 px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-red-500/20 border border-red-500/40 flex items-center justify-center text-red-400">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>JATAYU-EMERGENCY</span>
                  <span className="px-1.5 py-0.2 text-[9px] bg-red-500/20 text-red-300 border border-red-500/30 rounded font-mono">
                    GOV-ALERT
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  Cell Broadcast Channel #919
                </div>
              </div>
            </div>
            <a
              href="tel:1070"
              className="px-2 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 rounded-lg text-emerald-300 text-[10px] flex items-center gap-1 transition-all"
            >
              <PhoneCall className="w-2.5 h-2.5" />
              <span>1070</span>
            </a>
          </div>

          {/* Citizen Profile Banner */}
          {currentSubscriber && (
            <div className="bg-slate-950/60 px-4 py-1.5 border-b border-white/5 flex items-center justify-between text-[10px] text-slate-400">
              <span className="flex items-center gap-1 truncate max-w-[170px]">
                <User className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="truncate">{currentSubscriber.name}</span>
              </span>
              <span className="flex items-center gap-1 text-slate-300 font-mono">
                <MapPin className="w-3 h-3 text-cyan-400" />
                <span>{currentSubscriber.district}</span>
                <span className="text-slate-500">·</span>
                <Languages className="w-3 h-3 text-amber-400" />
                <span>{currentSubscriber.language.toUpperCase()}</span>
              </span>
            </div>
          )}

          {/* Messages Stream */}
          <div className="flex-1 p-3 overflow-y-auto space-y-3 flex flex-col justify-end">
            {citizenMessages.length === 0 ? (
              <div className="my-auto text-center p-6 space-y-2">
                <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-slate-500">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="text-xs font-semibold text-slate-300">Device Ready · Standby</div>
                <div className="text-[10px] text-slate-400 max-w-[200px] mx-auto">
                  Trigger an early warning drill or IMD alert from the console to test broadcast reception.
                </div>
              </div>
            ) : (
              citizenMessages.slice(0, 4).reverse().map((msg) => {
                const isEmergency =
                  msg.message.includes('EMERGENCY') ||
                  msg.message.includes('RED ALERT') ||
                  msg.message.includes('అత్యవసరం');

                return (
                  <div
                    key={msg.id}
                    className={`rounded-2xl p-3 border text-xs shadow-md transition-all ${
                      isEmergency
                        ? 'bg-red-950/60 border-red-500/50 text-red-100 shadow-[0_0_15px_rgba(239,68,68,0.2)] animate-pulse'
                        : 'bg-slate-800/80 border-slate-700/60 text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[9px] mb-1.5 pb-1 border-b border-white/10 font-mono">
                      <span className="text-amber-400 flex items-center gap-1 font-bold">
                        <AlertOctagon className="w-3 h-3 text-amber-400" />
                        <span>PRIORITY 1 SMS</span>
                      </span>
                      <span className="text-slate-400">
                        {new Date(msg.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>

                    <p className="leading-relaxed text-[11px] font-sans break-words whitespace-pre-line">
                      {msg.message}
                    </p>

                    <div className="mt-2 pt-1 border-t border-white/5 flex items-center justify-between text-[9px] text-slate-400 font-mono">
                      <span className="text-emerald-400 flex items-center gap-1">
                        <CheckCheck className="w-3 h-3 text-emerald-400" />
                        <span>DELIVERED (0.4s)</span>
                      </span>
                      <span className="text-slate-400">{msg.provider}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Phone Bottom Footer */}
          <div className="p-2.5 bg-slate-900/80 backdrop-blur-sm border-t border-white/10 flex items-center justify-between text-[10px] text-slate-400 font-mono">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>SIM 1: Jio / Airtel</span>
            </span>
            <span>+91 · {currentSubscriber?.phone || '+91 98480 12345'}</span>
          </div>

          {/* Home Indicator Bar */}
          <div className="h-4 flex items-center justify-center">
            <div className="w-28 h-1 bg-slate-600 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
};
