import React, { useState, useEffect, useRef } from 'react';
import {
  HelpCircle,
  CheckCircle2,
  FileText,
  Download,
  Briefcase,
  X,
  ArrowRight,
  Loader2,
  Send,
  MessageSquare,
  BookOpen,
  Film,
} from 'lucide-react';
import { DocumentCategory } from '../types/documents';

interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCategory: (category: DocumentCategory) => void;
  onOpenPdfUpload: () => void;
  whatsappNumber?: string;
  customVideoUrl?: string;
}

const OFFICIAL_GUIDE_VIDEO_SRC = '/assets/aistudio/VN20261122_103739_47bcd0f3.mp4';

function getYoutubeEmbedUrl(url?: string): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  if (ytMatch && ytMatch[1]) {
    return `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`;
  }
  return null;
}

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  isOpen,
  onClose,
  onSelectCategory,
  onOpenPdfUpload,
  whatsappNumber = '+91 98470 00000',
  customVideoUrl,
}) => {
  const cleanWaPhone = (whatsappNumber || '+91 98470 00000').replace(/[^0-9]/g, '');
  const whatsappAgentUrl = cleanWaPhone
    ? `https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(
        'നമസ്കാരം, എനിക്ക് അപേക്ഷ / സിവി / PDF തയ്യാറാക്കുന്നതിനെക്കുറിച്ച് ഒരു സംശയം ചോദിക്കാനുണ്ട്.'
      )}`
    : `https://wa.me/?text=${encodeURIComponent(
        'നമസ്കാരം, എനിക്ക് അപേക്ഷ / സിവി / PDF തയ്യാറാക്കുന്നതിനെക്കുറിച്ച് ഒരു സംശയം ചോദിക്കാനുണ്ട്.'
      )}`;
  // Tucked-away AI Help Chatbot State (Closed by default as a small button!)
  const [isChatbotOpen, setIsChatbotOpen] = useState<boolean>(false);
  const [helpChatMessages, setHelpChatMessages] = useState<
    Array<{
      id: string;
      role: 'user' | 'assistant';
      text: string;
      suggestedAction?:
        | 'malayalam_letter'
        | 'gulf_cv'
        | 'rental_agreement'
        | 'teacher_marklist'
        | 'pdf_upload';
      suggestedActionLabel?: string;
    }>
  >([
    {
      id: 'help-welcome',
      role: 'assistant',
      text: 'നമസ്കാരം! 🙏 ഞാൻ നിങ്ങളുടെ എഐ സഹായിയാണ്. ഈ വെബ്സൈറ്റിനെക്കുറിച്ചോ ഏത് അപേക്ഷയെക്കുറിച്ചും താഴെ ചോദിക്കൂ — ചുരുക്കി കൃത്യമായി പറഞ്ഞുതരാം!',
    },
  ]);
  const [helpInput, setHelpInput] = useState<string>('');
  const [isAskingHelpAi, setIsAskingHelpAi] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const helpChatEndRef = useRef<HTMLDivElement | null>(null);

  const stopVideo = () => {
    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {
        // ignore
      }
    }
  };

  // Instant 0-cost client-side answer matcher so common questions NEVER consume LLM API quota!
  const getZeroCostLocalAnswer = (
    questionText: string
  ): {
    reply: string;
    suggestedAction?:
      | 'malayalam_letter'
      | 'gulf_cv'
      | 'rental_agreement'
      | 'teacher_marklist'
      | 'pdf_upload';
    suggestedActionLabel?: string;
  } | null => {
    const q = questionText.toLowerCase();
    if (q.includes('എന്തിനാണ്') || q.includes('എന്താണ് ഈ') || q.includes('ഉപയോഗം')) {
      return {
        reply:
          'മലയാളത്തിൽ സംസാരിച്ചുകൊണ്ട് 1 മിനിറ്റിൽ ഗൾഫ് CV, വില്ലേജ്/പഞ്ചായത്ത് അപേക്ഷകൾ, വാടകക്കരാർ, മാർക്ക് ലിസ്റ്റ് എന്നിവ തയ്യാറാക്കി A4 PDF പ്രിന്റ് എടുക്കാനുള്ള സംവിധാനമാണിത്.',
        suggestedAction: 'malayalam_letter',
        suggestedActionLabel: 'അപേക്ഷ തയ്യാറാക്കാം',
      };
    }
    if (q.includes('cv') || q.includes('സിവി') || q.includes('ബയോഡാറ്റ') || q.includes('ജോലി')) {
      return {
        reply:
          '1️⃣ "✈️ ഗൾഫ് CV" കാർഡിൽ തൊടുക.\n2️⃣ മൈക്കിൽ മലയാളത്തിൽ പേരും ജോലിയും പറഞ്ഞാൽ 100% ഇംഗ്ലീഷ് A4 CV തയ്യാറാകും.\n3️⃣ ഫോട്ടോ ചേർത്ത് "PDF" ബട്ടൺ അമർത്തുക.',
        suggestedAction: 'gulf_cv',
        suggestedActionLabel: '✈️ ഗൾഫ് CV തുറക്കുക',
      };
    }
    if (q.includes('തിരുത്ത') && !q.includes('pdf')) {
      return {
        reply:
          'താഴെയുള്ള "2. പേപ്പർ കാണുക" ബട്ടൺ തൊട്ടാൽ A4 പേപ്പർ കാണാം. പേപ്പറിലെ ഏത് വാക്കിലും വിരൽകൊണ്ട് നേരിട്ട് തൊട്ട് അക്ഷരങ്ങൾ തിരുത്താം!',
        suggestedAction: 'malayalam_letter',
        suggestedActionLabel: 'പേപ്പർ തുറക്കുക',
      };
    }
    if (q.includes('വാടക') || q.includes('കരാർ') || q.includes('മുദ്രപ്പത്ര')) {
      return {
        reply:
          '"📜 വാടകക്കരാർ" കാർഡ് തൊട്ടാൽ വീട്/കടമുറി വാടകക്കരാർ റെഡിയാകും. മുദ്രപ്പത്രത്തിൽ (Stamp Paper) പ്രിന്റ് എടുക്കാൻ മുകളിൽ 3 ഇഞ്ച് / 3.5 ഇഞ്ച് ഗ്യാപ്പ് ക്രമീകരിക്കാം.',
        suggestedAction: 'rental_agreement',
        suggestedActionLabel: '📜 വാടകക്കരാർ തുറക്കുക',
      };
    }
    if (q.includes('pdf') || q.includes('പിഡിഎഫ്') || q.includes('പഴയ')) {
      return {
        reply:
          '"📄 PDF തിരുത്താം" കാർഡിൽ തൊട്ട് നിങ്ങളുടെ ഫോണിലുള്ള പഴയ PDF അപ്‌ലോഡ് ചെയ്താൽ അതിലെ ഏത് എഴുത്തും മായ്ക്കാനും പുതിയത് എഴുതാനും സാധിക്കും.',
        suggestedAction: 'pdf_upload',
        suggestedActionLabel: '📄 PDF അപ്‌ലോഡ് ചെയ്യുക',
      };
    }
    if (q.includes('വരുമാന') || q.includes('ജാതി') || q.includes('വില്ലേജ്')) {
      return {
        reply:
          'വരുമാന സർട്ടിഫിക്കറ്റ്, ജാതി സർട്ടിഫിക്കറ്റ് എന്നിവയ്ക്ക് ആധാർ കാർഡ്, റേഷൻ കാർഡ്, നികുതി രസീത് പകർപ്പുകൾ മതി. "🏛️ സർക്കാർ അപേക്ഷ" കാർഡിൽ തൊട്ട് ഫോം എടുക്കാം.',
        suggestedAction: 'malayalam_letter',
        suggestedActionLabel: '🏛️ വില്ലേജ് ഫോം എടുക്കുക',
      };
    }
    return null;
  };

  const handleAskHelpChatbot = async (rawQuestion?: string) => {
    const q = (rawQuestion ?? helpInput).trim();
    if (!q || isAskingHelpAi) return;
    if (!rawQuestion) setHelpInput('');

    const userMsgId = `u-${Date.now()}`;
    const updatedHistory = [...helpChatMessages, { id: userMsgId, role: 'user' as const, text: q }];
    setHelpChatMessages(updatedHistory);

    const localMatch = getZeroCostLocalAnswer(q);
    if (localMatch) {
      setHelpChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: localMatch.reply,
          suggestedAction: localMatch.suggestedAction,
          suggestedActionLabel: localMatch.suggestedActionLabel,
        },
      ]);
      setTimeout(() => {
        helpChatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
      return;
    }

    setIsAskingHelpAi(true);
    try {
      const res = await fetch('/api/help-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          history: updatedHistory.slice(-4).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      const replyText =
        data?.reply ||
        '1️⃣ വേണ്ട കാർഡ് തൊട്ട് മൈക്കിൽ പറയുക.\n2️⃣ "2. പേപ്പർ കാണുക" തൊട്ട് തിരുത്തുക.\n3️⃣ "PDF" ബട്ടൺ അമർത്തി സേവ് ചെയ്യുക.';
      setHelpChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: replyText,
          suggestedAction: data?.suggestedAction,
          suggestedActionLabel: data?.suggestedActionLabel,
        },
      ]);
    } catch {
      setHelpChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: '1️⃣ വേണ്ട കാർഡ് തൊട്ട് മൈക്കിൽ പറയുക.\n2️⃣ "2. പേപ്പർ കാണുക" തൊട്ട് ഏത് അക്ഷരവും മാറ്റുക.\n3️⃣ "PDF" ബട്ടൺ അമർത്തി സേവ് ചെയ്യുക.',
        },
      ]);
    } finally {
      setIsAskingHelpAi(false);
      setTimeout(() => {
        helpChatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
    }
  };

  const youtubeEmbed = getYoutubeEmbedUrl(customVideoUrl);
  const isDirectVideoFile =
    !youtubeEmbed && customVideoUrl && /\.(mp4|webm|ogg)(\?.*)?$/i.test(customVideoUrl.trim());
  const activeVideoSrc = isDirectVideoFile ? customVideoUrl!.trim() : OFFICIAL_GUIDE_VIDEO_SRC;

  useEffect(() => {
    if (!isOpen) {
      stopVideo();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      onClick={() => {
        stopVideo();
        onClose();
      }}
      className="no-print fixed inset-0 z-[100] bg-slate-900/65 backdrop-blur-xs flex items-start justify-center pt-2 sm:pt-6 p-2 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Top Modal Header */}
        <div className="bg-[#075E54] text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shrink-0 shadow-xs">
              <BookOpen className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-malayalam font-black text-sm sm:text-base text-white truncate">
                യൂസർ മാനുവൽ & പ്രൊഫഷണൽ എഐ വീഡിയോ ഗൈഡ്
              </h2>
              <p className="font-malayalam text-[11px] text-emerald-100 truncate">
                ഘട്ടം ഘട്ടമായുള്ള മലയാളം യൂസർ മാനുവലും സ്റ്റുഡിയോ ശബ്ദത്തോടുകൂടിയ വീഡിയോ ഗൈഡും
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopVideo();
              onClose();
            }}
            className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
            title="അടയ്ക്കുക"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable User Manual Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 font-malayalam">
          {/* =================================================================
              TOP HIGHLIGHT BANNER: 24x7 WHATSAPP CUSTOMER AGENT ("വാട്സാപ്പിലും ചോദിക്കാം")
             ================================================================= */}
          <div className="bg-gradient-to-r from-[#075E54] via-emerald-800 to-[#128C7E] text-white rounded-2xl p-4 shadow-lg border-2 border-[#25D366]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-[#25D366] text-slate-950 text-[10px] font-black uppercase tracking-wide">
                  NEW · 24×7 WhatsApp AI Agent
                </span>
                <span className="text-xs font-extrabold text-amber-300">
                  💬 വാട്സാപ്പിലും ചോദിക്കാം!
                </span>
              </div>
              <h3 className="font-black text-sm sm:text-base text-white">
                സംശയങ്ങൾ ഞങ്ങളുടെ വാട്സാപ്പ് കസ്റ്റമർ ഏജന്റിനോട് നേരിട്ട് ചോദിക്കാം
              </h3>
              <p className="text-[11px] sm:text-xs text-emerald-100 leading-relaxed">
                അപേക്ഷകൾ, ഗൾഫ് CV, വാടക കരാർ, PDF എഡിറ്റിംഗ് എന്നിവയെക്കുറിച്ച് എന്ത് സംശയമുണ്ടെങ്കിലും താഴെ തൊട്ട് വാട്സാപ്പിൽ ചോദിക്കൂ — ഉടൻ മറുപടി ലഭിക്കും!
              </p>
            </div>

            <a
              href={whatsappAgentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shrink-0 shadow-md transition-transform active:scale-95 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 fill-slate-950 stroke-slate-950 shrink-0" />
              <span>വാട്സാപ്പിലും ചോദിക്കാം →</span>
            </a>
          </div>

          {/* =================================================================
              SECTION 1: "എന്തിനാണ് ഈ വെബ്സൈറ്റ്?" — CLEAR INTRODUCTION
             ================================================================= */}
          <div className="bg-emerald-50/90 border-2 border-emerald-200 rounded-2xl p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-700 text-white text-[11px] font-black">
                  ഭാഗം 1 · ആമുഖം
                </span>
                <h3 className="font-black text-sm sm:text-base text-slate-900">
                  എന്തിനാണ് ഈ വെബ്സൈറ്റ്?
                </h3>
              </div>

              <div className="flex items-center gap-1.5">
                <a
                  href={whatsappAgentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-xl bg-[#25D366] hover:bg-emerald-400 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0 shadow-2xs"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>💬 വാട്സാപ്പിലും ചോദിക്കാം</span>
                </a>

                {/* Small Tucked-Away AI Chatbot Toggle Button in Top Right of Manual */}
                <button
                  type="button"
                  onClick={() => setIsChatbotOpen((prev) => !prev)}
                  className="px-2.5 py-1 rounded-xl bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0 shadow-2xs"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{isChatbotOpen ? 'ചാറ്റ് അടയ്ക്കുക ✕' : '🤖 സംശയം ചോദിക്കാം'}</span>
                </button>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-800 font-bold leading-relaxed">
              👉{' '}
              <span className="text-emerald-900 underline">
                ഇതിൽ നിങ്ങൾക്ക് എന്ത് അപേക്ഷയും തയ്യാറാക്കാൻ പറ്റും!
              </span>{' '}
              ടൈപ്പിംഗ് അറിയാത്തവർക്കും കമ്പ്യൂട്ടർ ഇല്ലാത്തവർക്കും സ്വന്തം ഫോണിൽ മലയാളത്തിൽ
              സംസാരിച്ചുകൊണ്ട് 1 മിനിറ്റിൽ പ്രിന്റ് എടുക്കാൻ തയ്യാറായ A4 പേപ്പർ (PDF) ഉണ്ടാക്കാനുള്ള
              ഡിജിറ്റൽ ജനസേവന സംവിധാനമാണിത്.
            </p>

            {/* Collapsible AI Chatbot Box (Only opens when user taps the small button!) */}
            {isChatbotOpen && (
              <div className="mt-3 pt-3 border-t border-emerald-200 bg-white rounded-2xl p-3 space-y-2.5 border shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-xs text-emerald-950">
                    🤖 എഐ സഹായി — ഏത് സംശയവും ചോദിക്കാം:
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsChatbotOpen(false)}
                    className="text-[11px] text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                  >
                    ✕ അടയ്ക്കുക
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    'ജോലിക്ക് ഇംഗ്ലീഷ് CV എങ്ങനെ ഉണ്ടാക്കാം?',
                    'അക്ഷരങ്ങൾ എങ്ങനെ തൊട്ട് തിരുത്താം?',
                    'വാടകക്കരാർ മുദ്രപ്പത്രത്തിൽ എങ്ങനെ എടുക്കാം?',
                    'പഴയ PDF എങ്ങനെ തിരുത്താം?',
                    'വരുമാന സർട്ടിഫിക്കറ്റിന് എന്തൊക്കെ രേഖകൾ വേണം?',
                  ].map((qChip) => (
                    <button
                      key={qChip}
                      type="button"
                      onClick={() => handleAskHelpChatbot(qChip)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-200 text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      ? {qChip}
                    </button>
                  ))}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 max-h-44 overflow-y-auto space-y-2">
                  {helpChatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[92%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line ${
                          msg.role === 'user'
                            ? 'bg-emerald-600 text-white font-bold'
                            : 'bg-white text-slate-900 border border-slate-200'
                        }`}
                      >
                        {msg.text.replace(/\*\*/g, '')}
                        {msg.role === 'assistant' &&
                          msg.suggestedAction &&
                          msg.suggestedActionLabel && (
                            <div className="mt-1.5 pt-1.5 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => {
                                  stopVideo();
                                  if (msg.suggestedAction === 'pdf_upload') {
                                    onOpenPdfUpload();
                                  } else if (msg.suggestedAction) {
                                    onSelectCategory(msg.suggestedAction);
                                  }
                                  onClose();
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black flex items-center gap-1 cursor-pointer"
                              >
                                <span>{msg.suggestedActionLabel}</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                      </div>
                    </div>
                  ))}
                  {isAskingHelpAi && (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-700 px-2 py-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>ഉത്തരം തയ്യാറാക്കുന്നു...</span>
                    </div>
                  )}
                  <div ref={helpChatEndRef} />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAskHelpChatbot();
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={helpInput}
                    onChange={(e) => setHelpInput(e.target.value)}
                    placeholder="നിങ്ങളുടെ സംശയം ഇവിടെ ടൈപ്പ് ചെയ്യുക..."
                    className="flex-1 min-h-[36px] bg-white text-slate-900 placeholder:text-slate-400 rounded-xl px-3 py-1 text-xs font-bold border border-slate-300 focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="submit"
                    disabled={isAskingHelpAi || !helpInput.trim()}
                    className="min-h-[36px] px-3.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>ചോദിക്കുക</span>
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* =================================================================
              SECTION 2: STEP-BY-STEP USER MANUAL (എങ്ങനെ ഉപയോഗിക്കണം? — 4 സ്റ്റെപ്പുകൾ)
             ================================================================= */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-black">
                ഭാഗം 2 · യൂസർ ഗൈഡ്
              </span>
              <h3 className="font-black text-sm sm:text-base text-slate-900">
                എങ്ങനെ ഉപയോഗിക്കണം? (ഘട്ടം ഘട്ടമായുള്ള നിർദ്ദേശങ്ങൾ)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Step 1 */}
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1.5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-sky-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span className="font-black text-xs sm:text-sm text-slate-900">
                    വേണ്ട പേപ്പർ തിരഞ്ഞെടുക്കുക
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  മുകളിലെ 5 കാർഡുകളിൽ നിന്ന് നിങ്ങൾക്ക് വേണ്ട പേപ്പർ (
                  <strong>ഗൾഫ് CV, സർക്കാർ അപേക്ഷ, വാടകക്കരാർ, മാർക്ക് ലിസ്റ്റ്, PDF തിരുത്തൽ</strong>
                  ) വിരൽകൊണ്ട് തൊടുക. അല്ലെങ്കിൽ <strong>"55+ ഫോമുകൾ"</strong> ബട്ടൺ തൊട്ട് ഫോം
                  തിരഞ്ഞെടുക്കുക.
                </p>
              </div>

              {/* Step 2 */}
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1.5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="font-black text-xs sm:text-sm text-slate-900">
                    മൈക്കിൽ പറയുക / പൂരിപ്പിക്കുക
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  പച്ച <strong>"🎙️ തൊട്ട് പറയൂ"</strong> ബട്ടൺ അമർത്തി നിങ്ങളുടെ പേര്, വിലാസം, ആവശ്യം
                  എന്നിവ സാധാരണ സംസാരിക്കുന്നതുപോലെ പറയുക. അല്ലെങ്കിൽ താഴെ കാണുന്ന കോളങ്ങളിൽ നേരിട്ട്
                  ടൈപ്പ് ചെയ്യാം.
                </p>
              </div>

              {/* Step 3 */}
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1.5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span className="font-black text-xs sm:text-sm text-slate-900">
                    പേപ്പറിൽ നേരിട്ട് തൊട്ട് തിരുത്തുക
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  മൊബൈലിൽ ഏറ്റവും താഴെയുള്ള <strong>"2. പേപ്പർ കാണുക"</strong> ബട്ടൺ തൊട്ടാൽ
                  (ലാപ്‌ടോപ്പിൽ വലതുവശത്ത്) A4 പേപ്പർ കാണാം. പേപ്പറിലെ{' '}
                  <strong>ഏത് അക്ഷരത്തിലും നേരിട്ട് തൊട്ട്</strong> തിരുത്തലുകൾ വരുത്താം!
                </p>
              </div>

              {/* Step 4 */}
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1.5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-purple-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                    4
                  </span>
                  <span className="font-black text-xs sm:text-sm text-slate-900">
                    PDF സേവ് ചെയ്യുക / പ്രിന്റ് എടുക്കുക
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  വിവരങ്ങൾ എല്ലാം ശരിയായാൽ <strong>"PDF"</strong> ബട്ടൺ അമർത്തി ഫോണിലേക്കോ
                  കമ്പ്യൂട്ടറിലേക്കോ ഡൗൺലോഡ് ചെയ്യാം, നേരിട്ട് <strong>"പ്രിന്റ്"</strong> എടുക്കാം,
                  അല്ലെങ്കിൽ വാട്സാപ്പിലേക്ക് <strong>"ഷെയർ"</strong> ചെയ്യാം.
                </p>
              </div>
            </div>
          </div>

          {/* =================================================================
              SECTION 3: "ഇതിൽ എന്തൊക്കെ പേപ്പറുകൾ തയ്യാറാക്കാം?" — DETAILED SERVICE MANUAL
             ================================================================= */}
          <div className="bg-amber-50/90 border-2 border-amber-200 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[11px] font-black">
                  ഭാഗം 3 · സേവനങ്ങൾ
                </span>
                <h3 className="font-black text-sm sm:text-base text-slate-900">
                  ഇതിൽ എന്തൊക്കെ പേപ്പറുകൾ തയ്യാറാക്കാം?
                </h3>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-800 leading-relaxed">
              <li className="flex items-start gap-2 bg-white/80 p-2.5 rounded-xl border border-amber-200/80">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                <div>
                  <strong>1. 💼 ജോലിക്കാര്യം — എല്ലാ നാട്ടിലെയും ജോബ് CV (8 മോഡലുകൾ) & രാജിക്കത്ത്:</strong>{' '}
                  കേരളത്തിലോ ഇന്ത്യയിലോ യു.കെ/യൂറോപ്പ്/കാനഡയിലോ ഗൾഫിലോ ജോലിക്ക് അപേക്ഷിക്കാൻ{' '}
                  <strong>8 തരം പ്രൊഫഷണൽ ഇംഗ്ലീഷ് A4 CV മോഡലുകൾ (IT, ടീച്ചർ, നേഴ്സ്, ഫ്രഷർ, ഓഫീസ്, സെയിൽസ്, UK/EU, ഗൾഫ്)</strong>{' '}
                  ഫോട്ടോ സഹിതം റെഡിയാകും! കൂടാതെ ജോലി അപേക്ഷ, അവധി അപേക്ഷ, രാജിക്കത്ത് എന്നിവയും എടുക്കാം.
                </div>
              </li>

              <li className="flex items-start gap-2 bg-white/80 p-2.5 rounded-xl border border-amber-200/80">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                <div>
                  <strong>2. 🏛️ 55+ സർക്കാർ & പൊതു അപേക്ഷകൾ:</strong> വില്ലേജ് ഓഫീസ് (വരുമാനം, ജാതി,
                  കൈവശാവകാശം, നോൺ-ക്രീമിലെയർ), പഞ്ചായത്ത് (കെട്ടിട നമ്പർ, ജനന/മരണ സർട്ടിഫിക്കറ്റ്),
                  KSEB, വാട്ടർ അതോറിറ്റി, റേഷൻ കാർഡ്, പോലീസ് പരാതി, ബാങ്ക് അപേക്ഷകൾ എന്നിവയെല്ലാം
                  കൃത്യമായ ഫോർമാറ്റിൽ തയ്യാറാക്കാം.
                </div>
              </li>

              <li className="flex items-start gap-2 bg-white/80 p-2.5 rounded-xl border border-amber-200/80">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                <div>
                  <strong>3. 📜 വാടകക്കരാർ & സത്യവാങ്മൂലം (മുദ്രപ്പത്രം പ്രിന്റിംഗ്):</strong> വീട്
                  അല്ലെങ്കിൽ കടമുറി വാടകക്കരാർ തയ്യാറാക്കാം. മുദ്രപ്പത്രത്തിൽ (Stamp Paper) പ്രിന്റ്
                  എടുക്കുമ്പോൾ മുകളിലെ മുദ്ര ഒഴിവാക്കാൻ{' '}
                  <strong>3 ഇഞ്ച് / 3.5 ഇഞ്ച് / 4 ഇഞ്ച് ഒഴിഞ്ഞ സ്ഥലം (Margin)</strong> സെറ്റ് ചെയ്യാം.
                </div>
              </li>

              <li className="flex items-start gap-2 bg-white/80 p-2.5 rounded-xl border border-amber-200/80">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
                <div>
                  <strong>4. 🎓 സ്കൂൾ / മദ്രസ മാർക്ക് ലിസ്റ്റ് & 📄 പഴയ PDF തിരുത്തൽ:</strong>{' '}
                  അധ്യാപകർക്ക് കുട്ടികളുടെ പരീക്ഷാ മാർക്ക് ലിസ്റ്റ് തയ്യാറാക്കാം. കൂടാതെ നിങ്ങളുടെ
                  ഫോണിലുള്ള <strong>പഴയ PDF അപ്‌ലോഡ് ചെയ്ത്</strong> അതിലെ ഏത് എഴുത്തും തിരുത്തി പുതിയ
                  PDF ആക്കാം.
                </div>
              </li>
            </ul>
          </div>

          {/* =================================================================
              SECTION 4: OFFICIAL MALAYALAM VIDEO GUIDE
             ================================================================= */}
          <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 overflow-hidden shadow-md">
            <div className="px-3.5 py-2.5 bg-slate-950/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-amber-400" />
                  <span>ഭാഗം 4 · വീഡിയോ ഗൈഡ് (മലയാളം)</span>
                </span>
              </div>

              {!youtubeEmbed && (
                <a
                  href={activeVideoSrc}
                  download="parayam-printedukkam-malayalam-video-guide.mp4"
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>വീഡിയോ ഡൗൺലോഡ്</span>
                </a>
              )}
            </div>

            {youtubeEmbed ? (
              <div className="aspect-video w-full bg-black">
                <iframe
                  src={youtubeEmbed}
                  title="User Guide Video"
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="p-3.5 sm:p-5 bg-gradient-to-b from-slate-900 via-slate-950 to-emerald-950/80 flex flex-col items-center">
                <div className="w-full max-w-[340px] sm:max-w-[360px] rounded-2xl overflow-hidden bg-black border border-slate-700 shadow-2xl">
                  <video
                    ref={videoRef}
                    src={activeVideoSrc}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full max-h-[72vh] object-contain bg-black block"
                  />
                </div>
              </div>
            )}
          </div>

          {/* =================================================================
              SECTION 5: QUICK LAUNCH BUTTONS (ഇപ്പോൾ തന്നെ തുടങ്ങാൻ)
             ================================================================= */}
          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  stopVideo();
                  onSelectCategory('malayalam_letter');
                  onClose();
                }}
                className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-700" />
                <span>അപേക്ഷ എഴുതാൻ</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopVideo();
                  onSelectCategory('gulf_cv');
                  onClose();
                }}
                className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5 text-sky-700" />
                <span>ഇംഗ്ലീഷ് CV ഉണ്ടാക്കാൻ</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopVideo();
                  onOpenPdfUpload();
                  onClose();
                }}
                className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <span>📄 പഴയ PDF തിരുത്താൻ</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Sticky Close Button */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <a
              href={whatsappAgentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-xl bg-[#25D366] hover:bg-emerald-400 text-slate-950 font-malayalam font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>💬 വാട്സാപ്പിലും ചോദിക്കാം</span>
            </a>

            <button
              type="button"
              onClick={() => setIsChatbotOpen((prev) => !prev)}
              className="px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 text-slate-800 border border-slate-300 font-malayalam font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-emerald-700" />
              <span>🤖 എഐ സഹായി</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              stopVideo();
              onClose();
            }}
            className="px-6 py-2.5 rounded-xl bg-[#075E54] hover:bg-emerald-800 text-white font-malayalam font-black text-xs sm:text-sm cursor-pointer shadow-xs transition-colors"
          >
            മനസ്സിലായി, തുടങ്ങാം ✓
          </button>
        </div>
      </div>
    </div>
  );
};
