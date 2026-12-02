import { useCallback, useEffect, useState } from 'react';
import {
  DailyProgressRecord,
  GuideChapter,
  JourneyDay,
  ProductConfig,
  Recipe,
  ShoppingListItem,
  UserProfile,
} from './types/domain';
import { apiFetch, setInMemoryToken } from './lib/apiClient';
import { aggregateRecipesToShoppingList } from './lib/domainRules';
import { AuthScreen } from './components/AuthScreen';
import { OnboardingFlow } from './components/OnboardingFlow';
import { AppRouteTab, DashboardView } from './components/DashboardView';
import { GuideView } from './components/GuideView';
import { JourneyView } from './components/JourneyView';
import { RecipeDetailModal, RecipesView } from './components/RecipesView';
import { ShoppingListView } from './components/ShoppingListView';
import { HydrationView } from './components/HydrationView';
import { ModulesHubView, ModuleSubView } from './components/ModulesHubView';
import { MentorAIView } from './components/MentorAIView';
import { ProfileView } from './components/ProfileView';
import { PublicEmporioView } from './components/PublicEmporioView';
import { AdminView } from './components/AdminView';
import { AppShell } from './components/AppShell';

interface CoreContentResponse {
  guideChapters: GuideChapter[];
  journeyDays: JourneyDay[];
  recipes: Recipe[];
  completedLessons: string[];
  dailyProgress: DailyProgressRecord[];
  favoriteRecipeIds: string[];
  achievements: { achievement_id: string; unlocked_at: string }[];
  catalog: ProductConfig[];
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [booting, setBooting] = useState(true);
  const [publicMode, setPublicMode] = useState<'none' | 'emporio' | 'admin'>(() => {
    const p = window.location.pathname;
    if (p.startsWith('/emporio')) return 'emporio';
    if (p.startsWith('/admin') || window.location.hash.includes('admin')) return 'admin';
    return 'none';
  });

  const [activeTab, setActiveTab] = useState<AppRouteTab>('inicio');
  const [journeySelectedDay, setJourneySelectedDay] = useState<number | undefined>(undefined);
  const [moduleSub, setModuleSub] = useState<ModuleSubView>('hub');

