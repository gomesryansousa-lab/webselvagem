import React from 'react';
import { ExternalLink, ShieldAlert } from 'lucide-react';
import { AffiliateProduct } from '../types/domain';
import { apiFetch } from '../lib/apiClient';

interface EmporioListCardProps {
  product: AffiliateProduct;
  sourceContext?: string;
}

export const EmporioListCard: React.FC<EmporioListCardProps> = ({ product, sourceContext = 'emporio' }) => {
  const validUrl = product.affiliateUrl?.trim() || product.alternativeUrl?.trim() || '';
  const canOpenBuyLink = Boolean(validUrl) && !product.requiresRegulatoryCheck && product.active;

  const handleBuyClick = async () => {
    if (!canOpenBuyLink) return;
    try {
      await apiFetch('/api/emporio/click', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id, sourceContext }),
      });
    } catch {
      // Non-blocking click telemetry
    }
  };

  return (
    <article className="py-5 border-b border-[#465346]/60 last:border-b-0 flex flex-col sm:flex-row items-start sm:items-center gap-4">
      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden border border-[#465346]/80 bg-[#101310] shrink-0">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <p className="text-[11px] font-medium text-[#D6B87A]">
          {product.category} · {product.platform}
        </p>
        <h3 className="text-base sm:text-lg font-bold text-[#F5F5F0] leading-snug">{product.name}</h3>
        <p className="text-xs sm:text-sm text-[#BFC5BE] leading-relaxed">{product.description}</p>
        <p className="text-xs text-[#BFC5BE]/85">
          Embalagem recomendada: <span className="text-[#F5F5F0] font-medium">{product.packaging}</span>
        </p>
        {product.safetyNotes && (
          <p className="text-[11px] text-[#BFC5BE]/75 pt-0.5 flex items-start gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-[#D6B87A] shrink-0 mt-0.5" />
            <span>{product.safetyNotes}</span>
          </p>
        )}
      </div>

      <div className="w-full sm:w-auto sm:min-w-[190px] flex flex-col items-stretch sm:items-end justify-center shrink-0">
        {canOpenBuyLink ? (
          <a
            href={validUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={handleBuyClick}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#D6B87A] px-5 text-xs sm:text-sm font-bold tracking-wide text-[#101310] hover:bg-[#C6A568] transition-colors whitespace-nowrap"
          >
            ONDE COMPRAR
            <ExternalLink className="w-4 h-4" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#465346] bg-[#101310] px-4 text-xs font-medium text-[#BFC5BE]/60 cursor-not-allowed whitespace-nowrap"
          >
            {product.requiresRegulatoryCheck
              ? 'Verificação regulatória pendente'
              : 'Link indisponível no momento'}
          </button>
        )}
      </div>
    </article>
  );
};
