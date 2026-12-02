import React, { useMemo, useState } from 'react';
import { Clock, Heart, Search, ShoppingCart, X } from 'lucide-react';
import { Recipe, RecipeCategory } from '../types/domain';

interface RecipesViewProps {
  recipes: Recipe[];
  favoriteRecipeIds: string[];
  onToggleFavorite: (recipeId: string) => Promise<void>;
  onAddToShoppingList: (recipes: Recipe[]) => Promise<void>;
}

const CATEGORY_TABS: { id: 'all' | RecipeCategory; label: string }[] = [
  { id: 'all', label: 'Todas (120)' },
  { id: RecipeCategory.CAFE, label: 'Café da Manhã (30)' },
  { id: RecipeCategory.ALMOCO, label: 'Almoço (30)' },
  { id: RecipeCategory.LANCHE, label: 'Lanche (30)' },
  { id: RecipeCategory.JANTAR, label: 'Jantar (30)' },
];

export const RecipeDetailModal: React.FC<{
  recipe: Recipe | null;
  isFavorite: boolean;
  onClose: () => void;
  onToggleFavorite: (id: string) => Promise<void>;
  onAddToShoppingList: (recipes: Recipe[]) => Promise<void>;
}> = ({ recipe, isFavorite, onClose, onToggleFavorite, onAddToShoppingList }) => {
  const [addedMsg, setAddedMsg] = useState(false);

  if (!recipe) return null;

  const handleAdd = async () => {
    await onAddToShoppingList([recipe]);
    setAddedMsg(true);
    setTimeout(() => setAddedMsg(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-modal-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[#465346] bg-[#141E16] shadow-2xl"
      >
        <div className="relative h-48 sm:h-56">
          <img
            src={recipe.image}
            alt={recipe.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141E16] via-[#141E16]/35 to-transparent" />
          <button
            type="button"
            aria-label="Fechar receita"
            onClick={onClose}
            className="absolute top-4 right-4 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-[#101310]/80 text-[#F5F5F0] hover:text-[#D6B87A]"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-4 left-5 right-5">
            <p className="text-xs font-semibold text-[#D6B87A]">
              Dia {recipe.dayNumber} · {recipe.prepTimeMinutes} min · {recipe.servings}
            </p>
            <h2 id="recipe-modal-title" className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F0] mt-0.5">
              {recipe.name}
            </h2>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(recipe.id)}
              className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ${
                isFavorite
                  ? 'border-[#D6B87A] bg-[#253328] text-[#D6B87A]'
                  : 'border-[#465346] bg-[#101310] text-[#F5F5F0] hover:border-[#D6B87A]'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[#D6B87A] text-[#D6B87A]' : ''}`} />
              {isFavorite ? 'Favoritada' : 'Favoritar'}
            </button>

            <button
              type="button"
              onClick={handleAdd}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#D6B87A] px-5 text-sm font-bold text-[#101310] hover:bg-[#C6A568] transition-colors"
            >
              <ShoppingCart className="w-4 h-4" />
              {addedMsg ? 'Adicionado à lista!' : 'Adicionar à lista de compras'}
            </button>
          </div>

          <section>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#D6B87A] mb-2">
              Ingredientes e quantidades culinárias
            </h3>
            <ul className="divide-y divide-[#465346]/40 rounded-xl border border-[#465346] bg-[#101310]">
              {recipe.ingredients.map((ing) => (
                <li key={`${ing.name}-${ing.quantity}`} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                  <span className="text-[#F5F5F0]">{ing.name}</span>
                  <span className="font-mono-num text-xs text-[#D6B87A] whitespace-nowrap">{ing.quantity}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#D6B87A] mb-2">
              Modo de preparo
            </h3>
            <ol className="space-y-2 text-sm text-[#BFC5BE] leading-relaxed">
              {recipe.steps.map((step, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="font-mono-num font-bold text-[#D6B87A]">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-xl border border-[#465346] bg-[#253328] p-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#D6B87A]">
              Estimativa nutricional aproximada
            </h3>
            <div className="grid grid-cols-4 gap-2 text-center font-mono-num tabular-nums">
              <div>
                <p className="text-[11px] text-[#BFC5BE]">Energia</p>
                <p className="text-sm font-bold text-[#F5F5F0]">{recipe.nutritionEstimate.caloriesApprox}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#BFC5BE]">Proteínas</p>
                <p className="text-sm font-bold text-[#F5F5F0]">{recipe.nutritionEstimate.proteinApprox}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#BFC5BE]">Carboidratos</p>
                <p className="text-sm font-bold text-[#F5F5F0]">{recipe.nutritionEstimate.carbsApprox}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#BFC5BE]">Gorduras</p>
                <p className="text-sm font-bold text-[#F5F5F0]">{recipe.nutritionEstimate.fatApprox}</p>
              </div>
            </div>
            <p className="text-[11px] text-[#BFC5BE]">{recipe.nutritionEstimate.sourceNote}</p>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3.5">
              <p className="font-semibold text-[#D6B87A] mb-1">Possíveis alergênicos</p>
              <p className="text-[#BFC5BE]">{recipe.allergens.join(', ')}</p>
            </div>
            <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3.5">
              <p className="font-semibold text-[#D6B87A] mb-1">Substituições econômicas</p>
              <p className="text-[#BFC5BE]">{recipe.economicSubstitutions.join(' ')}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const RecipesView: React.FC<RecipesViewProps> = ({
  recipes,
  favoriteRecipeIds,
  onToggleFavorite,
  onAddToShoppingList,
}) => {
  const [category, setCategory] = useState<'all' | RecipeCategory>('all');
  const [search, setSearch] = useState('');
  const [onlyEconomic, setOnlyEconomic] = useState(false);
  const [onlyQuick, setOnlyQuick] = useState(false);
  const [onlyHighProtein, setOnlyHighProtein] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [activeRecipe, setActiveRecipe] = useState<Recipe | null>(null);
  const [toast, setToast] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      if (category !== 'all' && r.category !== category) return false;
      if (onlyEconomic && !r.isEconomic) return false;
      if (onlyQuick && (!r.isQuick || r.prepTimeMinutes > 15)) return false;
      if (onlyHighProtein && !r.isHighProtein) return false;
      if (onlyFavorites && !favoriteRecipeIds.includes(r.id)) return false;
      if (q) {
        const matchName = r.name.toLowerCase().includes(q);
        const matchIng = r.ingredients.some((i) => i.name.toLowerCase().includes(q));
        if (!matchName && !matchIng) return false;
      }
      return true;
    });
  }, [recipes, category, onlyEconomic, onlyQuick, onlyHighProtein, onlyFavorites, favoriteRecipeIds, search]);

  const handleQuickAdd = async (recipe: Recipe) => {
    await onAddToShoppingList([recipe]);
    setToast(`Ingredientes de "${recipe.name}" adicionados à Lista de Compras.`);
    setTimeout(() => setToast(''), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#D6B87A]">
          Biblioteca Completa · {recipes.length} receitas naturais brasileiras
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
          120 RECEITAS NATURAIS
        </h1>
      </div>

      {/* Search & Filter Controls */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#BFC5BE] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou ingrediente (ex.: ovo, frango, mandioca, sardinha)..."
            aria-label="Pesquisar receitas por nome ou ingrediente"
            className="w-full min-h-[46px] rounded-xl border border-[#465346] bg-[#141E16] pl-10 pr-4 text-sm text-[#F5F5F0] placeholder-[#BFC5BE]/45 focus:border-[#D6B87A] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORY_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCategory(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                category === t.id
                  ? 'bg-[#D6B87A] text-[#101310]'
                  : 'border border-[#465346] bg-[#141E16] text-[#BFC5BE] hover:text-[#F5F5F0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: 'Econômicas', active: onlyEconomic, toggle: () => setOnlyEconomic((v) => !v) },
            { label: 'Rápidas (até 15 min)', active: onlyQuick, toggle: () => setOnlyQuick((v) => !v) },
            { label: 'Mais proteínas', active: onlyHighProtein, toggle: () => setOnlyHighProtein((v) => !v) },
            { label: 'Favoritas', active: onlyFavorites, toggle: () => setOnlyFavorites((v) => !v) },
          ].map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={f.toggle}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] transition-colors ${
                f.active
                  ? 'border border-[#D6B87A] bg-[#253328] text-[#D6B87A]'
                  : 'border border-[#465346]/70 bg-[#101310] text-[#BFC5BE] hover:border-[#D6B87A]/50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div role="status" className="rounded-xl border border-[#D6B87A]/40 bg-[#253328] px-4 py-2.5 text-xs font-medium text-[#D6B87A]">
          {toast}
        </div>
      )}

      <p className="text-xs text-[#BFC5BE] font-mono-num tabular-nums">
        Exibindo {filtered.length} de {recipes.length} receitas
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#465346] bg-[#141E16] p-8 text-center space-y-3">
          <p className="text-base font-semibold text-[#F5F5F0]">Nenhuma receita encontrada com esses filtros.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setSearch('');
              setOnlyEconomic(false);
              setOnlyQuick(false);
              setOnlyHighProtein(false);
              setOnlyFavorites(false);
            }}
            className="min-h-[42px] rounded-xl bg-[#D6B87A] px-5 text-xs font-bold text-[#101310]"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((recipe) => {
            const isFav = favoriteRecipeIds.includes(recipe.id);
            return (
              <article
                key={recipe.id}
                className="rounded-2xl border border-[#465346] bg-[#141E16] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-40">
                    <img
                      src={recipe.image}
                      alt={recipe.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#141E16] via-transparent to-transparent" />
                    <button
                      type="button"
                      aria-label={isFav ? `Remover ${recipe.name} dos favoritos` : `Favoritar ${recipe.name}`}
                      onClick={() => onToggleFavorite(recipe.id)}
                      className="absolute top-3 right-3 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full bg-[#101310]/80 hover:bg-[#253328]"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-[#D6B87A] text-[#D6B87A]' : 'text-[#F5F5F0]'}`} />
                    </button>
                  </div>

                  <div className="p-4 space-y-2">
                    <p className="text-[11px] text-[#D6B87A] font-medium">
                      Dia {recipe.dayNumber} · <Clock className="w-3 h-3 inline mr-0.5" />{recipe.prepTimeMinutes} min
                      {recipe.isEconomic ? ' · Econômica' : ''}
                      {recipe.isHighProtein ? ' · Rica em proteínas' : ''}
                    </p>
                    <h3 className="text-base font-semibold text-[#F5F5F0] leading-snug">{recipe.name}</h3>
                    <p className="text-xs text-[#BFC5BE] line-clamp-2">
                      {recipe.ingredients.map((i) => i.name).join(', ')}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveRecipe(recipe)}
                    className="min-h-[40px] flex-1 rounded-xl border border-[#465346] bg-[#253328] text-xs font-semibold text-[#F5F5F0] hover:border-[#D6B87A] transition-colors"
                  >
                    Ver receita
                  </button>
                  <button
                    type="button"
                    aria-label={`Adicionar ${recipe.name} à lista de compras`}
                    onClick={() => handleQuickAdd(recipe)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#D6B87A] text-[#101310] hover:bg-[#C6A568] transition-colors"
                  >
                    <ShoppingCart className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <RecipeDetailModal
        recipe={activeRecipe}
        isFavorite={activeRecipe ? favoriteRecipeIds.includes(activeRecipe.id) : false}
        onClose={() => setActiveRecipe(null)}
        onToggleFavorite={onToggleFavorite}
        onAddToShoppingList={onAddToShoppingList}
      />
    </div>
  );
};
