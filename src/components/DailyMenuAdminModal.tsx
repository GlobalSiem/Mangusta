import {useEffect, useRef, useState, type FormEvent} from 'react';
import {
  Check,
  Copy,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CATEGORY_PLURALS,
  DEFAULT_FEE_PER_KM,
  DEFAULT_MENU_ITEMS,
  DEFAULT_PROTEINA_KG_PRICE,
  DEFAULT_QUENTINHA_PRICES,
  MAX_WEEKLY_SPECIALS_PER_DAY,
  WEEK_DAYS,
  formatBRL,
  formatBRLDecimal,
  parseBRLInput,
  sanitizeSpecialItemId,
  type FortalezaTimeInfo,
  type MenuCategory,
  type MenuItem,
  type WeeklySpecialEntry,
  type WeeklySpecialItem,
  type WeeklySpecialsSchedule,
} from '../data/menuData';
import type {
  AuthorizedUserInput,
  AuthorizedUserRecord,
  AuthorizedUserUpdateInput,
  DailyMenuMeta,
  DebugSettings,
  NewDailyItemInput,
} from '../hooks/useDailyMenu';
import {BOOTSTRAPPED_ADMIN_EMAIL} from '../lib/firebase';
import {CactusIcon} from './CaatingaLogoMark';

interface DailyMenuAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  timeInfo: FortalezaTimeInfo;
  userEmail: string | null;
  isAdmin: boolean;
  dailyMeta: DailyMenuMeta | null;
  allTodayItems: MenuItem[];
  displayTodayItems: MenuItem[];
  missingDefaultCount: number;
  weeklySpecials: WeeklySpecialsSchedule;
  saving: boolean;
  togglingItemId: string | null;
  adminError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onPublishSeed: (
    items?: MenuItem[],
    overrides?: Partial<
      Pick<
        DailyMenuMeta,
        | 'dailyNote'
        | 'feijoadaActive'
        | 'paneladaActive'
        | 'deliveryOpenHour'
        | 'deliveryFeePerKm'
        | 'priceQuentinhaP'
        | 'priceQuentinhaM'
        | 'priceQuentinhaG'
        | 'pricePorcaoEspecial'
        | 'priceProteinaKg'
        | 'isPublished'
      >
    >
  ) => Promise<void>;
  onCopyYesterday: () => Promise<boolean>;
  onUpdateMeta: (
    updates: Partial<
      Pick<
        DailyMenuMeta,
        | 'isPublished'
        | 'deliveryOpenHour'
        | 'deliveryFeePerKm'
        | 'priceQuentinhaP'
        | 'priceQuentinhaM'
        | 'priceQuentinhaG'
        | 'pricePorcaoEspecial'
        | 'priceProteinaKg'
        | 'dailyNote'
        | 'feijoadaActive'
        | 'paneladaActive'
      >
    >
  ) => Promise<void>;
  onToggleItem: (item: MenuItem) => Promise<void>;
  onUpdateItemPrice: (item: MenuItem, nextPrice: number) => Promise<void>;
  onUpdateItem: (item: MenuItem, updates: NewDailyItemInput) => Promise<void>;
  onAddItem: (input: NewDailyItemInput) => Promise<void>;
  onRemoveItem: (itemId: string) => Promise<void>;
  onSyncDefaults: () => Promise<void>;
  onSaveWeeklySpecials: (schedule: WeeklySpecialsSchedule) => Promise<void>;
  authorizedUsers: AuthorizedUserRecord[];
  onAddAuthorizedUser: (input: AuthorizedUserInput) => Promise<boolean>;
  onUpdateAuthorizedUser: (
    email: string,
    updates: AuthorizedUserUpdateInput
  ) => Promise<boolean>;
  onRemoveAuthorizedUser: (email: string) => Promise<boolean>;
  debugSettings: DebugSettings;
  onToggleDebugMode: (enableDebugMode: boolean) => Promise<boolean>;
}

const CATEGORIES: MenuCategory[] = ['proteinas', 'guarnicoes', 'saladas', 'bebidas', 'sobremesas'];

interface BRLCurrencyInputProps {
  id?: string;
  ariaLabel?: string;
  value: number;
  onChangeValue?: (nextValue: number) => void;
  onBlurSave?: (committedValue: number) => void | Promise<void>;
  prefix?: string;
  placeholder?: string;
  max?: number;
  wrapperClassName?: string;
  inputClassName?: string;
  title?: string;
}

function BRLCurrencyInput({
  id,
  ariaLabel,
  value,
  onChangeValue,
  onBlurSave,
  prefix = 'R$',
  placeholder = '0,00',
  max = 500,
  wrapperClassName = 'mt-1 flex min-h-[40px] w-full items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 focus-within:border-[#2D5A3C] focus-within:bg-white',
  inputClassName = 'w-full min-w-0 bg-transparent text-sm font-semibold text-[#231F1B] tabular-nums focus:outline-none',
  title,
}: BRLCurrencyInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() => formatBRLDecimal(value));

  useEffect(() => {
    if (!focused) {
      setDraft(formatBRLDecimal(value));
    }
  }, [value, focused]);

  return (
    <div title={title} className={wrapperClassName}>
      <span className="shrink-0 text-xs font-semibold text-[#5C5349]">{prefix}</span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={draft}
        onFocus={() => setFocused(true)}
        onChange={(e) => {
          const cleaned = e.target.value.replace(/[^0-9.,]/g, '');
          setDraft(cleaned);
          onChangeValue?.(parseBRLInput(cleaned, max));
        }}
        onBlur={() => {
          setFocused(false);
          const committed = parseBRLInput(draft, max);
          setDraft(formatBRLDecimal(committed));
          onChangeValue?.(committed);
          if (onBlurSave) {
            void onBlurSave(committed);
          }
        }}
        className={inputClassName}
      />
    </div>
  );
}

