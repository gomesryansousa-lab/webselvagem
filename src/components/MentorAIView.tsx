import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Camera,
  FileBarChart2,
  Lock,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { EntitlementKey, PlanTier, UserProfile } from '../types/domain';

interface ConversationItem {
  id: string;
  title: string;
  created_at: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  has_image?: number;
  created_at?: string;
}

interface WeeklyReportItem {
  id: string;
  weekNumber: number;
  summaryText: string;
  daysCompletedCount: number;
  averageWaterMl: number;
  createdAt: string;
}

interface MentorAIViewProps {
  user: UserProfile;
  currentDayNumber: number;
  onUserUpdated: (updated: UserProfile) => void;
}

async function compressImageFile(file: File): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1100;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Falha ao processar imagem'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ base64, mimeType: 'image/jpeg', previewUrl: dataUrl });
      };
      img.onerror = () => reject(new Error('Arquivo de imagem inválido'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo'));
    reader.readAsDataURL(file);
  });
}

export const MentorAIView: React.FC<MentorAIViewProps> = ({ user, currentDayNumber, onUserUpdated }) => {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reports, setReports] = useState<WeeklyReportItem[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [error, setError] = useState('');
  const [photoPayload, setPhotoPayload] = useState<{ base64: string; mimeType: string; previewUrl: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const canAnalyzePhoto = user.entitlements.includes(EntitlementKey.ANALISE_FOTOS_IA);
  const canWeeklyReport = user.entitlements.includes(EntitlementKey.RELATORIOS_SEMANAIS);

  const loadConversations = async () => {
    try {
      const res = await apiFetch<{ conversations: ConversationItem[]; reports: WeeklyReportItem[] }>('/api/ai/conversations');
      setConversations(res.conversations);
      setReports(res.reports);
    } catch {
      // Ignore silent load error
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    apiFetch<{ messages: ChatMessage[] }>(`/api/ai/conversations/${activeConvId}/messages`)
      .then((res) => setMessages(res.messages))
      .catch(() => {});
  }, [activeConvId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleAcceptConsent = async () => {
    const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        lgpdAiConsent: true,
        lgpdPhotoConsent: canAnalyzePhoto ? true : user.lgpdPhotoConsent,
      }),
    });
    onUserUpdated(res.user);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file);
      setPhotoPayload(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao preparar foto.');
    }
  };

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text && !photoPayload) return;
    setError('');
    setSending(true);

    const optimisticUserMsg: ChatMessage = {
      id: `tmp_${Date.now()}`,
      role: 'user',
      content: text || 'Analise esta foto da minha refeição.',
      has_image: photoPayload ? 1 : 0,
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    if (!promptOverride) setInput('');

    try {
      const res = await apiFetch<{
        ok: boolean;
        conversationId: string;
        reply: string;
        creditsRemaining: number;
      }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId,
          message: text,
          imageBase64: photoPayload?.base64,
          imageMimeType: photoPayload?.mimeType,
          currentDayNumber,
        }),
      });
      setActiveConvId(res.conversationId);
      setPhotoPayload(null);
      setMessages((prev) => [
        ...prev,
        {
          id: `ast_${Date.now()}`,
          role: 'assistant',
          content: res.reply,
        },
      ]);
      onUserUpdated({
        ...user,
        aiCreditsRemaining: res.creditsRemaining,
        aiCreditsUsed: Math.max(0, user.aiCreditsTotal - res.creditsRemaining),
      });
      loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível obter resposta agora.');
    } finally {
      setSending(false);
    }
  };

  const handleGenerateReport = async () => {
    setError('');
    setGeneratingReport(true);
    try {
      const res = await apiFetch<{ report: WeeklyReportItem }>('/api/ai/weekly-report', {
        method: 'POST',
      });
      setReports((prev) => [res.report, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar relatório semanal.');
    } finally {
      setGeneratingReport(false);
    }
  };

  const suggestedPrompts = [
    `Estou no Dia ${currentDayNumber}. Como organizar um almoço econômico e proteico hoje?`,
    'Quais substituições simples posso usar caso não encontre os ingredientes da receita?',
    'Como melhorar minha hidratação e qualidade do sono nesta semana?',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">
            Assistente Educativo · {user.plan === PlanTier.PLUS ? 'Plano Plus (Completo)' : 'Plano Essencial (Cortesia)'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
            MENTOR SELVAGEM IA
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-[#465346] bg-[#141E16] px-4 py-2 text-xs font-mono-num tabular-nums">
            <span className="text-[#BFC5BE]">Créditos: </span>
            <strong className="text-[#D6B87A]">
              {user.aiCreditsRemaining} / {user.aiCreditsTotal}
            </strong>
          </div>
          {canWeeklyReport && (
            <button
              type="button"
              disabled={generatingReport}
              onClick={handleGenerateReport}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#D6B87A] bg-[#253328] px-3.5 text-xs font-semibold text-[#D6B87A] hover:bg-[#D6B87A] hover:text-[#101310] transition-colors"
            >
              <FileBarChart2 className="w-4 h-4" />
              {generatingReport ? 'Gerando...' : 'Relatório Semanal'}
            </button>
          )}
        </div>
      </div>

      {!user.lgpdAiConsent && (
        <div className="rounded-2xl border border-[#D6B87A]/50 bg-[#253328] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#F5F5F0] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D6B87A]" />
              Consentimento LGPD necessário para conversar com o Mentor IA
            </p>
            <p className="text-xs text-[#BFC5BE]">
              Seus diálogos educativos são processados com base nos módulos liberados do seu plano e nunca são usados para diagnóstico médico ou venda de dados.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAcceptConsent}
            className="min-h-[44px] rounded-xl bg-[#D6B87A] px-5 text-xs font-bold text-[#101310] shrink-0"
          >
            Autorizar Mentor IA
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Conversation History + Weekly Reports */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[#465346] bg-[#141E16] p-4 space-y-3">
            <button
              type="button"
              onClick={() => {
                setActiveConvId(undefined);
                setMessages([]);
              }}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#D6B87A] text-xs font-bold text-[#101310] hover:bg-[#C6A568]"
            >
              <MessageSquarePlus className="w-4 h-4" />
              Nova conversa
            </button>

            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="text-xs text-[#BFC5BE] py-2 text-center">Suas conversas aparecerão aqui.</p>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveConvId(c.id)}
                    className={`w-full rounded-lg px-3 py-2 text-left text-xs truncate transition-colors ${
                      activeConvId === c.id
                        ? 'bg-[#253328] text-[#D6B87A] font-semibold'
                        : 'text-[#BFC5BE] hover:bg-[#101310]'
                    }`}
                  >
                    {c.title}
                  </button>
                ))
              )}
            </div>
          </div>

          {reports.length > 0 && (
            <div className="rounded-2xl border border-[#465346] bg-[#141E16] p-4 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#D6B87A]">
                Relatórios Semanais Registrados
              </h2>
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {reports.map((rep) => (
                  <div key={rep.id} className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3 text-xs space-y-1">
                    <p className="font-bold text-[#F5F5F0]">
                      Semana {rep.weekNumber} · {rep.daysCompletedCount} dias · {rep.averageWaterMl} ml/dia
                    </p>
                    <p className="text-[#BFC5BE] leading-relaxed">{rep.summaryText}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Main Chat Area */}
        <section className="lg:col-span-8 rounded-2xl border border-[#465346] bg-[#141E16] flex flex-col min-h-[520px] max-h-[75vh]">
          <div className="px-5 py-3.5 border-b border-[#465346]/60 flex items-center justify-between gap-2 text-xs text-[#BFC5BE]">
            <span className="inline-flex items-center gap-2 font-semibold text-[#F5F5F0]">
              <Bot className="w-4 h-4 text-[#D6B87A]" />
              Mentor Educativo Dieta Selvagem
            </span>
            <span>Orientação educativa · Sem prescrição médica</span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="py-6 space-y-5">
                <div className="text-center max-w-md mx-auto space-y-2">
                  <Sparkles className="w-8 h-8 text-[#D6B87A] mx-auto" />
                  <h2 className="font-display text-2xl font-bold text-[#F5F5F0]">Como posso ajudar sua rotina hoje?</h2>
                  <p className="text-xs text-[#BFC5BE]">
                    Pergunte sobre as receitas naturais, organização semanal, substituições econômicas ou hidratação.
                  </p>
                </div>

                <div className="space-y-2 max-w-lg mx-auto">
                  {suggestedPrompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      disabled={!user.lgpdAiConsent || user.aiCreditsRemaining <= 0}
                      onClick={() => handleSend(p)}
                      className="w-full rounded-xl border border-[#465346] bg-[#101310] px-4 py-3 text-left text-xs text-[#F5F5F0] hover:border-[#D6B87A] disabled:opacity-50 transition-colors"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#253328] border border-[#D6B87A]/40 text-[#F5F5F0]'
                        : 'bg-[#101310] border border-[#465346] text-[#BFC5BE]'
                    }`}
                  >
                    {Boolean(msg.has_image) && (
                      <p className="text-[11px] text-[#D6B87A] font-semibold mb-1">[Fotografia de refeição enviada]</p>
                    )}
                    {msg.content}
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {error && (
            <div role="alert" className="mx-5 mb-2 rounded-xl border border-red-500/40 bg-red-950/30 px-4 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          {photoPayload && (
            <div className="mx-5 mb-2 flex items-center gap-3 rounded-xl border border-[#D6B87A]/40 bg-[#101310] p-2">
              <img src={photoPayload.previewUrl} alt="Prévia da refeição" className="h-12 w-12 rounded-lg object-cover" />
              <span className="text-xs text-[#F5F5F0] flex-1">Foto pronta para análise educativa</span>
              <button
                type="button"
                aria-label="Remover foto"
                onClick={() => setPhotoPayload(null)}
                className="p-1.5 text-[#BFC5BE] hover:text-red-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="p-4 border-t border-[#465346]/60 space-y-2">
            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoSelect}
                className="hidden"
              />
              <button
                type="button"
                title={
                  canAnalyzePhoto
                    ? 'Enviar foto de refeição para análise educativa'
                    : 'Análise de fotos disponível no Plano Plus'
                }
                onClick={() => {
                  if (!canAnalyzePhoto) {
                    setError('A análise educativa por foto de refeição é exclusiva do Plano Plus.');
                    return;
                  }
                  fileInputRef.current?.click();
                }}
                className={`min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl border transition-colors ${
                  canAnalyzePhoto
                    ? 'border-[#465346] bg-[#101310] text-[#D6B87A] hover:border-[#D6B87A]'
                    : 'border-[#465346]/50 bg-[#101310] text-[#BFC5BE]/40'
                }`}
              >
                {canAnalyzePhoto ? <Camera className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
              </button>

              <textarea
                rows={1}
                value={input}
                disabled={!user.lgpdAiConsent || user.aiCreditsRemaining <= 0 || sending}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={
                  user.aiCreditsRemaining <= 0
                    ? 'Créditos de IA esgotados no plano atual.'
                    : 'Escreva sua dúvida sobre alimentação ou rotina...'
                }
                className="flex-1 min-h-[46px] max-h-28 rounded-xl border border-[#465346] bg-[#101310] px-3.5 py-2.5 text-sm text-[#F5F5F0] placeholder-[#BFC5BE]/45 focus:border-[#D6B87A] focus:outline-none resize-none"
              />

              <button
                type="button"
                disabled={sending || !user.lgpdAiConsent || user.aiCreditsRemaining <= 0 || (!input.trim() && !photoPayload)}
                onClick={() => handleSend()}
                aria-label="Enviar mensagem ao Mentor IA"
                className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl bg-[#D6B87A] text-[#101310] hover:bg-[#C6A568] disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
