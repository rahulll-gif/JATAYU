import React from 'react';
import { AlertTriangle, Send, Phone, X } from 'lucide-react';

interface SmsConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isConfirming: boolean;
  alertTitle: string;
  severity: 'ADVISORY' | 'WATCH' | 'WARNING' | 'EMERGENCY' | 'CUSTOM';
  message: string;
  targetDistrict: string;
  recipientCount: number;
  recipientPhones?: string[];
  language: string;
  provider: string;
  isRealSms: boolean;
}

export const SmsConfirmModal: React.FC<SmsConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isConfirming,
  alertTitle,
  severity,
  message,
  targetDistrict,
  recipientCount,
  recipientPhones,
  language,
  provider,
  isRealSms,
}) => {
  if (!isOpen) return null;

  const severityConfig: Record<string, { color: string; label: string }> = {
    ADVISORY: { color: 'text-yellow-300 border-yellow-500/40 bg-yellow-500/10', label: 'ADVISORY' },
    WATCH: { color: 'text-amber-300 border-amber-500/40 bg-amber-500/10', label: 'WATCH' },
    WARNING: { color: 'text-orange-300 border-orange-500/40 bg-orange-500/10', label: 'WARNING' },
    EMERGENCY: { color: 'text-red-300 border-red-500/40 bg-red-500/10', label: 'EMERGENCY' },
    CUSTOM: { color: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10', label: 'CUSTOM' },
  };

  const sev = severityConfig[severity] || severityConfig.CUSTOM;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-charcoal/95 border border-white/20 rounded-2xl shadow-2xl w-full max-w-2xl animate-in zoom-in duration-200">
        {/* Modal Header */}
        <div className={`flex items-center gap-3 p-5 border-b border-white/10 ${sev.color}`}>
          <AlertTriangle className="w-5 h-5" />
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight">Confirm Real SMS Broadcast</h2>
            <p className={`text-[10px] font-mono font-bold uppercase tracking-wider ${sev.color.replace('bg-', 'text-')}`}>
              Severity: {sev.label}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Alert Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-slate-400 text-[10px] font-mono uppercase mb-1">Alert Title</div>
              <div className="text-white font-sans text-sm">{alertTitle}</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-slate-400 text-[10px] font-mono uppercase mb-1">Target District / Region</div>
              <div className="text-white font-sans text-sm">{targetDistrict}</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-slate-400 text-[10px] font-mono uppercase mb-1">Recipient Count</div>
              <div className="text-emerald-300 font-bold text-sm">{recipientCount}</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-slate-400 text-[10px] font-mono uppercase mb-1">Selected Language</div>
              <div className="text-white font-sans text-sm">{language}</div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="text-slate-400 text-[10px] font-mono uppercase mb-1">SMS Provider</div>
              <div className="text-white font-sans text-sm">{provider}</div>
            </div>
            <div className={`bg-white/5 border border-white/10 rounded-xl p-3 ${isRealSms ? 'border-red-500/30' : ''}`}>
              <div className={`text-slate-400 text-[10px] font-mono uppercase mb-1 ${isRealSms ? 'text-red-400' : 'text-emerald-400'}`}>
                Message Type
              </div>
              <div className={`text-sm font-sans ${isRealSms ? 'text-red-300' : 'text-emerald-300'}`}>
                {isRealSms ? 'REAL SMS (LIVE CELLULAR)' : 'TEST / SIMULATION'}
              </div>
            </div>
          </div>

          {/* Complete SMS Message */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-3">
            <div className="flex items-center gap-2 mb-2">
              <Phone className="w-3 h-3 text-slate-400" />
              <div className="text-slate-400 text-[10px] font-mono uppercase">Complete SMS Message</div>
            </div>
            <div className="bg-obsidian/80 border border-white/10 rounded-lg p-2.5 overflow-hidden text-[11px] leading-relaxed font-mono text-white max-h-32 overflow-y-auto">
              {message}
            </div>
          </div>

          {/* Recipient Phone Numbers (if available) */}
          {recipientPhones && recipientPhones.length > 0 && (
            <div className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className="flex items-center gap-2 mb-2">
                <Phone className="w-3 h-3 text-slate-400" />
                <div className="text-slate-400 text-[10px] font-mono uppercase">Recipient Phone Numbers</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {recipientPhones.map((phone, i) => (
                  <div key={i} className="bg-obsidian/80 border border-white/10 rounded-lg p-1.5 text-[10px] font-mono text-slate-300 truncate">
                    {phone}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Real SMS Warning */}
          {isRealSms && (
            <div className="bg-red-950/40 border border-red-500/50 rounded-xl p-3">
              <div className="flex items-start gap-2 text-xs">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <div className="text-red-200 leading-relaxed">
                  <span className="font-bold">This action sends REAL SMS messages</span> via live cellular gateway to physical phone numbers. Message credits will be consumed. This cannot be undone.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-5 border-t border-white/10 bg-charcoal/80 rounded-b-2xl flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-slate-300 text-xs font-bold hover:bg-white/10 hover:text-white transition-all"
          >
            <X className="w-3 h-3" />
            <span>Cancel</span>
          </button>
          <button
            onClick={onConfirm}
            disabled={isConfirming}
            className="flex items-center gap-2 px-6 py-2 bg-amber-600 hover:bg-amber-500 border border-amber-500/50 rounded-xl text-amber-200 text-xs font-bold shadow-[0_0_20px_rgba(245,158,11,0.3)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {isConfirming ? (
              <>
                <Send className="w-3 h-3 animate-bounce" />
                <span>Sending SMS...</span>
              </>
            ) : (
              <>
                <Send className="w-3 h-3" />
                <span>Confirm &amp; Send SMS</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
