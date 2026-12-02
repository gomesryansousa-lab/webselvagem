import React, { useState } from 'react';
import { LifeBuoy, Send, X, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';

interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultEmail?: string;
  defaultName?: string;
}

export const SupportModal: React.FC<SupportModalProps> = ({
  isOpen,
  onClose,
  defaultEmail = '',
  defaultName = '',
}) => {
  const [email, setEmail] = useState(defaultEmail);
  const [name, setName] = useState(defaultName);
  const [subject, setSubject] = useState('Dúvida sobre acesso / compra');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sentTicketId, setSentTicketId] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; ticketId: string }>('/api/support', {
        method: 'POST',
        body: JSON.stringify({ email, name, subject, message }),
      });
      setSentTicketId(res.ticketId);
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar sua mensagem.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="support-modal-title"
        className="w-full max-w-md rounded-2xl border border-[#465346] bg-[#141E16] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#465346]/60 pb-4">
          <div className="flex items-center gap-2.5">
            <LifeBuoy className="w-5 h-5 text-[#D6B87A]" />
            <h2 id="support-modal-title" className="font-display text-2xl font-bold tracking-wide text-[#F5F5F0]">
              SUPORTE DIETA SELVAGEM
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fechar janela de suporte"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#BFC5BE] hover:text-[#F5F5F0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {sentTicketId ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-[#D6B87A] mx-auto" />
            <h3 className="text-lg font-semibold text-[#F5F5F0]">Solicitação registrada</h3>
            <p className="text-sm text-[#BFC5BE]">
              Protocolo <span className="font-mono-num text-[#D6B87A]">{sentTicketId}</span>. Nossa equipe responderá para o e-mail informado.
            </p>
            <button
              type="button"
              onClick={() => {
                setSentTicketId('');
                onClose();
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#D6B87A] text-[#101310] font-semibold text-sm hover:bg-[#C6A568]"
            >
              Fechar
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="sup-email" className="block text-xs font-medium text-[#BFC5BE] mb-1.5">
                E-mail utilizado na compra
              </label>
              <input
                id="sup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full min-h-[44px] rounded-xl border border-[#465346] bg-[#101310] px-3.5 text-sm text-[#F5F5F0] placeholder-[#BFC5BE]/40 focus:border-[#D6B87A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sup-name" className="block text-xs font-medium text-[#BFC5BE] mb-1.5">
                Seu nome
              </label>
              <input
                id="sup-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome completo"
                className="w-full min-h-[44px] rounded-xl border border-[#465346] bg-[#101310] px-3.5 text-sm text-[#F5F5F0] placeholder-[#BFC5BE]/40 focus:border-[#D6B87A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sup-subject" className="block text-xs font-medium text-[#BFC5BE] mb-1.5">
                Assunto
              </label>
              <select
                id="sup-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#465346] bg-[#101310] px-3.5 text-sm text-[#F5F5F0] focus:border-[#D6B87A] focus:outline-none"
              >
                <option>Dúvida sobre acesso / compra</option>
                <option>Não recebi meu código de acesso</option>
                <option>Alterar e-mail cadastrado na compra</option>
                <option>Suporte técnico ou plano</option>
              </select>
            </div>

            <div>
              <label htmlFor="sup-msg" className="block text-xs font-medium text-[#BFC5BE] mb-1.5">
                Como podemos ajudar?
              </label>
              <textarea
                id="sup-msg"
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Descreva seu caso ou informe o número do pedido Cakto..."
                className="w-full rounded-xl border border-[#465346] bg-[#101310] p-3 text-sm text-[#F5F5F0] placeholder-[#BFC5BE]/40 focus:border-[#D6B87A] focus:outline-none"
              />
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#D6B87A] text-[#101310] font-semibold text-sm hover:bg-[#C6A568] disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" />
              {loading ? 'Enviando...' : 'Enviar para o suporte'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
