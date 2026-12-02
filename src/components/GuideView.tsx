import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ChevronLeft, Clock } from 'lucide-react';
import { GUIDE_CHAPTERS } from '../data/guideChapters';

interface GuideViewProps {
  completedLessons: string[];
  onToggleChapter: (chapterId: number, completed: boolean) => Promise<void>;
  onStartJourney: () => void;
}

export const GuideView: React.FC<GuideViewProps> = ({
  completedLessons,
  onToggleChapter,
  onStartJourney,
}) => {
  const [selectedId, setSelectedId] = useState<number>(1);
  const [saving, setSaving] = useState(false);

  const chapter = GUIDE_CHAPTERS.find((c) => c.id === selectedId) || GUIDE_CHAPTERS[0];
  const lessonKey = `guide_cap_${chapter.id}`;
  const isCompleted = completedLessons.includes(lessonKey);
  const completedCount = GUIDE_CHAPTERS.filter((c) => completedLessons.includes(`guide_cap_${c.id}`)).length;
  const pct = Math.round((completedCount / GUIDE_CHAPTERS.length) * 100);

  const handleComplete = async () => {
    setSaving(true);
    try {
      await onToggleChapter(chapter.id, !isCompleted);
      if (!isCompleted && chapter.id < 8) {
        setSelectedId(chapter.id + 1);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">
            Etapa 1 da Trilha · {completedCount}/8 capítulos concluídos ({pct}%)
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
            GUIA DEFINITIVO DIETA SELVAGEM
          </h1>
        </div>
        <button
          type="button"
          onClick={onStartJourney}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#D6B87A] bg-[#253328] px-4 text-xs sm:text-sm font-semibold text-[#D6B87A] hover:bg-[#D6B87A] hover:text-[#101310] transition-colors whitespace-nowrap shrink-0"
        >
          Ir para Jornada de 30 Dias
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="h-2 w-full rounded-full bg-[#141E16] overflow-hidden border border-[#465346]/50">
        <div className="h-full bg-[#D6B87A] transition-all" style={{ width: `${pct}%` }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chapter List */}
        <aside className="lg:col-span-4 space-y-2">
          {GUIDE_CHAPTERS.map((c) => {
            const done = completedLessons.includes(`guide_cap_${c.id}`);
            const active = c.id === chapter.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`w-full min-h-[56px] rounded-xl border p-3.5 text-left flex items-center justify-between gap-3 transition-colors ${
                  active
                    ? 'border-[#D6B87A] bg-[#253328]'
                    : 'border-[#465346]/70 bg-[#141E16] hover:border-[#D6B87A]/50'
                }`}
              >
                <div className="min-w-0">
                  <p className={`text-sm font-semibold truncate ${active ? 'text-[#D6B87A]' : 'text-[#F5F5F0]'}`}>
                    {c.title}
                  </p>
                  <p className="text-xs text-[#BFC5BE] mt-0.5 truncate">{c.readTimeMinutes} min de leitura</p>
                </div>
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 ${done ? 'text-[#D6B87A]' : 'text-[#465346]'}`}
                />
              </button>
            );
          })}
        </aside>

        {/* Active Chapter Content */}
        <article className="lg:col-span-8 rounded-2xl border border-[#465346] bg-[#141E16] overflow-hidden">
          <div className="relative h-48 sm:h-60">
            <img
              src={chapter.image}
              alt={chapter.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141E16] via-[#141E16]/50 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5">
              <div className="flex items-center gap-2 text-xs text-[#D6B87A]">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Capítulo {chapter.id} de 8</span>
                <span aria-hidden="true">·</span>
                <Clock className="w-3.5 h-3.5" />
                <span>{chapter.readTimeMinutes} min</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F0] mt-1">
                {chapter.title}
              </h2>
            </div>
          </div>

          <div className="p-5 sm:p-7 space-y-6">
            <p className="text-sm sm:text-base font-medium text-[#D6B87A]">{chapter.subtitle}</p>

            {chapter.sections.map((sec) => (
              <section key={sec.heading} className="space-y-2">
                <h3 className="text-lg font-semibold text-[#F5F5F0]">{sec.heading}</h3>
                <p className="text-sm sm:text-base text-[#BFC5BE] leading-relaxed">{sec.body}</p>
              </section>
            ))}

            <section className="rounded-xl border border-[#465346] bg-[#253328] p-4 sm:p-5 space-y-1.5">
              <h3 className="text-xs font-bold tracking-wider uppercase text-[#D6B87A]">
                Exemplo prático na rotina
              </h3>
              <p className="text-sm text-[#F5F5F0] leading-relaxed">{chapter.practicalExample}</p>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-[#F5F5F0]">Principais aprendizados</h3>
              <ul className="space-y-2 text-sm text-[#BFC5BE]">
                {chapter.keyTakeaways.map((k) => (
                  <li key={k} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#D6B87A] shrink-0 mt-0.5" />
                    <span>{k}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="pt-4 border-t border-[#465346]/60 text-xs text-[#BFC5BE]/80 space-y-1">
              <p className="font-semibold text-[#BFC5BE]">Fontes e referências educativas:</p>
              {chapter.references.map((ref) => (
                <p key={ref}>• {ref}</p>
              ))}
            </section>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              {chapter.id > 1 ? (
                <button
                  type="button"
                  onClick={() => setSelectedId(chapter.id - 1)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#465346] px-4 text-sm text-[#BFC5BE] hover:text-[#F5F5F0]"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Capítulo anterior
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                disabled={saving}
                onClick={handleComplete}
                className={`min-h-[46px] inline-flex items-center gap-2 rounded-xl px-6 text-sm font-bold transition-colors ${
                  isCompleted
                    ? 'border border-[#D6B87A] bg-[#253328] text-[#D6B87A]'
                    : 'bg-[#D6B87A] text-[#101310] hover:bg-[#C6A568]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {isCompleted ? 'Capítulo concluído (desmarcar)' : 'Concluir capítulo'}
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};
