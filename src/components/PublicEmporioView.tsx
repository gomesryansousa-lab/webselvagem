import React, { useEffect, useState } from 'react';
import { ArrowLeft, Store } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { AffiliateProduct } from '../types/domain';
import { EmporioListCard } from './EmporioListCard';

interface PublicEmporioViewProps {
  onBack: () => void;
}

export const PublicEmporioView: React.FC<PublicEmporioViewProps> = ({ onBack }) => {
  const [products, setProducts] = useState<AffiliateProduct[]>([]);
  const [disclosure, setDisclosure] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ products: AffiliateProduct[]; disclosure: string }>('/api/public/emporio')
      .then((res) => {
        setProducts(res.products);
        setDisclosure(res.disclosure);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#101310] text-[#F5F5F0] px-4 py-6 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-[#465346]/60 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-[#465346] bg-[#141E16] px-4 text-xs font-semibold text-[#D6B87A] hover:border-[#D6B87A]"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao início
          </button>
          <div className="flex items-center gap-2 text-xs text-[#D6B87A] font-semibold">
            <Store className="w-4 h-4" />
            <span>DIETA SELVAGEM · EMPÓRIO PÚBLICO</span>
          </div>
        </div>

        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#D6B87A]">EMPÓRIO SELVAGEM</h1>
          <p className="text-sm text-[#BFC5BE] mt-1">
            Sugestões opcionais de ingredientes naturais e suplementos revisados. Nenhuma compra adicional é necessária para seguir sua jornada alimentar.
          </p>
          {disclosure && (
            <p className="mt-3 rounded-xl border border-[#465346] bg-[#141E16] p-3.5 text-xs text-[#BFC5BE] leading-relaxed">
              {disclosure}
            </p>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-[#BFC5BE]">Carregando curadoria do Empório...</p>
        ) : (
          <div className="rounded-2xl border border-[#465346] bg-[#141E16] px-5 sm:px-6">
            {products.map((product) => (
              <EmporioListCard key={product.id} product={product} sourceContext="public_emporio" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