export function DailyMenuAdminModal({
  isOpen,
  onClose,
  timeInfo,
  userEmail,
  isAdmin,
  dailyMeta,
  allTodayItems,
  displayTodayItems,
  missingDefaultCount,
  weeklySpecials,
  saving,
  togglingItemId,
  adminError,
  onSignIn,
  onSignOut,
  onPublishSeed,
  onCopyYesterday,
  onUpdateMeta,
  onToggleItem,
  onUpdateItemPrice,
  onUpdateItem,
  onAddItem,
  onRemoveItem,
  onSyncDefaults,
  onSaveWeeklySpecials,
  authorizedUsers,
  onAddAuthorizedUser,
  onUpdateAuthorizedUser,
  onRemoveAuthorizedUser,
  debugSettings,
  onToggleDebugMode,
}: DailyMenuAdminModalProps) {
  const [activeFilter, setActiveFilter] = useState<'todos' | MenuCategory>('todos');
  const [newCategory, setNewCategory] = useState<MenuCategory>('proteinas');
  const [noteDraft, setNoteDraft] = useState(
    dailyMeta?.dailyNote ?? 'Cardápio do dia fresquinho preparado na hora.'
  );
  const [openHourDraft, setOpenHourDraft] = useState(dailyMeta?.deliveryOpenHour ?? 8);
  const [feePerKmDraft, setFeePerKmDraft] = useState(dailyMeta?.deliveryFeePerKm ?? DEFAULT_FEE_PER_KM);
  const [pricePDraft, setPricePDraft] = useState(
    dailyMeta?.priceQuentinhaP ?? DEFAULT_QUENTINHA_PRICES.P
  );
  const [priceMDraft, setPriceMDraft] = useState(
    dailyMeta?.priceQuentinhaM ?? DEFAULT_QUENTINHA_PRICES.M
  );
  const [priceGDraft, setPriceGDraft] = useState(
    dailyMeta?.priceQuentinhaG ?? DEFAULT_QUENTINHA_PRICES.G
  );
  const [priceEspecialDraft, setPriceEspecialDraft] = useState(
    dailyMeta?.pricePorcaoEspecial ?? DEFAULT_QUENTINHA_PRICES.especial
  );
  const [priceProteinaKgDraft, setPriceProteinaKgDraft] = useState(
    dailyMeta?.priceProteinaKg ?? DEFAULT_PROTEINA_KG_PRICE
  );
  const [newName, setNewName] = useState('');
  const [newPrep, setNewPrep] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const normalizeWeeklyScheduleForDraft = (
    schedule: WeeklySpecialsSchedule
  ): WeeklySpecialsSchedule => {
    const normalized = {} as WeeklySpecialsSchedule;
    WEEK_DAYS.forEach(({key}) => {
      const entry = schedule[key];
      const existingItems =
        Array.isArray(entry?.items) && entry.items.length > 0
          ? entry.items.slice(0, MAX_WEEKLY_SPECIALS_PER_DAY).map((it, idx) => ({
              id: sanitizeSpecialItemId(String(it?.id ?? ''), idx),
              name: String(it?.name ?? ''),
              description: String(it?.description ?? ''),
              active: Boolean(it?.active),
            }))
          : [
              {
                id: 'especial-1',
                name: String(entry?.name ?? ''),
                description: String(entry?.description ?? ''),
                active: Boolean(entry?.active),
              },
            ];
      normalized[key] = {
        name: String(entry?.name ?? ''),
        description: String(entry?.description ?? ''),
        active: Boolean(entry?.active),
        items: existingItems,
      };
    });
    return normalized;
  };

  const [weeklyDraft, setWeeklyDraft] = useState<WeeklySpecialsSchedule>(() =>
    normalizeWeeklyScheduleForDraft(weeklySpecials)
  );
  const [duplicatingFrom, setDuplicatingFrom] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<MenuCategory>('proteinas');
  const [editPrep, setEditPrep] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserPosition, setNewUserPosition] = useState('');
  const [newUserActive, setNewUserActive] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [editingUserEmail, setEditingUserEmail] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPosition, setEditUserPosition] = useState('');
  const [editUserActive, setEditUserActive] = useState(true);
  const [confirmDeleteUserEmail, setConfirmDeleteUserEmail] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configNotice, setConfigNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const addFormRef = useRef<HTMLFormElement>(null);
  const newNameInputRef = useRef<HTMLInputElement>(null);
  const itemsSectionRef = useRef<HTMLDivElement>(null);
  const specialsSectionRef = useRef<HTMLDivElement>(null);
  const configSectionRef = useRef<HTMLDivElement>(null);
  const usersSectionRef = useRef<HTMLDivElement>(null);

  const scrollToPanelSection = (el: HTMLElement | null) => {
    el?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  useEffect(() => {
    setWeeklyDraft(normalizeWeeklyScheduleForDraft(weeklySpecials));
  }, [weeklySpecials]);

  useEffect(() => {
    if (dailyMeta) {
      setNoteDraft(dailyMeta.dailyNote);
      setOpenHourDraft(dailyMeta.deliveryOpenHour);
      setFeePerKmDraft(dailyMeta.deliveryFeePerKm ?? DEFAULT_FEE_PER_KM);
      setPricePDraft(dailyMeta.priceQuentinhaP ?? DEFAULT_QUENTINHA_PRICES.P);
      setPriceMDraft(dailyMeta.priceQuentinhaM ?? DEFAULT_QUENTINHA_PRICES.M);
      setPriceGDraft(dailyMeta.priceQuentinhaG ?? DEFAULT_QUENTINHA_PRICES.G);
      setPriceEspecialDraft(dailyMeta.pricePorcaoEspecial ?? DEFAULT_QUENTINHA_PRICES.especial);
      setPriceProteinaKgDraft(dailyMeta.priceProteinaKg ?? DEFAULT_PROTEINA_KG_PRICE);
    }
  }, [dailyMeta]);

  useEffect(() => {
    if (activeFilter !== 'todos') {
      setNewCategory(activeFilter);
    }
  }, [activeFilter]);

  if (!isOpen) return null;

  const isSeededInFirestore = allTodayItems.length > 0;
  const availableCount = displayTodayItems.filter((item) => item.available).length;
  const unavailableCount = displayTodayItems.length - availableCount;

  const visibleCategories = activeFilter === 'todos' ? CATEGORIES : [activeFilter];

  const handleDuplicateItem = (item: MenuItem) => {
    setNewCategory(item.category);
    setNewName(`${item.name} (cópia)`);
    setNewPrep(item.preparation);
    setNewDesc(item.description);
    setNewPrice(typeof item.price === 'number' && item.price > 0 ? formatBRLDecimal(item.price) : '');
    setDuplicatingFrom(item.name);
    setFeedback(`Dados de "${item.name}" copiados para o formulário de cadastro acima.`);
    window.setTimeout(() => {
      addFormRef.current?.scrollIntoView({behavior: 'smooth', block: 'nearest'});
      newNameInputRef.current?.focus();
      newNameInputRef.current?.select();
    }, 60);
  };

  const handleStartEdit = (item: MenuItem) => {
    setEditingItemId(item.id);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditPrep(item.preparation);
    setEditDesc(item.description);
    setEditPrice(typeof item.price === 'number' && item.price > 0 ? formatBRLDecimal(item.price) : '');
    setFeedback(null);
  };

  const handleSaveEdit = async (item: MenuItem) => {
    if (editName.trim().length < 2) return;
    const parsedPrice = parseBRLInput(editPrice);
    await onUpdateItem(item, {
      name: editName,
      category: editCategory,
      preparation: editPrep,
      description: editDesc,
      price: parsedPrice,
    });
    setEditingItemId(null);
    setFeedback(`"${editName.trim()}" atualizado no cardápio.`);
  };

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) return;
    const parsedPrice = parseBRLInput(newPrice);
    await onAddItem({
      name: newName,
      category: newCategory,
      preparation: newPrep,
      description: newDesc,
      price: parsedPrice,
    });
    setNewName('');
    setNewPrep('');
    setNewDesc('');
    setNewPrice('');
    setDuplicatingFrom(null);
    setFeedback('Item adicionado ao cardápio de hoje.');
  };

  const handleAddUserSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newUserEmail.trim()) return;
    const addedEmail = newUserEmail.trim().toLowerCase();
    const ok = await onAddAuthorizedUser({
      email: addedEmail,
      name: newUserName,
      position: newUserPosition,
      active: newUserActive,
    });
    if (ok) {
      setNewUserEmail('');
      setNewUserName('');
      setNewUserPosition('');
      setNewUserActive(true);
      setFeedback(
        `Usuário ${addedEmail} cadastrado! Ele já pode entrar em Equipe com essa conta Google.`
      );
    }
  };

  const handleStartEditUser = (member: AuthorizedUserRecord) => {
    setEditingUserEmail(member.email);
    setEditUserName(member.name);
    setEditUserPosition(member.position);
    setEditUserActive(member.active);
    setConfirmDeleteUserEmail(null);
    setFeedback(null);
  };

  const handleSaveUserEdit = async (email: string) => {
    const ok = await onUpdateAuthorizedUser(email, {
      name: editUserName,
      position: editUserPosition,
      active: editUserActive,
    });
    if (ok) {
      setEditingUserEmail(null);
      setFeedback(`Dados de ${email} atualizados.`);
    }
  };

  const normalizedUserSearch = userSearch.trim().toLowerCase();
  const filteredAuthorizedUsers = authorizedUsers.filter((member) => {
    if (!normalizedUserSearch) return true;
    return (
      member.email.toLowerCase().includes(normalizedUserSearch) ||
      member.name.toLowerCase().includes(normalizedUserSearch) ||
      member.position.toLowerCase().includes(normalizedUserSearch)
    );
  });
  const activeUsersCount = 1 + authorizedUsers.filter((u) => u.active).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-menu-admin-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231F1B]/60 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#E4DDD0] bg-[#FBF9F4] shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#D4C3A3] bg-[#FAF5EA] px-6 py-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#9E4412] tabular-nums">
              <CactusIcon className="h-4 w-4 shrink-0" />
              <span>Cardápio do Dia · Fortaleza ({timeInfo.dateFormatted}, {timeInfo.timeFormatted})</span>
            </p>
            <h2 id="daily-menu-admin-title" className="mt-0.5 font-display text-2xl font-bold text-[#1C1712]">
              Controle de Disponibilidade e Cardápio
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel do cardápio diário"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4DDD0] text-[#5C5349] hover:text-[#231F1B] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {adminError && (
            <div role="alert" className="rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] p-3 text-sm text-[#991B1B]">
              {adminError}
            </div>
          )}

          {feedback && (
            <div className="rounded-lg border border-[#2D5A3C]/30 bg-[#2D5A3C]/10 p-3 text-sm text-[#21442D]">
              {feedback}
            </div>
          )}

          {!userEmail ? (
            <div className="rounded-xl border border-[#E4DDD0] bg-white p-6 text-center">
              <h3 className="font-display text-lg font-semibold text-[#231F1B]">
                Acesso da Equipe Mangusta
              </h3>
              <p className="mt-2 text-sm text-[#5C5349]">
                Entre com a conta Google autorizada do restaurante para ver o cardápio do dia e desabilitar os pratos conforme forem acabando.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#2D5A3C] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#21442D] cursor-pointer"
              >
                Entrar com Google
              </button>
            </div>
          ) : !isAdmin ? (
            <div className="rounded-xl border border-[#E4DDD0] bg-white p-6 text-center">
              <h3 className="font-display text-lg font-semibold text-[#231F1B]">
                Conta sem permissão de edição
              </h3>
              <p className="mt-2 text-sm text-[#5C5349]">
                Você entrou como <span className="font-semibold text-[#231F1B]">{userEmail}</span>, que não está cadastrada como administradora do cardápio.
              </p>
              <button
                type="button"
                onClick={onSignOut}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-5 py-2.5 text-sm font-semibold text-[#231F1B] hover:bg-[#F1ECE1] cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sair desta conta</span>
              </button>
            </div>
          ) : (
            <>
              {/* Account & Today's Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4DDD0] bg-white p-4">
                <div className="text-sm">
                  <p className="font-semibold text-[#231F1B]">
                    {dailyMeta?.isPublished
                      ? 'Cardápio de hoje ativo para os clientes'
                      : 'Cardápio base exibido · Clique em publicar ou desabilite itens abaixo'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5C5349] tabular-nums">
                    {availableCount} disponíveis · {unavailableCount} esgotados · {userEmail}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isSeededInFirestore && (
                    <>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          await onPublishSeed(DEFAULT_MENU_ITEMS, {
                            dailyNote: noteDraft,
                            deliveryOpenHour: openHourDraft,
                            deliveryFeePerKm: feePerKmDraft,
                            priceQuentinhaP: pricePDraft,
                            priceQuentinhaM: priceMDraft,
                            priceQuentinhaG: priceGDraft,
                            pricePorcaoEspecial: priceEspecialDraft,
                            priceProteinaKg: priceProteinaKgDraft,
                            isPublished: true,
                          });
                          setFeedback('Cardápio de hoje salvo e publicado.');
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2D5A3C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#21442D] disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Publicar Cardápio de Hoje</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          const ok = await onCopyYesterday();
                          if (ok) setFeedback('Cardápio de ontem copiado e publicado para hoje.');
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-4 py-2 text-xs font-semibold text-[#231F1B] hover:bg-[#F1ECE1] disabled:opacity-50 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copiar de Ontem</span>
                      </button>
                    </>
                  )}
                  {isSeededInFirestore && missingDefaultCount > 0 && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        await onSyncDefaults();
                        setFeedback(`${missingDefaultCount} novos itens adicionados ao cardápio de hoje.`);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2D5A3C] bg-[#2D5A3C]/10 px-3.5 py-2 text-xs font-semibold text-[#21442D] hover:bg-[#2D5A3C]/20 disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Incluir novos itens (+{missingDefaultCount})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E4DDD0] px-3 py-2 text-xs font-medium text-[#5C5349] hover:text-[#231F1B] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sair</span>
                  </button>
                </div>
              </div>

              {/* Quick Section Jump Links (all sections remain visible below) */}
              <nav
                aria-label="Atalhos das seções do painel da equipe"
                className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E4DDD0] bg-[#F1ECE1] p-1.5"
              >
                <button
                  type="button"
                  onClick={() => scrollToPanelSection(addFormRef.current)}
                  className="min-h-[36px] rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1712] shadow-xs hover:bg-[#FAF5EA] cursor-pointer whitespace-nowrap"
                >
                  Novo Prato
                </button>
                <button
                  type="button"
                  onClick={() => scrollToPanelSection(itemsSectionRef.current)}
                  className="min-h-[36px] rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1712] shadow-xs hover:bg-[#FAF5EA] cursor-pointer whitespace-nowrap"
                >
                  Itens do Dia ({displayTodayItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => scrollToPanelSection(specialsSectionRef.current)}
                  className="min-h-[36px] rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1712] shadow-xs hover:bg-[#FAF5EA] cursor-pointer whitespace-nowrap"
                >
                  Especial da Semana
                </button>
                <button
                  type="button"
                  onClick={() => scrollToPanelSection(configSectionRef.current)}
                  className="min-h-[36px] rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1712] shadow-xs hover:bg-[#FAF5EA] cursor-pointer whitespace-nowrap"
                >
                  Preços e Horários
                </button>
                <button
                  type="button"
                  onClick={() => scrollToPanelSection(usersSectionRef.current)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#244F33] shadow-xs hover:bg-[#FAF5EA] cursor-pointer whitespace-nowrap"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Usuários ({1 + authorizedUsers.length})</span>
                </button>
              </nav>

              {/* Add New Item Form (top-level visibility) */}
              <form
                ref={addFormRef}
                onSubmit={handleAddSubmit}
                className="rounded-xl border border-[#E4DDD0] bg-white p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#231F1B]">
                      Adicionar novo prato ou item do dia
                    </h3>
                    <p className="text-xs text-[#5C5349]">
                      Escolha a categoria e informe o nome para incluir imediatamente no cardápio.
                    </p>
                  </div>
                  <select
                    aria-label="Categoria do novo item"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as MenuCategory)}
                    className="min-h-[38px] rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-1.5 text-xs font-semibold text-[#231F1B] focus:border-[#2D5A3C] focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_PLURALS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                {duplicatingFrom && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2D5A3C]/30 bg-[#2D5A3C]/[0.06] px-3 py-2 text-xs text-[#21442D]">
                    <span>
                      Duplicando <strong>{duplicatingFrom}</strong> — ajuste o nome, preparo ou preço e clique em Adicionar.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDuplicatingFrom(null);
                        setNewName('');
                        setNewPrep('');
                        setNewDesc('');
                        setNewPrice('');
                      }}
                      className="font-semibold underline cursor-pointer"
                    >
                      Limpar campos
                    </button>
                  </div>
                )}
                <div className="mt-3 grid gap-3 sm:grid-cols-4">
                  <input
                    ref={newNameInputRef}
                    type="text"
                    required
                    maxLength={80}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nome (ex: Peixe frito)"
                    className="min-h-[40px] rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={100}
                    value={newPrep}
                    onChange={(e) => setNewPrep(e.target.value)}
                    placeholder="Preparo / opções"
                    className="min-h-[40px] rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={220}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Descrição curta (opcional)"
                    className="min-h-[40px] rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:bg-white focus:outline-none"
                  />
                  <div className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 focus-within:border-[#2D5A3C] focus-within:bg-white">
                    <span className="shrink-0 text-xs font-semibold text-[#5C5349]">
                      {newCategory === 'proteinas' ? 'R$/kg' : 'R$'}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={
                        newCategory === 'proteinas'
                          ? 'Valor em R$ por kg'
                          : 'Valor do item em R$'
                      }
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value.replace(/[^0-9.,]/g, ''))}
                      onBlur={() => {
                        if (newPrice.trim()) {
                          setNewPrice(formatBRLDecimal(parseBRLInput(newPrice)));
                        }
                      }}
                      placeholder={
                        newCategory === 'proteinas'
                          ? '0,00 (padrão)'
                          : newCategory === 'bebidas' || newCategory === 'sobremesas'
                            ? 'Ex: 7,00'
                            : '0,00 (incluso)'
                      }
                      className="w-full min-w-0 bg-transparent text-sm font-semibold text-[#231F1B] tabular-nums focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={saving || newName.trim().length < 2}
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2D5A3C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#21442D] disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Adicionar ao cardápio de hoje</span>
                </button>
              </form>

              {/* Quick Availability Checklist across all 5 categories */}
              <div ref={itemsSectionRef} className="rounded-xl border border-[#E4DDD0] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#231F1B]">
                      Itens do dia — toque para desabilitar o que acabou
                    </h3>
                    <p className="text-xs text-[#5C5349]">
                      Itens marcados como <strong>Esgotado</strong> saem imediatamente da lista de pedidos dos clientes.
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-1 rounded-lg bg-[#F1ECE1] p-1">
                  <button
                    type="button"
                    onClick={() => setActiveFilter('todos')}
                    className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      activeFilter === 'todos'
                        ? 'bg-white text-[#231F1B] shadow-xs'
                        : 'text-[#5C5349] hover:text-[#231F1B]'
                    }`}
                  >
                    Todos ({displayTodayItems.length})
                  </button>
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveFilter(cat)}
                      className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        activeFilter === cat
                          ? 'bg-white text-[#231F1B] shadow-xs'
                          : 'text-[#5C5349] hover:text-[#231F1B]'
                      }`}
                    >
                      {CATEGORY_PLURALS[cat]}
                    </button>
                  ))}
                </div>

                <div className="mt-5 space-y-6">
                  {visibleCategories.map((cat) => {
                    const catItems = displayTodayItems.filter((item) => item.category === cat);
                    return (
                      <div key={cat}>
                        <div className="flex items-center justify-between border-b border-[#D4C3A3] pb-2">
                          <h4 className="inline-flex items-center gap-1.5 font-display text-base font-bold text-[#1C1712]">
                            <CactusIcon className="h-4 w-4 shrink-0" />
                            <span>{CATEGORY_PLURALS[cat]}</span>
                          </h4>
                          <span className="text-sm font-medium text-[#4A4035] tabular-nums">
                            {catItems.filter((i) => i.available).length}/{catItems.length} disponíveis
                          </span>
                        </div>

                        <div className="divide-y divide-[#E4DDD0]">
                          {catItems.map((item) => {
                            const isEditingThis = editingItemId === item.id;
                            return (
                              <div key={item.id} className="py-3">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                  <div className="min-w-0">
                                    <p
                                      className={`flex items-center gap-1.5 text-base font-semibold ${
                                        item.available ? 'text-[#1C1712]' : 'text-[#5C5349] line-through'
                                      }`}
                                    >
                                      <CactusIcon className="h-4 w-4 shrink-0" />
                                      <span className="truncate">{item.name}</span>
                                    </p>
                                    {item.preparation && (
                                      <p className="mt-0.5 truncate text-sm text-[#4A4035]">{item.preparation}</p>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    {(item.category === 'bebidas' ||
                                      item.category === 'sobremesas' ||
                                      item.category === 'proteinas' ||
                                      (typeof item.price === 'number' && item.price > 0)) && (
                                      <BRLCurrencyInput
                                        prefix={item.category === 'proteinas' ? 'R$/kg' : 'R$'}
                                        title={
                                          item.category === 'proteinas'
                                            ? 'Valor por kg em R$ (0,00 usa o padrão por kg)'
                                            : 'Valor unitário em R$'
                                        }
                                        ariaLabel={
                                          item.category === 'proteinas'
                                            ? `Valor em reais por kg de ${item.name}`
                                            : `Valor em reais de ${item.name}`
                                        }
                                        value={item.price ?? 0}
                                        wrapperClassName="flex items-center gap-1 rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-2.5 py-1.5 focus-within:border-[#2D5A3C] focus-within:bg-white"
                                        inputClassName="w-16 bg-transparent text-sm font-semibold text-[#231F1B] tabular-nums focus:outline-none"
                                        onBlurSave={async (nextVal) => {
                                          if (nextVal !== (item.price ?? 0)) {
                                            try {
                                              await onUpdateItemPrice(item, nextVal);
                                              setFeedback(
                                                item.category === 'proteinas'
                                                  ? nextVal > 0
                                                    ? `Preço por kg de ${item.name} atualizado para ${formatBRL(nextVal)}/kg.`
                                                    : `${item.name} agora usa o preço padrão por kg.`
                                                  : `Preço de ${item.name} atualizado para ${formatBRL(nextVal)}.`
                                              );
                                            } catch {
                                              setFeedback(null);
                                            }
                                          }
                                        }}
                                      />
                                    )}
                                    <button
                                      type="button"
                                      disabled={saving || togglingItemId === item.id}
                                      onClick={() =>
                                        isEditingThis ? setEditingItemId(null) : handleStartEdit(item)
                                      }
                                      title={`Editar ${item.name}`}
                                      aria-label={`Editar ${item.name}`}
                                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer ${
                                        isEditingThis
                                          ? 'border-[#2D5A3C] bg-[#2D5A3C]/10 text-[#21442D]'
                                          : 'border-[#E4DDD0] bg-white text-[#5C5349] hover:border-[#2D5A3C] hover:text-[#2D5A3C]'
                                      }`}
                                    >
                                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>{isEditingThis ? 'Fechar' : 'Editar'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => handleDuplicateItem(item)}
                                      title={`Duplicar ${item.name} no cadastro`}
                                      aria-label={`Duplicar ${item.name}`}
                                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C5349] transition-colors hover:border-[#2D5A3C] hover:text-[#2D5A3C] disabled:opacity-60 cursor-pointer"
                                    >
                                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Duplicar</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={saving || togglingItemId === item.id}
                                      onClick={async () => {
                                        try {
                                          await onToggleItem(item);
                                          setFeedback(
                                            item.available
                                              ? `${item.name} marcado como esgotado.`
                                              : `${item.name} reativado no cardápio.`
                                          );
                                        } catch {
                                          setFeedback(null);
                                        }
                                      }}
                                      className={`min-h-[40px] min-w-[104px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                                        item.available
                                          ? 'border-[#2D5A3C] bg-[#2D5A3C]/10 text-[#21442D] hover:bg-[#2D5A3C]/20'
                                          : 'border-[#9A4815]/40 bg-[#9A4815]/10 text-[#9A4815] hover:bg-[#9A4815]/20'
                                      }`}
                                    >
                                      {togglingItemId === item.id
                                        ? 'Salvando...'
                                        : item.available
                                          ? 'Disponível'
                                          : 'Esgotado'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={async () => {
                                        await onRemoveItem(item.id);
                                        setFeedback(`"${item.name}" removido do cardápio de hoje.`);
                                      }}
                                      aria-label={`Remover ${item.name}`}
                                      title={`Remover ${item.name}`}
                                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4DDD0] text-[#5C5349] hover:border-[#B91C1C] hover:text-[#B91C1C] disabled:opacity-60 cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>

                                {isEditingThis && (
                                  <div className="mt-3 space-y-3 rounded-lg border border-[#2D5A3C]/30 bg-[#FBF9F4] p-3.5">
                                    <div className="grid gap-2.5 sm:grid-cols-2">
                                      <input
                                        type="text"
                                        maxLength={80}
                                        value={editName}
                                        onChange={(e) => setEditName(e.target.value)}
                                        placeholder="Nome do item"
                                        aria-label="Editar nome do item"
                                        className="min-h-[40px] rounded-lg border border-[#E4DDD0] bg-white px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:outline-none"
                                      />
                                      <select
                                        aria-label="Editar categoria"
                                        value={editCategory}
                                        onChange={(e) => setEditCategory(e.target.value as MenuCategory)}
                                        className="min-h-[40px] rounded-lg border border-[#E4DDD0] bg-white px-3 py-2 text-sm font-semibold text-[#231F1B] focus:border-[#2D5A3C] focus:outline-none"
                                      >
                                        {CATEGORIES.map((c) => (
                                          <option key={c} value={c}>
                                            {CATEGORY_PLURALS[c]}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                    <div className="grid gap-2.5 sm:grid-cols-3">
                                      <input
                                        type="text"
                                        maxLength={100}
                                        value={editPrep}
                                        onChange={(e) => setEditPrep(e.target.value)}
                                        placeholder="Preparo / opções"
                                        aria-label="Editar preparo"
                                        className="min-h-[40px] rounded-lg border border-[#E4DDD0] bg-white px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:outline-none"
                                      />
                                      <input
                                        type="text"
                                        maxLength={220}
                                        value={editDesc}
                                        onChange={(e) => setEditDesc(e.target.value)}
                                        placeholder="Descrição curta"
                                        aria-label="Editar descrição"
                                        className="min-h-[40px] rounded-lg border border-[#E4DDD0] bg-white px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:outline-none"
                                      />
                                      <div className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-white px-3 py-2 focus-within:border-[#2D5A3C]">
                                        <span className="shrink-0 text-xs font-semibold text-[#5C5349]">
                                          {editCategory === 'proteinas' ? 'R$/kg' : 'R$'}
                                        </span>
                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          value={editPrice}
                                          onChange={(e) =>
                                            setEditPrice(e.target.value.replace(/[^0-9.,]/g, ''))
                                          }
                                          onBlur={() => {
                                            if (editPrice.trim()) {
                                              setEditPrice(
                                                formatBRLDecimal(parseBRLInput(editPrice))
                                              );
                                            }
                                          }}
                                          placeholder={
                                            editCategory === 'proteinas'
                                              ? '0,00 (padrão)'
                                              : editCategory === 'bebidas' ||
                                                  editCategory === 'sobremesas'
                                                ? 'Ex: 7,00'
                                                : '0,00 (incluso)'
                                          }
                                          aria-label="Editar valor em R$"
                                          className="w-full min-w-0 bg-transparent text-sm font-semibold text-[#231F1B] tabular-nums focus:outline-none"
                                        />
                                      </div>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setEditingItemId(null)}
                                        className="min-h-[38px] rounded-lg border border-[#E4DDD0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#5C5349] hover:text-[#231F1B] cursor-pointer"
                                      >
                                        Cancelar
                                      </button>
                                      <button
                                        type="button"
                                        disabled={
                                          togglingItemId === item.id || editName.trim().length < 2
                                        }
                                        onClick={() => void handleSaveEdit(item)}
                                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2D5A3C] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#21442D] disabled:opacity-50 cursor-pointer"
                                      >
                                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                        <span>Salvar alterações</span>
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                          {catItems.length === 0 && (
                            <p className="py-3 text-sm text-[#5C5349]">
                              Nenhum item cadastrado nesta categoria hoje.
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Weekly Specials Editor (multiple items per day of the week) */}
              <div ref={specialsSectionRef} className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DDD0] pb-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#231F1B]">
                      Especial da Semana (Especial do Dia)
                    </h3>
                    <p className="text-xs text-[#5C5349]">
                      Adicione um ou mais pratos especiais para qualquer dia da semana (ex: Panelada e Rabada na sexta). Todos os pratos ativos aparecem{' '}
                      <strong className="font-bold text-[#231F1B]">em negrito</strong> na sessão Especial da Semana e entram como proteínas no cardápio do dia.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      await onSaveWeeklySpecials(weeklyDraft);
                      setFeedback('Programação do Especial da Semana salva.');
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2D5A3C] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#21442D] disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Salvar Especial da Semana</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {WEEK_DAYS.map(({key, label}) => {
                    const entry: WeeklySpecialEntry = weeklyDraft[key];
                    const dayItems: WeeklySpecialItem[] =
                      entry.items && entry.items.length > 0
                        ? entry.items
                        : [
                            {
                              id: 'especial-1',
                              name: entry.name,
                              description: entry.description,
                              active: entry.active,
                            },
                          ];

                    const activeCount = dayItems.filter(
                      (it) => it.active && it.name.trim().length > 0
                    ).length;
                    const hasAnyName = dayItems.some((it) => it.name.trim().length > 0);
                    const isFilledAndActive = activeCount > 0;

                    const setDayItems = (nextItems: WeeklySpecialItem[]) => {
                      const safeItems =
                        nextItems.length > 0
                          ? nextItems.slice(0, MAX_WEEKLY_SPECIALS_PER_DAY)
                          : [{id: 'especial-1', name: '', description: '', active: false}];
                      const primary =
                        safeItems.find((i) => i.active && i.name.trim().length > 0) ??
                        safeItems.find((i) => i.name.trim().length > 0) ??
                        safeItems[0];

                      setWeeklyDraft((prev) => ({
                        ...prev,
                        [key]: {
                          name: primary?.name ?? '',
                          description: primary?.description ?? '',
                          active: safeItems.some((i) => i.active && i.name.trim().length > 0),
                          items: safeItems,
                        },
                      }));
                    };

                    const updateItemAt = (
                      idx: number,
                      patch: Partial<WeeklySpecialItem>
                    ) => {
                      const nextItems = dayItems.map((it, i) =>
                        i === idx ? {...it, ...patch} : it
                      );
                      setDayItems(nextItems);
                    };

                    const handleAddDayItem = () => {
                      if (dayItems.length >= MAX_WEEKLY_SPECIALS_PER_DAY) return;
                      const nextId = sanitizeSpecialItemId(
                        `especial-${dayItems.length + 1}-${Date.now().toString(36).slice(-4)}`,
                        dayItems.length
                      );
                      setDayItems([
                        ...dayItems,
                        {id: nextId, name: '', description: '', active: true},
                      ]);
                    };

                    const handleRemoveDayItem = (idx: number) => {
                      if (dayItems.length <= 1) {
                        setDayItems([{id: 'especial-1', name: '', description: '', active: false}]);
                        return;
                      }
                      setDayItems(dayItems.filter((_, i) => i !== idx));
                    };

                    return (
                      <div
                        key={key}
                        className={`rounded-lg border p-3.5 transition-colors ${
                          isFilledAndActive
                            ? 'border-[#2D5A3C]/40 bg-[#2D5A3C]/[0.04]'
                            : 'border-[#E4DDD0] bg-[#FBF9F4]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1C1712]">
                            <span>{label}</span>
                            {key === timeInfo.dayOfWeekKey && (
                              <span className="text-sm font-bold text-[#244F33]">
                                · Hoje
                              </span>
                            )}
                            {activeCount > 0 && (
                              <span className="text-xs font-semibold text-[#2D5A3C] tabular-nums">
                                ({activeCount} {activeCount === 1 ? 'ativo' : 'ativos'} como proteína)
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            {dayItems.length < MAX_WEEKLY_SPECIALS_PER_DAY && (
                              <button
                                type="button"
                                onClick={handleAddDayItem}
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#2D5A3C] hover:underline cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Adicionar outro prato</span>
                              </button>
                            )}
                            {hasAnyName && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDayItems([
                                    {id: 'especial-1', name: '', description: '', active: false},
                                  ])
                                }
                                className="text-xs font-medium text-[#9E4412] hover:underline cursor-pointer"
                              >
                                Limpar dia
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mt-2.5 space-y-2">
                          {dayItems.map((item, idx) => {
                            const itemFilledAndActive =
                              item.active && item.name.trim().length > 0;
                            return (
                              <div
                                key={item.id}
                                className="grid gap-2 sm:grid-cols-[auto_1fr_1fr_auto] sm:items-center"
                              >
                                <label
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B3128] cursor-pointer"
                                  title="Ativar este prato como especial e proteína do dia"
                                >
                                  <input
                                    type="checkbox"
                                    checked={item.active}
                                    onChange={(e) =>
                                      updateItemAt(idx, {active: e.target.checked})
                                    }
                                    className="h-4 w-4 accent-[#244F33]"
                                  />
                                  <span className="sm:hidden">Ativo</span>
                                </label>
                                <input
                                  type="text"
                                  maxLength={80}
                                  aria-label={`Especial ${idx + 1} de ${label}`}
                                  value={item.name}
                                  onChange={(e) => {
                                    const nextName = e.target.value;
                                    updateItemAt(idx, {
                                      name: nextName,
                                      active:
                                        nextName.trim().length > 0 &&
                                        item.name.trim().length === 0
                                          ? true
                                          : item.active,
                                    });
                                  }}
                                  placeholder={
                                    idx === 0
                                      ? `Ex: ${
                                          key === 'sex'
                                            ? 'Panelada Cearense'
                                            : key === 'sab'
                                              ? 'Feijoada Caseira'
                                              : 'Especial do dia (opcional)'
                                        }`
                                      : `Outro prato especial de ${label}`
                                  }
                                  className={`min-h-[38px] rounded-lg border border-[#E4DDD0] bg-white px-3 py-1.5 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:outline-none ${
                                    itemFilledAndActive ? 'font-bold' : 'font-normal'
                                  }`}
                                />
                                <input
                                  type="text"
                                  maxLength={220}
                                  aria-label={`Descrição do especial ${idx + 1} de ${label}`}
                                  value={item.description}
                                  onChange={(e) =>
                                    updateItemAt(idx, {description: e.target.value})
                                  }
                                  placeholder="Acompanhamentos ou descrição curta (opcional)"
                                  className="min-h-[38px] rounded-lg border border-[#E4DDD0] bg-white px-3 py-1.5 text-xs text-[#231F1B] focus:border-[#2D5A3C] focus:outline-none"
                                />
                                {(dayItems.length > 1 || item.name.trim().length > 0) && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveDayItem(idx)}
                                    aria-label={`Remover especial ${idx + 1} de ${label}`}
                                    title="Remover prato"
                                    className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-[#E4DDD0] bg-white text-[#5C5349] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Daily Configuration (Quentinha Prices, Note, 8h rule, Per-km Delivery Fee, Publish Toggle) */}
              <div ref={configSectionRef} className="rounded-xl border border-[#D4C3A3] bg-white p-5 space-y-5">
                <div className="border-b border-[#E4DDD0] pb-4">
                  <h3 className="font-display text-base font-bold text-[#1C1712]">
                    Preços das Quentinhas e Só Proteína (deixe 0 para não exibir)
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-5">
                    <div>
                      <label htmlFor="price-p-input" className="block text-sm font-medium text-[#4A4035]">
                        Quentinha P
                      </label>
                      <BRLCurrencyInput
                        id="price-p-input"
                        value={pricePDraft}
                        onChangeValue={setPricePDraft}
                      />
                    </div>
                    <div>
                      <label htmlFor="price-m-input" className="block text-xs font-medium text-[#5C5349]">
                        Quentinha M
                      </label>
                      <BRLCurrencyInput
                        id="price-m-input"
                        value={priceMDraft}
                        onChangeValue={setPriceMDraft}
                      />
                    </div>
                    <div>
                      <label htmlFor="price-g-input" className="block text-xs font-medium text-[#5C5349]">
                        Quentinha G
                      </label>
                      <BRLCurrencyInput
                        id="price-g-input"
                        value={priceGDraft}
                        onChangeValue={setPriceGDraft}
                      />
                    </div>
                    <div>
                      <label htmlFor="price-esp-input" className="block text-xs font-medium text-[#5C5349]">
                        Porção Especial
                      </label>
                      <BRLCurrencyInput
                        id="price-esp-input"
                        value={priceEspecialDraft}
                        onChangeValue={setPriceEspecialDraft}
                      />
                    </div>
                    <div>
                      <label htmlFor="price-kg-input" className="block text-xs font-medium text-[#2D5A3C]">
                        Só Proteína (/kg)
                      </label>
                      <BRLCurrencyInput
                        id="price-kg-input"
                        prefix="R$/kg"
                        value={priceProteinaKgDraft}
                        onChangeValue={setPriceProteinaKgDraft}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="daily-note-input" className="block text-xs font-semibold text-[#231F1B]">
                      Recado do dia para os clientes
                    </label>
                    <input
                      id="daily-note-input"
                      type="text"
                      maxLength={240}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="open-hour-select" className="block text-xs font-semibold text-[#231F1B]">
                      Abertura do delivery
                    </label>
                    <select
                      id="open-hour-select"
                      value={openHourDraft}
                      onChange={(e) => setOpenHourDraft(Number(e.target.value))}
                      className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:bg-white focus:outline-none"
                    >
                      {[6, 7, 8, 9, 10, 11].map((h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, '0')}h00 (Fortaleza)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="fee-per-km-input" className="block text-xs font-semibold text-[#231F1B]">
                      Valor por km (&gt; 2 km)
                    </label>
                    <BRLCurrencyInput
                      id="fee-per-km-input"
                      max={50}
                      value={feePerKmDraft}
                      onChangeValue={setFeePerKmDraft}
                      wrapperClassName="mt-1.5 flex min-h-[40px] w-full items-center gap-1.5 rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 focus-within:border-[#2D5A3C] focus-within:bg-white"
                    />
                    <p className="mt-1 text-[11px] text-[#5C5349] tabular-nums">
                      {formatBRL(feePerKmDraft / 10)} a cada 100 m
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4DDD0] pt-4">
                  {configNotice && (
                    <span
                      role={configNotice.type === 'error' ? 'alert' : 'status'}
                      className={`mr-auto text-xs font-semibold ${
                        configNotice.type === 'error' ? 'text-[#991B1B]' : 'text-[#21442D]'
                      }`}
                    >
                      {configNotice.text}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={saving || savingConfig}
                    onClick={async () => {
                      setSavingConfig(true);
                      setConfigNotice(null);
                      try {
                        await onUpdateMeta({
                          dailyNote: noteDraft,
                          deliveryOpenHour: openHourDraft,
                          deliveryFeePerKm: feePerKmDraft,
                          priceQuentinhaP: pricePDraft,
                          priceQuentinhaM: priceMDraft,
                          priceQuentinhaG: priceGDraft,
                          pricePorcaoEspecial: priceEspecialDraft,
                          priceProteinaKg: priceProteinaKgDraft,
                        });
                        const msg = 'Preços, configurações do dia e taxa de entrega salvos.';
                        setFeedback(msg);
                        setConfigNotice({type: 'success', text: msg});
                      } catch {
                        setFeedback(null);
                        setConfigNotice({
                          type: 'error',
                          text: 'Não foi possível salvar as configurações.',
                        });
                      } finally {
                        setSavingConfig(false);
                      }
                    }}
                    className="min-h-[40px] rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-4 py-2 text-xs font-semibold text-[#231F1B] hover:bg-[#F1ECE1] disabled:opacity-50 cursor-pointer"
                  >
                    {savingConfig ? 'Salvando...' : 'Salvar configurações'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      await onUpdateMeta({
                        isPublished: !(dailyMeta?.isPublished ?? false),
                        dailyNote: noteDraft,
                        deliveryOpenHour: openHourDraft,
                        deliveryFeePerKm: feePerKmDraft,
                        priceQuentinhaP: pricePDraft,
                        priceQuentinhaM: priceMDraft,
                        priceQuentinhaG: priceGDraft,
                        pricePorcaoEspecial: priceEspecialDraft,
                        priceProteinaKg: priceProteinaKgDraft,
                      });
                      setFeedback(
                        !(dailyMeta?.isPublished ?? false)
                          ? 'Cardápio publicado para os clientes.'
                          : 'Cardápio pausado temporariamente.'
                      );
                    }}
                    className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold text-white cursor-pointer ${
                      dailyMeta?.isPublished
                        ? 'bg-[#9A4815] hover:bg-[#7D3A10]'
                        : 'bg-[#2D5A3C] hover:bg-[#21442D]'
                    }`}
                  >
                    {dailyMeta?.isPublished ? 'Pausar Cardápio' : 'Publicar Cardápio'}
                  </button>
                </div>

                {/* Modo Debug (Testes fora do horário / sem publicação) */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] p-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#231F1B]">
                      Modo Debug (Testes)
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5C5349]">
                      Quando ativado, ignora bloqueios de horário de fechamento e exibe o cardápio mesmo se não estiver publicado.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={debugSettings.enableDebugMode}
                    disabled={saving}
                    onClick={async () => {
                      const nextValue = !debugSettings.enableDebugMode;
                      const ok = await onToggleDebugMode(nextValue);
                      if (ok) {
                        setFeedback(
                          nextValue
                            ? 'Modo Debug ativado: bloqueios de horário e publicação ignorados.'
                            : 'Modo Debug desativado: regras reais de horário e publicação restauradas.'
                        );
                      }
                    }}
                    className={`min-h-[38px] shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 ${
                      debugSettings.enableDebugMode
                        ? 'bg-[#B42323] hover:bg-[#8F1A1A]'
                        : 'bg-[#5C5349] hover:bg-[#231F1B]'
                    }`}
                  >
                    {debugSettings.enableDebugMode ? 'Desativar Modo Debug' : 'Ativar Modo Debug'}
                  </button>
                </div>
              </div>

              {/* Team Users CRUD */}
              <div ref={usersSectionRef} className="space-y-5">
                {/* Create User Form */}
                <form
                  onSubmit={handleAddUserSubmit}
                  className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DDD0] pb-3">
                    <div>
                      <h3 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-[#231F1B]">
                        <UserPlus className="h-4 w-4 text-[#2D5A3C]" aria-hidden="true" />
                        <span>Usuários da Equipe — Cadastrar novo usuário</span>
                      </h3>
                      <p className="mt-0.5 text-xs text-[#5C5349]">
                        Informe o e-mail Google da pessoa para liberar o acesso aos CRUDs pelo botão <strong>Equipe</strong>.
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#2D5A3C] tabular-nums">
                      {activeUsersCount} {activeUsersCount === 1 ? 'ativo' : 'ativos'} ·{' '}
                      {1 + authorizedUsers.length} total
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="new-user-name"
                        className="block text-xs font-semibold text-[#231F1B]"
                      >
                        Nome
                      </label>
                      <input
                        id="new-user-name"
                        type="text"
                        maxLength={80}
                        value={newUserName}
                        onChange={(e) => setNewUserName(e.target.value)}
                        placeholder="Ex: Ana Paula"
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="new-user-email"
                        className="block text-xs font-semibold text-[#231F1B]"
                      >
                        E-mail Google *
                      </label>
                      <input
                        id="new-user-email"
                        type="email"
                        required
                        maxLength={120}
                        value={newUserEmail}
                        onChange={(e) => setNewUserEmail(e.target.value)}
                        placeholder="ex: funcionario@gmail.com"
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="new-user-position"
                        className="block text-xs font-semibold text-[#231F1B]"
                      >
                        Cargo / Função
                      </label>
                      <input
                        id="new-user-position"
                        type="text"
                        maxLength={60}
                        value={newUserPosition}
                        onChange={(e) => setNewUserPosition(e.target.value)}
                        placeholder="Ex: Cozinha, Caixa, Gerente"
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-2 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-sm font-medium text-[#231F1B] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newUserActive}
                        onChange={(e) => setNewUserActive(e.target.checked)}
                        className="h-4 w-4 accent-[#244F33]"
                      />
                      <span>Liberar acesso imediatamente (Ativo)</span>
                    </label>
                    <button
                      type="submit"
                      disabled={saving || !newUserEmail.trim()}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#2D5A3C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#21442D] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cadastrar usuário</span>
                    </button>
                  </div>
                </form>

                {/* Users List (Read, Search, Update/Pause, Delete) */}
                <div className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-[#231F1B]">
                        Usuários cadastrados
                      </h3>
                      <p className="text-xs text-[#5C5349]">
                        Edite nome e cargo, pause o acesso temporariamente ou remova usuários da equipe.
                      </p>
                    </div>
                    <div className="flex min-h-[38px] w-full items-center gap-2 rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-1.5 sm:w-64 focus-within:border-[#2D5A3C] focus-within:bg-white">
                      <Search className="h-4 w-4 shrink-0 text-[#5C5349]" aria-hidden="true" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Buscar por nome, cargo ou e-mail"
                        aria-label="Buscar usuários cadastrados"
                        className="w-full min-w-0 bg-transparent text-xs text-[#231F1B] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="divide-y divide-[#E4DDD0] rounded-lg border border-[#E4DDD0] bg-[#FBF9F4]">
                    {/* Bootstrapped Primary Admin */}
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#1C1712]">
                          {BOOTSTRAPPED_ADMIN_EMAIL}
                          {userEmail?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() && (
                            <span className="ml-2 text-xs font-semibold text-[#2D5A3C]">
                              (você)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#5C5349]">
                          Administrador principal · Acesso permanente
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#2D5A3C]">Ativo</span>
                    </div>

                    {filteredAuthorizedUsers.map((member) => {
                      const isEditingUser = editingUserEmail === member.email;
                      const isConfirmingDelete = confirmDeleteUserEmail === member.email;
                      const isCurrentUser = userEmail?.toLowerCase() === member.email;

                      return (
                        <div key={member.email} className="px-4 py-3 text-sm">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <p
                                className={`truncate font-semibold ${
                                  member.active
                                    ? 'text-[#1C1712]'
                                    : 'text-[#5C5349] line-through'
                                }`}
                              >
                                {member.name ? member.name : member.email}
                                {member.position && (
                                  <span className="ml-2 font-normal text-[#4A4035]">
                                    · {member.position}
                                  </span>
                                )}
                                {isCurrentUser && (
                                  <span className="ml-2 text-xs font-semibold text-[#2D5A3C]">
                                    (você)
                                  </span>
                                )}
                              </p>
                              <p className="truncate text-xs text-[#5C5349]">
                                {member.email} ·{' '}
                                {member.active ? 'Acesso ativo' : 'Acesso pausado'}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={async () => {
                                  const ok = await onUpdateAuthorizedUser(member.email, {
                                    name: member.name,
                                    position: member.position,
                                    active: !member.active,
                                  });
                                  if (ok) {
                                    setFeedback(
                                      member.active
                                        ? `Acesso de ${member.email} pausado.`
                                        : `Acesso de ${member.email} reativado.`
                                    );
                                  }
                                }}
                                className={`min-h-[36px] min-w-[90px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                                  member.active
                                    ? 'border-[#2D5A3C] bg-[#2D5A3C]/10 text-[#21442D] hover:bg-[#2D5A3C]/20'
                                    : 'border-[#9A4815]/40 bg-[#9A4815]/10 text-[#9A4815] hover:bg-[#9A4815]/20'
                                }`}
                              >
                                {member.active ? 'Ativo' : 'Pausado'}
                              </button>

                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  isEditingUser
                                    ? setEditingUserEmail(null)
                                    : handleStartEditUser(member)
                                }
                                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                                  isEditingUser
                                    ? 'border-[#2D5A3C] bg-[#2D5A3C]/10 text-[#21442D]'
                                    : 'border-[#E4DDD0] bg-white text-[#5C5349] hover:border-[#2D5A3C] hover:text-[#2D5A3C]'
                                }`}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{isEditingUser ? 'Fechar' : 'Editar'}</span>
                              </button>

                              {isConfirmingDelete ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={async () => {
                                      const ok = await onRemoveAuthorizedUser(member.email);
                                      if (ok) {
                                        setConfirmDeleteUserEmail(null);
                                        setFeedback(`Usuário ${member.email} excluído.`);
                                      }
                                    }}
                                    className="min-h-[36px] rounded-lg border border-[#B91C1C] bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserEmail(null)}
                                    className="min-h-[36px] rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5C5349] hover:text-[#231F1B] cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => {
                                    setEditingUserEmail(null);
                                    setConfirmDeleteUserEmail(member.email);
                                  }}
                                  aria-label={`Excluir usuário ${member.email}`}
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E4DDD0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#991B1B] hover:border-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Excluir</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {isEditingUser && (
                            <div className="mt-3 space-y-3 rounded-lg border border-[#2D5A3C]/30 bg-white p-3.5">
                              <div className="grid gap-2.5 sm:grid-cols-2">
                                <div>
                                  <label className="block text-xs font-semibold text-[#231F1B]">
                                    Nome
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={80}
                                    value={editUserName}
                                    onChange={(e) => setEditUserName(e.target.value)}
                                    placeholder="Nome completo"
                                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-1.5 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:bg-white focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-[#231F1B]">
                                    Cargo / Função
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={60}
                                    value={editUserPosition}
                                    onChange={(e) => setEditUserPosition(e.target.value)}
                                    placeholder="Ex: Cozinha, Caixa, Gerente"
                                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3 py-1.5 text-sm text-[#231F1B] focus:border-[#2D5A3C] focus:bg-white focus:outline-none"
                                  />
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#231F1B] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={editUserActive}
                                    onChange={(e) => setEditUserActive(e.target.checked)}
                                    className="h-4 w-4 accent-[#244F33]"
                                  />
                                  <span>Acesso ativo</span>
                                </label>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingUserEmail(null)}
                                    className="min-h-[36px] rounded-lg border border-[#E4DDD0] bg-[#FBF9F4] px-3.5 py-1.5 text-xs font-semibold text-[#5C5349] hover:text-[#231F1B] cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => void handleSaveUserEdit(member.email)}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#2D5A3C] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#21442D] disabled:opacity-50 cursor-pointer"
                                  >
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Salvar alterações</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {authorizedUsers.length === 0 && (
                      <p className="px-4 py-4 text-xs text-[#5C5349]">
                        Nenhum outro usuário cadastrado além do administrador principal. Use o formulário acima para adicionar sua equipe.
                      </p>
                    )}
                    {authorizedUsers.length > 0 && filteredAuthorizedUsers.length === 0 && (
                      <p className="px-4 py-4 text-xs text-[#5C5349]">
                        Nenhum usuário encontrado para &ldquo;{userSearch}&rdquo;.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