  // App Content & User Data State
  const [coreData, setCoreData] = useState<CoreContentResponse | null>(null);
  const [shoppingListId, setShoppingListId] = useState<string | undefined>(undefined);
  const [shoppingItems, setShoppingItems] = useState<ShoppingListItem[]>([]);
  const [savedLists, setSavedLists] = useState<{ id: string; title: string; items: ShoppingListItem[]; createdAt: string }[]>([]);
  const [waterLogsToday, setWaterLogsToday] = useState<{ id: string; amount_ml: number; created_at: string }[]>([]);
  const [waterHistory, setWaterHistory] = useState<{ logged_date: string; total_ml: number }[]>([]);
  const [modalRecipe, setModalRecipe] = useState<Recipe | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    const [core, listsRes, waterRes] = await Promise.all([
      apiFetch<CoreContentResponse>('/api/content/core'),
      apiFetch<{ lists: { id: string; title: string; isActive: boolean; items: ShoppingListItem[]; createdAt: string }[] }>(
        '/api/shopping-lists'
      ),
      apiFetch<{ logsToday: { id: string; amount_ml: number; created_at: string }[]; history: { logged_date: string; total_ml: number }[] }>(
        '/api/water'
      ),
    ]);
    setCoreData(core);
    setSavedLists(listsRes.lists);
    const activeList = listsRes.lists.find((l) => l.isActive) || listsRes.lists[0];
    if (activeList) {
      setShoppingListId(activeList.id);
      setShoppingItems(activeList.items);
    } else {
      setShoppingListId(undefined);
      setShoppingItems([]);
    }
    setWaterLogsToday(waterRes.logsToday);
    setWaterHistory(waterRes.history);
  }, []);

  // Restore session on app load (or autostart demo if explicitly requested via ?autostart=1)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    apiFetch<{ authenticated: boolean; user: UserProfile | null }>('/api/auth/session')
      .then(async (res) => {
        if (res.authenticated && res.user) {
          setUser(res.user);
        } else if (autostart) {
          const demo = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/demo', { method: 'POST' });
          setInMemoryToken(demo.token);
          setUser(demo.user);
        }
      })
      .catch(() => {
        // Fall back to auth screen
      })
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    if (user && user.onboardingCompleted && publicMode === 'none') {
      loadWorkspaceData().catch(() => {});
    }
  }, [user, publicMode, loadWorkspaceData]);

  const handleAuthenticated = (authedUser: UserProfile) => {
    setUser(authedUser);
    setPublicMode('none');
    setActiveTab(authedUser.onboardingCompleted ? 'inicio' : 'guia');
  };

  const handleOnboardingComplete = (updatedUser: UserProfile) => {
    setUser(updatedUser);
    // First-time user goes straight to Guia Definitivo after onboarding
    setActiveTab('guia');
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network errors
    }
    setInMemoryToken(null);
    setUser(null);
    setCoreData(null);
    setActiveTab('inicio');
  };

  const handleNavigate = (tab: AppRouteTab, options?: { day?: number; moduleSub?: string }) => {
    if (tab === 'admin') {
      setPublicMode('admin');
      return;
    }
    if (options?.day) setJourneySelectedDay(options.day);
    if (tab === 'modulos') {
      setModuleSub((options?.moduleSub as ModuleSubView) || 'hub');
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickAddWater = async (ml: number) => {
    await apiFetch('/api/water', {
      method: 'POST',
      body: JSON.stringify({ amountMl: ml }),
    });
    const waterRes = await apiFetch<{
      logsToday: { id: string; amount_ml: number; created_at: string }[];
      history: { logged_date: string; total_ml: number }[];
    }>('/api/water');
    setWaterLogsToday(waterRes.logsToday);
    setWaterHistory(waterRes.history);
  };

  const handleDeleteWaterLog = async (id: string) => {
    await apiFetch(`/api/water/${id}`, { method: 'DELETE' });
    const waterRes = await apiFetch<{
      logsToday: { id: string; amount_ml: number; created_at: string }[];
      history: { logged_date: string; total_ml: number }[];
    }>('/api/water');
    setWaterLogsToday(waterRes.logsToday);
    setWaterHistory(waterRes.history);
  };

  const handleToggleChapter = async (chapterId: number, completed: boolean) => {
    const lessonId = `guide_cap_${chapterId}`;
    await apiFetch('/api/progress/lesson', {
      method: 'POST',
      body: JSON.stringify({ lessonId, completed }),
    });
    setCoreData((prev) => {
      if (!prev) return prev;
      const next = completed
        ? Array.from(new Set([...prev.completedLessons, lessonId]))
        : prev.completedLessons.filter((l) => l !== lessonId);
      return { ...prev, completedLessons: next };
    });
  };

  const handleSaveDayProgress = async (payload: {
    day: number;
    completed: boolean;
    completedChecklist: string[];
    challengeCompleted: boolean;
    notes: string;
    skippedActivities: string[];
  }) => {
    const res = await apiFetch<{ ok: boolean; achievements: { achievement_id: string; unlocked_at: string }[] }>(
      '/api/progress/day',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    setCoreData((prev) => {
      if (!prev) return prev;
      const exists = prev.dailyProgress.some((d) => d.day === payload.day);
      const updatedList = exists
        ? prev.dailyProgress.map((d) => (d.day === payload.day ? { ...d, ...payload } : d))
        : [...prev.dailyProgress, payload];
      return {
        ...prev,
        dailyProgress: updatedList,
        achievements: res.achievements || prev.achievements,
      };
    });
  };

  const handleToggleFavorite = async (recipeId: string) => {
    const res = await apiFetch<{ favorited: boolean }>('/api/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify({ recipeId }),
    });
    setCoreData((prev) => {
      if (!prev) return prev;
      const next = res.favorited
        ? Array.from(new Set([...prev.favoriteRecipeIds, recipeId]))
        : prev.favoriteRecipeIds.filter((id) => id !== recipeId);
      return { ...prev, favoriteRecipeIds: next };
    });
  };

  const persistShoppingItems = async (nextItems: ShoppingListItem[], snapshotTitle?: string) => {
    setShoppingItems(nextItems);
    const res = await apiFetch<{ id: string }>('/api/shopping-lists/save', {
      method: 'POST',
      body: JSON.stringify({
        id: shoppingListId,
        title: snapshotTitle,
        items: nextItems,
        createNewSnapshot: Boolean(snapshotTitle) || !shoppingListId,
      }),
    });
    setShoppingListId(res.id);
    if (snapshotTitle) {
      const listsRes = await apiFetch<{
        lists: { id: string; title: string; isActive: boolean; items: ShoppingListItem[]; createdAt: string }[];
      }>('/api/shopping-lists');
      setSavedLists(listsRes.lists);
    }
  };

  const handleAddRecipesToShoppingList = async (recipesToAdd: Recipe[]) => {
    const merged = aggregateRecipesToShoppingList(recipesToAdd, shoppingItems);
    await persistShoppingItems(merged);
  };

  // Public routes
  if (publicMode === 'emporio') {
    return (
      <PublicEmporioView
        onBack={() => {
          window.history.replaceState({}, '', '/');
          setPublicMode('none');
        }}
      />
    );
  }

  if (publicMode === 'admin') {
    return (
      <AdminView
        currentUser={user}
        onAuthenticated={(adminUser) => {
          setUser(adminUser);
        }}
        onBack={() => {
          window.history.replaceState({}, '', '/');
          setPublicMode('none');
        }}
      />
    );
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-[#101310] flex flex-col items-center justify-center gap-3 text-[#D6B87A]">
        <p className="font-display text-3xl font-extrabold tracking-widest">DIETA SELVAGEM</p>
        <p className="text-xs text-[#BFC5BE]">Preparando sua jornada...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={handleAuthenticated}
        onOpenPublicEmporio={() => setPublicMode('emporio')}
        onOpenAdminLogin={() => setPublicMode('admin')}
      />
    );
  }

  if (!user.onboardingCompleted) {
    return <OnboardingFlow user={user} onComplete={handleOnboardingComplete} />;
  }

  const waterTodayMl = waterLogsToday.reduce((acc, l) => acc + l.amount_ml, 0);
  const completedDaysCount = coreData ? coreData.dailyProgress.filter((d) => d.completed).length : 0;
  const currentDayNum = Math.min(30, completedDaysCount + 1);

  return (
    <AppShell
      user={user}
      activeTab={activeTab}
      isOnline={isOnline}
      onSelectTab={(tab) => handleNavigate(tab)}
      onExitDemoOrLogout={handleLogout}
    >
      {!coreData ? (
        <div className="py-20 text-center text-sm text-[#BFC5BE]">Carregando sua trilha e receitas...</div>
      ) : (
        <>
          {activeTab === 'inicio' && (
            <DashboardView
              user={user}
              journeyDays={coreData.journeyDays}
              recipes={coreData.recipes}
              dailyProgress={coreData.dailyProgress}
              completedLessons={coreData.completedLessons}
              waterTodayMl={waterTodayMl}
              unlockedAchievements={coreData.achievements}
              onNavigate={handleNavigate}
              onQuickAddWater={handleQuickAddWater}
            />
          )}

          {activeTab === 'guia' && (
            <GuideView
              completedLessons={coreData.completedLessons}
              onToggleChapter={handleToggleChapter}
              onStartJourney={() => handleNavigate('jornada', { day: currentDayNum })}
            />
          )}

          {activeTab === 'jornada' && (
            <JourneyView
              user={user}
              journeyDays={coreData.journeyDays}
              recipes={coreData.recipes}
              dailyProgress={coreData.dailyProgress}
              favoriteRecipeIds={coreData.favoriteRecipeIds}
              waterTodayMl={waterTodayMl}
              initialDay={journeySelectedDay}
              onSaveDayProgress={handleSaveDayProgress}
              onQuickAddWater={handleQuickAddWater}
              onAddRecipesToShoppingList={handleAddRecipesToShoppingList}
              onToggleFavorite={handleToggleFavorite}
              onOpenRecipeModal={(r) => setModalRecipe(r)}
              onOpenModuleSub={(sub) => handleNavigate('modulos', { moduleSub: sub })}
            />
          )}

          {activeTab === 'receitas' && (
            <RecipesView
              recipes={coreData.recipes}
              favoriteRecipeIds={coreData.favoriteRecipeIds}
              onToggleFavorite={handleToggleFavorite}
              onAddToShoppingList={handleAddRecipesToShoppingList}
            />
          )}

          {activeTab === 'compras' && (
            <ShoppingListView
              items={shoppingItems}
              savedLists={savedLists}
              recipes={coreData.recipes}
              onUpdateItems={(next) => persistShoppingItems(next)}
              onSaveSnapshot={(title) => persistShoppingItems(shoppingItems, title)}
              onLoadList={(items) => persistShoppingItems(items)}
              onAddRecipes={handleAddRecipesToShoppingList}
            />
          )}

          {activeTab === 'hidratacao' && (
            <HydrationView
              user={user}
              logsToday={waterLogsToday}
              history={waterHistory}
              onAddWater={handleQuickAddWater}
              onDeleteLog={handleDeleteWaterLog}
              onUpdateGoal={async (goalMl) => {
                const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
                  method: 'PATCH',
                  body: JSON.stringify({ dailyWaterGoalMl: goalMl }),
                });
                setUser(res.user);
              }}
              onToggleNotifications={async (enabled) => {
                const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
                  method: 'PATCH',
                  body: JSON.stringify({ notificationsEnabled: enabled }),
                });
                setUser(res.user);
              }}
            />
          )}

          {activeTab === 'modulos' && (
            <ModulesHubView
              user={user}
              catalog={coreData.catalog}
              initialSub={moduleSub}
              completedLessons={coreData.completedLessons}
              completedDaysCount={completedDaysCount}
              onNavigateTab={(t) => handleNavigate(t)}
            />
          )}

          {activeTab === 'mentor' && (
            <MentorAIView
              user={user}
              currentDayNumber={currentDayNum}
              onUserUpdated={setUser}
            />
          )}

          {activeTab === 'perfil' && (
            <ProfileView
              user={user}
              completedDaysCount={completedDaysCount}
              unlockedAchievements={coreData.achievements}
              onUserUpdated={setUser}
              onLogout={handleLogout}
              onOpenAdmin={() => setPublicMode('admin')}
            />
          )}

          <RecipeDetailModal
            recipe={modalRecipe}
            isFavorite={modalRecipe ? coreData.favoriteRecipeIds.includes(modalRecipe.id) : false}
            onClose={() => setModalRecipe(null)}
            onToggleFavorite={handleToggleFavorite}
            onAddToShoppingList={handleAddRecipesToShoppingList}
          />
        </>
      )}
    </AppShell>
  );
}
