import React, { useState } from 'react';
import { Check, Plus, Save, Share2, ShoppingCart, Trash2 } from 'lucide-react';
import { classifyIngredientCategory } from '../lib/domainRules';
import { Recipe, ShoppingCategory, ShoppingListItem } from '../types/domain';

interface ShoppingListViewProps {
  items: ShoppingListItem[];
  savedLists: { id: string; title: string; items: ShoppingListItem[]; createdAt: string }[];
  recipes: Recipe[];
  onUpdateItems: (nextItems: ShoppingListItem[]) => Promise<void>;
  onSaveSnapshot: (title: string) => Promise<void>;
  onLoadList: (items: ShoppingListItem[]) => Promise<void>;
  onAddRecipes: (recipesToAdd: Recipe[]) => Promise<void>;
}

const ORDERED_CATEGORIES = Object.values(ShoppingCategory);

export const ShoppingListView: React.FC<ShoppingListViewProps> = ({
  items,
  savedLists,
  recipes,
  onUpdateItems,
  onSaveSnapshot,
  onLoadList,
  onAddRecipes,
}) => {
  const [newItemName, setNewItemName] = useState('');
  const [newItemQty, setNewItemQty] = useState('1 unidade');
  const [newItemCat, setNewItemCat] = useState<ShoppingCategory | 'auto'>('auto');
  const [snapshotTitle, setSnapshotTitle] = useState('');
  const [feedback, setFeedback] = useState('');

  const handleToggleCheck = (id: string) => {
    onUpdateItems(items.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)));
  };

  const handleQtyChange = (id: string, qty: string) => {
    onUpdateItems(items.map((i) => (i.id === id ? { ...i, quantity: qty } : i)));
  };

  const handleRemove = (id: string) => {
    onUpdateItems(items.filter((i) => i.id !== id));
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    const category = newItemCat === 'auto' ? classifyIngredientCategory(newItemName) : newItemCat;
    const newItem: ShoppingListItem = {
      id: `custom_${Date.now()}`,
      name: newItemName.trim(),
      quantity: newItemQty.trim() || 'A gosto',
      category,
      checked: false,
    };
    await onUpdateItems([newItem, ...items]);
    setNewItemName('');
    setNewItemQty('1 unidade');
  };

  const handleAddNextWeek = async () => {
    const first3Days = recipes.filter((r) => r.dayNumber <= 3);
    await onAddRecipes(first3Days);
    setFeedback('Ingredientes básicos dos Dias 1 a 3 combinados à sua lista.');
    setTimeout(() => setFeedback(''), 3000);
  };

  const handleShare = async () => {
    const text = ORDERED_CATEGORIES.map((cat) => {
      const catItems = items.filter((i) => i.category === cat);
      if (catItems.length === 0) return null;
      return `${cat}:\n${catItems.map((i) => `- [${i.checked ? 'x' : ' '}] ${i.name} (${i.quantity})`).join('\n')}`;
    })
      .filter(Boolean)
      .join('\n\n');

    if (!text) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Lista de Compras — Dieta Selvagem', text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(text);
    setFeedback('Lista copiada para a área de transferência!');
    setTimeout(() => setFeedback(''), 3000);
  };

  const handleSaveSnapshot = async () => {
    await onSaveSnapshot(snapshotTitle.trim() || `Lista ${new Date().toLocaleDateString('pt-BR')}`);
    setSnapshotTitle('');
    setFeedback('Lista salva no histórico.');
    setTimeout(() => setFeedback(''), 3000);
  };

  const checkedCount = items.filter((i) => i.checked).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">
            Lista de Compras Inteligente · {checkedCount}/{items.length} marcados
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
            LISTA DE SUPERMERCADO
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleAddNextWeek}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#465346] bg-[#253328] px-3.5 text-xs font-semibold text-[#D6B87A] hover:border-[#D6B87A]"
          >
            <ShoppingCart className="w-4 h-4" />
            Combinar Dias 1-3
          </button>
          <button
            type="button"
            onClick={handleShare}
            disabled={items.length === 0}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#D6B87A] px-4 text-xs font-bold text-[#101310] hover:bg-[#C6A568] disabled:opacity-50"
          >
            <Share2 className="w-4 h-4" />
            Compartilhar lista
          </button>
        </div>
      </div>

      {feedback && (
        <div role="status" className="rounded-xl border border-[#D6B87A]/40 bg-[#253328] px-4 py-2.5 text-xs font-medium text-[#D6B87A]">
          {feedback}
        </div>
      )}

      {/* Add Custom Ingredient */}
      <form onSubmit={handleAddCustom} className="rounded-2xl border border-[#465346] bg-[#141E16] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5">
          <label htmlFor="sl-name" className="block text-[11px] text-[#BFC5BE] mb-1">Ingrediente</label>
          <input
            id="sl-name"
            type="text"
            value={newItemName}
            onChange={(e) => setNewItemName(e.target.value)}
            placeholder="Ex.: Ovos caipiras, batata-doce..."
            className="w-full min-h-[42px] rounded-xl border border-[#465346] bg-[#101310] px-3 text-sm text-[#F5F5F0]"
          />
        </div>
        <div className="sm:col-span-3">
          <label htmlFor="sl-qty" className="block text-[11px] text-[#BFC5BE] mb-1">Quantidade</label>
          <input
            id="sl-qty"
            type="text"
            value={newItemQty}
            onChange={(e) => setNewItemQty(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#465346] bg-[#101310] px-3 text-sm text-[#F5F5F0]"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="sl-cat" className="block text-[11px] text-[#BFC5BE] mb-1">Categoria</label>
          <select
            id="sl-cat"
            value={newItemCat}
            onChange={(e) => setNewItemCat(e.target.value as ShoppingCategory | 'auto')}
            className="w-full min-h-[42px] rounded-xl border border-[#465346] bg-[#101310] px-2 text-xs text-[#F5F5F0]"
          >
            <option value="auto">Automática</option>
            {ORDERED_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2 flex items-end">
          <button
            type="submit"
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D6B87A] text-xs font-bold text-[#101310] hover:bg-[#C6A568]"
          >
            <Plus className="w-4 h-4" />
            Adicionar
          </button>
        </div>
      </form>

      {/* Categorized Items */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#465346] bg-[#141E16] p-8 text-center space-y-3">
          <ShoppingCart className="w-10 h-10 text-[#D6B87A]/60 mx-auto" />
          <p className="text-base font-semibold text-[#F5F5F0]">Sua lista está vazia no momento</p>
          <p className="text-xs text-[#BFC5BE] max-w-md mx-auto">
            Adicione ingredientes diretamente nas receitas da Jornada ou clique em "Combinar Dias 1-3" para começar com itens acessíveis de supermercado. Nenhum suplemento é inserido automaticamente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ORDERED_CATEGORIES.map((cat) => {
            const catItems = items.filter((i) => i.category === cat);
            if (catItems.length === 0) return null;
            return (
              <section key={cat} className="rounded-2xl border border-[#465346] bg-[#141E16] p-4 space-y-2.5">
                <h2 className="text-sm font-bold text-[#D6B87A] border-b border-[#465346]/50 pb-2">
                  {cat} ({catItems.length})
                </h2>
                <div className="space-y-2">
                  {catItems.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-2 text-sm">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          aria-label={item.checked ? `Desmarcar ${item.name}` : `Marcar ${item.name} como comprado`}
                          onClick={() => handleToggleCheck(item.id)}
                          className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 ${
                            item.checked ? 'border-[#D6B87A] bg-[#D6B87A] text-[#101310]' : 'border-[#465346] bg-[#101310]'
                          }`}
                        >
                          {item.checked && <Check className="w-3.5 h-3.5" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className={`font-medium ${item.checked ? 'line-through text-[#BFC5BE]/50' : 'text-[#F5F5F0]'}`}>
                            {item.name}
                          </p>
                          {item.economicSwap && (
                            <p className="text-[11px] text-[#D6B87A]/80">Substituição econômica: {item.economicSwap}</p>
                          )}
                        </div>
                      </div>
                      <input
                        type="text"
                        aria-label={`Quantidade de ${item.name}`}
                        value={item.quantity}
                        onChange={(e) => handleQtyChange(item.id, e.target.value)}
                        className="w-28 rounded-lg border border-[#465346]/60 bg-[#101310] px-2 py-1 text-xs text-[#BFC5BE] font-mono-num"
                      />
                      <button
                        type="button"
                        aria-label={`Remover ${item.name}`}
                        onClick={() => handleRemove(item.id)}
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#BFC5BE]/60 hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Save Snapshot & Previous Lists */}
      <section className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 space-y-4">
        <h3 className="text-sm font-bold text-[#F5F5F0]">Salvar e consultar listas anteriores</h3>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={snapshotTitle}
            onChange={(e) => setSnapshotTitle(e.target.value)}
            placeholder="Nome da lista (ex.: Compra Semana 2)"
            className="flex-1 min-h-[42px] rounded-xl border border-[#465346] bg-[#101310] px-3.5 text-sm text-[#F5F5F0]"
          />
          <button
            type="button"
            disabled={items.length === 0}
            onClick={handleSaveSnapshot}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D6B87A] bg-[#253328] px-4 text-xs font-semibold text-[#D6B87A] hover:bg-[#D6B87A] hover:text-[#101310] disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            Salvar cópia da lista
          </button>
        </div>

        {savedLists.length > 0 && (
          <div className="divide-y divide-[#465346]/50">
            {savedLists.map((sl) => (
              <div key={sl.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#F5F5F0]">{sl.title}</p>
                  <p className="text-[#BFC5BE]">{sl.items.length} itens</p>
                </div>
                <button
                  type="button"
                  onClick={() => onLoadList(sl.items)}
                  className="min-h-[36px] rounded-lg border border-[#465346] px-3 text-[#D6B87A] hover:border-[#D6B87A]"
                >
                  Carregar
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
