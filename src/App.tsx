import {useEffect, useMemo, useState} from 'react';
import {ArrowRight, Clock, ExternalLink, MapPin, Phone} from 'lucide-react';
import {CaatingaLogoMark, CaatingaMotifDivider, CactusIcon} from './components/CaatingaLogoMark';
import {DailyMenuAdminModal} from './components/DailyMenuAdminModal';
import {Header} from './components/Header';
import {MenuSection} from './components/MenuSection';
import {ResilientImage} from './components/ResilientImage';
import {WeekendSpecials} from './components/WeekendSpecials';
import {WhatsAppOrderSection} from './components/WhatsAppOrderSection';
import {
  DELIVERY_CLOSE_LABEL,
  MAX_GUARNICOES,
  MAX_SALADAS_FRUTAS,
  QUENTINHA_MAX_PROTEINS,
  QUENTINHA_SIZE_LABELS,
  RESTAURANT_INFO,
  SALON_CLOSE_LABEL,
  WEEK_DAYS,
  getActiveDaySpecialItems,
  type OrderMode,
  type QuentinhaSizeId,
} from './data/menuData';
import {useDailyMenu} from './hooks/useDailyMenu';

const ALL_SIZE_IDS: QuentinhaSizeId[] = ['P', 'M', 'G', 'especial'];

export default function App() {
  const {
    timeInfo,
    user,
    isAdmin,
    dailyMeta,
    allTodayItems,
    displayTodayItems,
    activeMenuItems,
    missingDefaultCount,
    weeklySpecials,
    todaySpecials,
    saving,
    togglingItemId,
    adminError,
    deliveryOpenHour,
    deliveryFeePerKm,
    quentinhaPrices,
    proteinaKgPrice,
    isAfterOpeningHour,
    isAfterClosingTime,
    isAfterSalonClose,
    isDeliveryUnlocked,
    signInAdmin,
    signOutAdmin,
    publishMenuFromSeed,
    copyYesterdayMenu,
    updateDailyMeta,
    toggleItemAvailability,
    updateItemPrice,
    updateDailyItem,
    addDailyItem,
    removeDailyItem,
    syncMissingDefaultItems,
    saveWeeklySpecials,
    authorizedUsers,
    addAuthorizedUser,
    updateAuthorizedUser,
    removeAuthorizedUser,
    debugSettings,
    saveDebugSettings,
  } = useDailyMenu();

  const availableSizes = useMemo(
    () => ALL_SIZE_IDS.filter((sizeId) => quentinhaPrices[sizeId] > 0),
    [quentinhaPrices]
  );

  const hasProteinaKgMode = useMemo(
    () =>
      proteinaKgPrice > 0 ||
      activeMenuItems.some(
        (item) => item.category === 'proteinas' && typeof item.price === 'number' && item.price > 0
      ),
    [proteinaKgPrice, activeMenuItems]
  );

  const availableModes = useMemo<OrderMode[]>(
    () => [...availableSizes, ...(hasProteinaKgMode ? (['proteina_kg'] as const) : [])],
    [availableSizes, hasProteinaKgMode]
  );

  const [orderMode, setOrderMode] = useState<OrderMode>(() =>
    quentinhaPrices.M > 0 ? 'M' : (availableModes[0] ?? 'M')
  );
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [proteinPortions, setProteinPortions] = useState<Record<string, number>>({});
  const [proteinGrams, setProteinGrams] = useState<Record<string, number>>({});
  const [extraQuantities, setExtraQuantities] = useState<Record<string, number>>({});
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  // Keep orderMode valid whenever availableModes changes
  useEffect(() => {
    if (availableModes.length > 0 && !availableModes.includes(orderMode)) {
      setOrderMode(availableModes.includes('M') ? 'M' : availableModes[0]);
    }
  }, [availableModes, orderMode]);

  const activeOrderMode: OrderMode | null = availableModes.includes(orderMode)
    ? orderMode
    : (availableModes[0] ?? null);

  const isProteinaKgMode = activeOrderMode === 'proteina_kg';
  const activeQuentinhaSize: QuentinhaSizeId | null =
    activeOrderMode && activeOrderMode !== 'proteina_kg' ? activeOrderMode : null;
  const maxProteins = activeQuentinhaSize ? QUENTINHA_MAX_PROTEINS[activeQuentinhaSize] : Infinity;

  const itemById = useMemo(
    () => new Map(activeMenuItems.map((item) => [item.id, item])),
    [activeMenuItems]
  );

  const selectedProteinIds = useMemo(
    () => selectedItemIds.filter((id) => itemById.get(id)?.category === 'proteinas'),
    [selectedItemIds, itemById]
  );

  const selectedGuarnicoesCount = useMemo(
    () => selectedItemIds.filter((id) => itemById.get(id)?.category === 'guarnicoes').length,
    [selectedItemIds, itemById]
  );

  const selectedSaladasCount = useMemo(
    () => selectedItemIds.filter((id) => itemById.get(id)?.category === 'saladas').length,
    [selectedItemIds, itemById]
  );

  const totalProteinPortions = useMemo(() => {
    if (isProteinaKgMode) return selectedProteinIds.length;
    return selectedProteinIds.reduce(
      (sum, id) => sum + Math.max(1, proteinPortions[id] ?? 1),
      0
    );
  }, [isProteinaKgMode, selectedProteinIds, proteinPortions]);

  // Remove any item from the customer's selection if it gets marked unavailable
  useEffect(() => {
    const availableIds = new Set(activeMenuItems.map((item) => item.id));
    setSelectedItemIds((prev) => {
      const filtered = prev.filter((id) => availableIds.has(id));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [activeMenuItems]);

  // Prune stale portion/weight/extra entries when items are unselected
  useEffect(() => {
    const selectedSet = new Set(selectedItemIds);
    setExtraQuantities((prev) => {
      const keys = Object.keys(prev);
      if (!keys.some((k) => !selectedSet.has(k))) return prev;
      const next: Record<string, number> = {};
      for (const k of keys) {
        if (selectedSet.has(k)) next[k] = prev[k];
      }
      return next;
    });
    setProteinGrams((prev) => {
      const keys = Object.keys(prev);
      if (!keys.some((k) => !selectedSet.has(k))) return prev;
      const next: Record<string, number> = {};
      for (const k of keys) {
        if (selectedSet.has(k)) next[k] = prev[k];
      }
      return next;
    });
    setProteinPortions((prev) => {
      const keys = Object.keys(prev);
      if (!keys.some((k) => !selectedSet.has(k))) return prev;
      const next: Record<string, number> = {};
      for (const k of keys) {
        if (selectedSet.has(k)) next[k] = prev[k];
      }
      return next;
    });
  }, [selectedItemIds]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({behavior: 'smooth'});
    }
  };

  const handleSelectOrderMode = (nextMode: OrderMode) => {
    setSelectionNotice(null);
    setOrderMode(nextMode);

    if (nextMode === 'proteina_kg') {
      const hadNonProteinsInPlate = selectedItemIds.some((id) => {
        const cat = itemById.get(id)?.category;
        return cat === 'guarnicoes' || cat === 'saladas';
      });
      setSelectedItemIds((prev) =>
        prev.filter((id) => {
          const cat = itemById.get(id)?.category;
          return cat === 'proteinas' || cat === 'bebidas' || cat === 'sobremesas';
        })
      );
      setProteinGrams((prev) => {
        const next = {...prev};
        selectedProteinIds.forEach((id) => {
          next[id] = next[id] ?? 500;
        });
        return next;
      });
      if (hadNonProteinsInPlate) {
        setSelectionNotice(
          'Modalidade Só a Proteína selecionada: guarnições, saladas e frutas foram removidas (apenas proteínas entram no prato).'
        );
      }
      return;
    }

    const nextMax = QUENTINHA_MAX_PROTEINS[nextMode];
    if (selectedProteinIds.length > nextMax) {
      const kept = selectedProteinIds.slice(-nextMax);
      setSelectedItemIds((prev) =>
        prev.filter((id) => itemById.get(id)?.category !== 'proteinas' || kept.includes(id))
      );
      setProteinPortions(
        kept.reduce(
          (acc, id) => {
            acc[id] = 1;
            return acc;
          },
          {} as Record<string, number>
        )
      );
      setSelectionNotice(
        nextMax === 1
          ? 'Na Quentinha P só é possível 1 proteína. Mantivemos apenas 1 opção selecionada.'
          : `Limite de ${nextMax} proteínas aplicado.`
      );
    } else if (nextMax === 1 && selectedProteinIds.length === 1) {
      const onlyId = selectedProteinIds[0];
      if ((proteinPortions[onlyId] ?? 1) > 1) {
        setProteinPortions({[onlyId]: 1});
        setSelectionNotice('Na Quentinha P só é possível 1 proteína.');
      }
    }
  };

  const handleToggleItem = (itemId: string) => {
    const item = itemById.get(itemId);
    if (!item) return;

    setSelectionNotice(null);
    const isSelected = selectedItemIds.includes(itemId);

    if (item.category === 'proteinas') {
      if (isProteinaKgMode) {
        if (!isSelected) {
          setProteinGrams((prev) => ({...prev, [itemId]: prev[itemId] ?? 500}));
        }
        setSelectedItemIds((prev) =>
          isSelected ? prev.filter((id) => id !== itemId) : [...prev, itemId]
        );
        return;
      }

      if (maxProteins === 1) {
        if (isSelected) {
          setSelectedItemIds((prev) => prev.filter((id) => id !== itemId));
        } else {
          const previousName =
            selectedProteinIds.length > 0 ? itemById.get(selectedProteinIds[0])?.name : null;
          setSelectedItemIds((prev) => [
            ...prev.filter((id) => itemById.get(id)?.category !== 'proteinas'),
            itemId,
          ]);
          setProteinPortions({[itemId]: 1});
          if (previousName) {
            setSelectionNotice(
              `Quentinha P permite apenas 1 proteína: ${previousName} substituído por ${item.name}.`
            );
          }
        }
        return;
      }

      // maxProteins === 2 (Quentinha M / G / Especial)
      if (isSelected) {
        setSelectedItemIds((prev) => prev.filter((id) => id !== itemId));
        return;
      }

      if (totalProteinPortions >= maxProteins) {
        setSelectionNotice(
          `Na ${QUENTINHA_SIZE_LABELS[activeQuentinhaSize!]} o máximo é de ${maxProteins} proteínas (podendo repetir). Remova ou diminua uma para trocar.`
        );
        return;
      }

      setProteinPortions((prev) => ({...prev, [itemId]: 1}));
      setSelectedItemIds((prev) => [...prev, itemId]);
      return;
    }

    if ((item.category === 'guarnicoes' || item.category === 'saladas') && isProteinaKgMode) {
      setSelectionNotice(
        'Na modalidade Só a Proteína só é possível colocar proteínas (guarnições, saladas e frutas não são incluídas).'
      );
      return;
    }

    if (!isSelected && item.category === 'guarnicoes' && selectedGuarnicoesCount >= MAX_GUARNICOES) {
      setSelectionNotice(
        `Você pode escolher até ${MAX_GUARNICOES} guarnições na quentinha. Remova uma para trocar.`
      );
      return;
    }

    if (!isSelected && item.category === 'saladas' && selectedSaladasCount >= MAX_SALADAS_FRUTAS) {
      setSelectionNotice(
        `Você pode escolher até ${MAX_SALADAS_FRUTAS} itens em Saladas e Frutas na quentinha. Remova um para trocar.`
      );
      return;
    }

    const hasPrice = typeof item.price === 'number' && item.price > 0;
    const isExtraCategory = item.category === 'bebidas' || item.category === 'sobremesas';
    if (!isSelected && (hasPrice || isExtraCategory)) {
      setExtraQuantities((prev) => ({...prev, [itemId]: prev[itemId] ?? 1}));
    }
    setSelectedItemIds((prev) =>
      isSelected ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleAdjustProteinPortion = (itemId: string, delta: number) => {
    setSelectionNotice(null);
    if (isProteinaKgMode) return;

    const current = Math.max(1, proteinPortions[itemId] ?? 1);
    const nextQty = current + delta;

    if (nextQty <= 0) {
      setSelectedItemIds((prev) => prev.filter((id) => id !== itemId));
      return;
    }

    if (delta > 0 && totalProteinPortions >= maxProteins) {
      setSelectionNotice(
        maxProteins === 1
          ? 'Na Quentinha P só é possível 1 proteína.'
          : `Limite de ${maxProteins} proteínas atingido na ${QUENTINHA_SIZE_LABELS[activeQuentinhaSize!]}.`
      );
      return;
    }

    setProteinPortions((prev) => ({...prev, [itemId]: nextQty}));
  };

  const handleSetProteinWeight = (itemId: string, grams: number) => {
    const safeGrams = Math.min(10000, Math.max(100, Math.round(grams)));
    setProteinGrams((prev) => ({...prev, [itemId]: safeGrams}));
  };

  const handleAdjustExtraQuantity = (itemId: string, delta: number) => {
    const current = Math.max(1, extraQuantities[itemId] ?? 1);
    const nextQty = current + delta;
    if (nextQty <= 0) {
      setSelectedItemIds((prev) => prev.filter((id) => id !== itemId));
      return;
    }
    setExtraQuantities((prev) => ({...prev, [itemId]: Math.min(20, nextQty)}));
  };

  const handleResetSelection = () => {
    setSelectedItemIds([]);
    setProteinPortions({});
    setProteinGrams({});
    setExtraQuantities({});
    setSelectionNotice(null);
  };

  const handleToggleSpecialItemFromSection = (proteinItemId: string) => {
    const wasSelected = selectedItemIds.includes(proteinItemId);
    handleToggleItem(proteinItemId);
    if (!wasSelected) {
      scrollToSection('pedido');
    }
  };

  const filledSpecialDays = useMemo(
    () =>
      WEEK_DAYS.filter(({key}) => getActiveDaySpecialItems(weeklySpecials[key]).length > 0),
    [weeklySpecials]
  );

  const totalSelectedUnits = useMemo(() => {
    return selectedItemIds.reduce((sum, id) => {
      const cat = itemById.get(id)?.category;
      if (cat === 'bebidas' || cat === 'sobremesas') {
        return sum + Math.max(1, extraQuantities[id] ?? 1);
      }
      if (cat === 'proteinas' && !isProteinaKgMode) {
        return sum + Math.max(1, proteinPortions[id] ?? 1);
      }
      return sum + 1;
    }, 0);
  }, [
    selectedItemIds,
    itemById,
    extraQuantities,
    isProteinaKgMode,
    proteinPortions,
  ]);

  const hasSpecialsSection = filledSpecialDays.length > 0 || isAdmin;
  // Modo Debug: ignora fechamento de horário e força exibição do cardápio para testes
  const isDebugActive = debugSettings?.enableDebugMode === true;
  const effectiveIsAfterOpeningHour = isDebugActive ? true : isAfterOpeningHour;
  const effectiveIsAfterClosingTime = isDebugActive ? false : isAfterClosingTime;
  const effectiveIsAfterSalonClose = isDebugActive ? false : isAfterSalonClose;
  const effectiveIsDeliveryUnlocked = isDebugActive ? true : isDeliveryUnlocked;
  const effectiveIsMenuVisible = isDebugActive
    ? true
    : Boolean(dailyMeta?.isPublished && !isAfterSalonClose);
  const openHourStr = `${String(deliveryOpenHour).padStart(2, '0')}h00`;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FAF4E4] text-[#2E1612]">
      {isDebugActive && (
        <div
          role="status"
          className="border-b border-[#2E1612] bg-[#B42323] px-4 py-2 text-center text-[13.5px] font-semibold text-white"
        >
          <span>Modo Debug ativo — fechamento de horário e publicação ignorados para testes.</span>{' '}
          <button
            type="button"
            onClick={() => setAdminModalOpen(true)}
            className="ml-2 underline underline-offset-2 hover:text-[#F2E7CC] cursor-pointer"
          >
            Gerenciar no painel Equipe
          </button>
        </div>
      )}

      <Header
        selectedCount={totalSelectedUnits}
        showSpecialsLink={effectiveIsMenuVisible && hasSpecialsSection}
        showMenuLinks={effectiveIsMenuVisible}
        onOrderClick={() => scrollToSection('pedido')}
      />

      <main>
        {/* Hero Section */}
        <section id="inicio" className="bg-[#FAF4E4] pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-12">
              <div className="flex min-w-0 flex-col justify-center lg:col-span-6">
                <div className="flex items-center gap-3">
                  <CaatingaLogoMark className="h-12 w-12 shrink-0" />
                  <p className="text-base sm:text-[1.0625rem] font-bold tracking-[0.01em] text-[#B42323]">
                    Alma do Sertão Cearense
                  </p>
                </div>

                <h1 className="mt-4 font-display text-[clamp(2.45rem,4.6vw,4rem)] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#2E1612] [text-wrap:balance]">
                  Comida caseira com raízes no sertão e{' '}
                  <em className="font-bold italic text-[#B42323]">acolhimento de verdade</em>
                </h1>

                <p className="mt-5 max-w-xl text-[18px] leading-[1.64] text-[#4A2B24] sm:text-[20px]">
                  Pratos preparados na hora com proteínas, guarnições, saladas e frutas, bebidas e sobremesas — além de especiais em dias selecionados.
                </p>

                {/* Oculta o botão "Ver cardápio de hoje" quando o cardápio não estiver visível */}
                {effectiveIsMenuVisible && (
                  <div className="mt-8 flex flex-wrap items-center gap-5">
                    <a
                      href="#cardapio"
                      className="inline-flex min-h-[52px] items-center gap-2.5 rounded-md border border-[#2E1612] bg-[#B42323] px-6 py-3 text-[17px] font-semibold text-white shadow-[3px_3px_0_#2E1612] transition-colors duration-150 hover:bg-[#8F1A1A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]"
                    >
                      <span>Ver cardápio de hoje</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>

              <div className="min-w-0 lg:col-span-6">
                <div className="flex h-full flex-col overflow-hidden rounded-lg border-2 border-[#2E1612] bg-[#F2E7CC] p-2.5 shadow-[6px_6px_0_#2E1612] sm:p-3">
                  <div className="flex-1 overflow-hidden rounded border border-[#2E1612]/40 bg-[#FAF4E4]">
                    <ResilientImage
                      src={RESTAURANT_INFO.xiloSertaoImage}
                      alt="Xilogravura artesanal inspirada no sertão cearense com sol, monólitos de Quixadá, mandacaru e panela de barro no fogo"
                      title="Xilogravura do Sertão Cearense — Mangusta Restaurante"
                      className="aspect-[4/3] h-full w-full object-cover lg:aspect-auto"
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 px-1 text-[15px] sm:text-base font-semibold text-[#4A2B24]">
                    <span className="inline-flex items-center gap-1.5">
                      <CactusIcon className="h-4 w-4 shrink-0" />
                      <span>Cozinha com tempero sertanejo</span>
                    </span>
                    <span className="text-[#B42323]">Salão &amp; Delivery</span>
                  </div>
                </div>
              </div>
            </div>

            <CaatingaMotifDivider className="mt-12" />

            {/* Full-width 4-column summary strip directly below hero split */}
            <div className="mt-8 grid grid-cols-1 divide-y divide-[#2E1612]/20 rounded-lg border-2 border-[#2E1612] bg-[#FAF4E4] shadow-[4px_4px_0_rgba(46,22,18,0.12)] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              <div className="p-5 sm:p-6">
                <p className="text-[15px] sm:text-base font-bold text-[#5E4239]">Cardápio Completo</p>
                <p className="mt-1.5 font-display text-[1.35rem] sm:text-[1.45rem] font-extrabold leading-snug text-[#2E1612]">
                  5 Categorias Diárias
                </p>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-[15px] sm:text-base font-bold text-[#B42323]">Especial da Semana</p>
                <p className="mt-1.5 font-display text-[1.35rem] sm:text-[1.45rem] font-extrabold leading-snug text-[#2E1612]">
                  {todaySpecials.length > 0
                    ? `Hoje: ${todaySpecials.map((s) => s.name).join(' · ')}`
                    : filledSpecialDays.length > 0
                      ? filledSpecialDays.map((d) => d.shortLabel).join(' · ')
                      : 'Dias selecionados'}
                </p>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-[15px] sm:text-base font-bold text-[#5E4239]">Self-Service no Salão</p>
                <p className="mt-1.5 font-display text-[1.35rem] sm:text-[1.45rem] font-extrabold leading-snug text-[#2E1612] tabular-nums">
                  11h00 às 14h00
                </p>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-[15px] sm:text-base font-bold text-[#B42323]">Delivery WhatsApp</p>
                <p className="mt-1.5 font-display text-[1.35rem] sm:text-[1.45rem] font-extrabold leading-snug text-[#2E1612] tabular-nums">
                  {openHourStr} às {DELIVERY_CLOSE_LABEL}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Exibe cardápio, especiais e opções de pedido conforme effectiveIsMenuVisible */}
        {effectiveIsMenuVisible ? (
          <>
            {/* Weekly Specials */}
            <WeekendSpecials
              weeklySpecials={weeklySpecials}
              todayDayKey={timeInfo.dayOfWeekKey}
              todaySpecials={todaySpecials}
              selectedItemIds={selectedItemIds}
              isAdmin={isAdmin}
              onToggleSpecialItem={handleToggleSpecialItemFromSection}
              onOpenAdminSpecials={() => setAdminModalOpen(true)}
            />

            {/* Full Interactive Menu */}
            <MenuSection
              items={activeMenuItems}
              dailyMeta={dailyMeta}
              timeInfo={timeInfo}
              isAfterOpeningHour={effectiveIsAfterOpeningHour}
              isAfterClosingTime={effectiveIsAfterClosingTime}
              isAfterSalonClose={effectiveIsAfterSalonClose}
              deliveryOpenHour={deliveryOpenHour}
              quentinhaPrices={quentinhaPrices}
              proteinaKgPrice={proteinaKgPrice}
              availableModes={availableModes}
              activeOrderMode={activeOrderMode}
              onSelectOrderMode={handleSelectOrderMode}
              selectedItemIds={selectedItemIds}
              proteinPortions={proteinPortions}
              proteinGrams={proteinGrams}
              extraQuantities={extraQuantities}
              totalProteinPortions={totalProteinPortions}
              maxProteins={maxProteins}
              selectedGuarnicoesCount={selectedGuarnicoesCount}
              selectedSaladasCount={selectedSaladasCount}
              selectionNotice={selectionNotice}
              onToggleItem={handleToggleItem}
              onAdjustProteinPortion={handleAdjustProteinPortion}
              onSetProteinWeight={handleSetProteinWeight}
              onAdjustExtraQuantity={handleAdjustExtraQuantity}
              onGoToOrder={() => scrollToSection('pedido')}
            />

            {/* WhatsApp Order Builder & Hospitality */}
            <WhatsAppOrderSection
              menuItems={activeMenuItems}
              dailyMeta={dailyMeta}
              timeInfo={timeInfo}
              isAfterOpeningHour={effectiveIsAfterOpeningHour}
              isAfterClosingTime={effectiveIsAfterClosingTime}
              isAfterSalonClose={effectiveIsAfterSalonClose}
              isDeliveryUnlocked={effectiveIsDeliveryUnlocked}
              deliveryOpenHour={deliveryOpenHour}
              deliveryFeePerKm={deliveryFeePerKm}
              quentinhaPrices={quentinhaPrices}
              proteinaKgPrice={proteinaKgPrice}
              availableModes={availableModes}
              activeOrderMode={activeOrderMode}
              onSelectOrderMode={handleSelectOrderMode}
              selectedItemIds={selectedItemIds}
              proteinPortions={proteinPortions}
              proteinGrams={proteinGrams}
              extraQuantities={extraQuantities}
              totalProteinPortions={totalProteinPortions}
              maxProteins={maxProteins}
              onToggleItem={handleToggleItem}
              onAdjustProteinPortion={handleAdjustProteinPortion}
              onSetProteinWeight={handleSetProteinWeight}
              onAdjustExtraQuantity={handleAdjustExtraQuantity}
              todaySpecials={todaySpecials}
              selectionNotice={selectionNotice}
              onResetSelection={handleResetSelection}
              onGoToMenu={() => scrollToSection('cardapio')}
            />
          </>
        ) : (
          /* Painel amigável exibido quando o cardápio não está publicado ou após o encerramento */
          <section
            aria-label="Cardápio em preparação"
            className="border-t-2 border-[#2E1612]/20 bg-[#FAF4E4] py-14 lg:py-18"
          >
            <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
              <div className="rounded-lg border-2 border-[#2E1612] bg-[#FAF4E4] p-7 text-center shadow-[5px_5px_0_rgba(46,22,18,0.16)] sm:p-10">
                <div className="mx-auto inline-flex items-center gap-2 rounded-md border border-[#B42323]/30 bg-[#B42323]/10 px-3.5 py-1.5 text-[15px] font-bold text-[#B42323]">
                  <CactusIcon className="h-4 w-4 shrink-0" />
                  <span>Cozinha do Mangusta</span>
                </div>
                <h2 className="mt-4 font-display text-[1.75rem] sm:text-[2.15rem] font-extrabold leading-[1.15] text-[#2E1612] [text-wrap:balance]">
                  {dailyMeta?.isPublished && effectiveIsAfterSalonClose
                    ? `Nosso atendimento de hoje encerrou às ${SALON_CLOSE_LABEL}. Voltamos amanhã ou fale conosco no WhatsApp!`
                    : 'Estamos preparando o cardápio de hoje. Volte em breve ou fale conosco no WhatsApp!'}
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-[17px] leading-relaxed text-[#4A2B24]">
                  {dailyMeta?.isPublished && effectiveIsAfterSalonClose
                    ? 'Agradecemos a preferência! Amanhã divulgaremos o novo cardápio a partir do início do expediente.'
                    : 'Assim que a nossa cozinha finalizar os pratos do dia, as opções estarão disponíveis aqui. Se preferir, chame nossa equipe diretamente pelo WhatsApp.'}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
                  <a
                    href={`https://api.whatsapp.com/send?phone=${RESTAURANT_INFO.whatsappNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center gap-2.5 rounded-md border border-[#2E1612] bg-[#B42323] px-6 py-2.5 text-[16.5px] font-semibold text-white shadow-[3px_3px_0_#2E1612] transition-colors duration-150 hover:bg-[#8F1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]"
                  >
                    <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Falar no WhatsApp ({RESTAURANT_INFO.phoneDisplay})</span>
                  </a>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Location & Visit Section */}
        <section id="localizacao" className="border-t-2 border-[#2E1612]/20 bg-[#FAF4E4] py-16 lg:py-20">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
            <div className="overflow-hidden rounded-lg border-2 border-[#2E1612] bg-[#F2E7CC] p-2 shadow-[5px_5px_0_rgba(46,22,18,0.16)] sm:p-3">
              <div className="overflow-hidden rounded border border-[#2E1612]/35 bg-[#FAF4E4]">
                <ResilientImage
                  src={RESTAURANT_INFO.xiloPanoramaImage}
                  alt="Painel em xilogravura do sertão cearense com mandacarus, sol nascente e panelas de barro"
                  title="Tradição do Sertão Cearense"
                  className="aspect-[16/6] w-full object-cover"
                />
              </div>
              <div className="mt-2.5 flex items-center gap-2 px-1 text-[15px] sm:text-base font-semibold text-[#4A2B24]">
                <span className="inline-flex items-center gap-1.5">
                  <CactusIcon className="h-4 w-4 shrink-0" />
                  <span>Raízes no Sertão Cearense</span>
                </span>
              </div>
            </div>

            <div className="grid gap-8 rounded-lg border-2 border-[#2E1612] bg-[#FAF4E4] p-6 shadow-[5px_5px_0_rgba(46,22,18,0.14)] sm:p-10 lg:grid-cols-12 lg:items-center">
              <div className="min-w-0 lg:col-span-7">
                <p className="inline-flex items-center gap-2 text-base sm:text-[1.0625rem] font-bold text-[#B42323]">
                  <CactusIcon className="h-4 w-4 shrink-0" />
                  <span>Hospitalidade Cearense</span>
                </p>
                <h2 className="mt-2 font-display text-[2rem] sm:text-[2.45rem] font-extrabold leading-[1.12] tracking-[-0.02em] text-[#2E1612] [text-wrap:balance]">
                  Esperamos você no Mangusta Restaurante
                </h2>
                <p className="mt-3 max-w-xl text-[17.5px] sm:text-[19px] leading-[1.65] text-[#4A2B24]">
                  Estamos de portas abertas no bairro José Bonifácio em Fortaleza para o seu almoço em família, no intervalo do trabalho ou para pedidos rápidos pelo WhatsApp a partir das{' '}
                  <span className="font-semibold text-[#2E1612] tabular-nums">{openHourStr}</span>.
                </p>

                <div className="mt-6 flex flex-wrap gap-4">
                  <a
                    href={RESTAURANT_INFO.googleShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] max-w-full items-center gap-2 rounded-md border border-[#2E1612] bg-[#B42323] px-5 py-2.5 text-[16.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#8F1A1A]"
                  >
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Ver Localização no Google</span>
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>

                  <a
                    href={`https://api.whatsapp.com/send?phone=${RESTAURANT_INFO.whatsappNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-md border-2 border-[#2E1612]/40 bg-[#F2E7CC]/60 px-5 py-2.5 text-[16.5px] font-semibold text-[#2E1612] transition-colors duration-150 hover:border-[#B42323] whitespace-nowrap"
                  >
                    <Phone className="h-4 w-4 text-[#B42323]" aria-hidden="true" />
                    <span className="tabular-nums">{RESTAURANT_INFO.phoneDisplay}</span>
                  </a>
                </div>
              </div>

              <div className="min-w-0 space-y-5 border-t border-[#2E1612]/20 pt-6 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                <div className="overflow-hidden rounded-md border border-[#2E1612]/40 bg-[#F2E7CC]">
                  <ResilientImage
                    src={RESTAURANT_INFO.heroImage}
                    alt="Buffet self-service do Mangusta Restaurante com panelas de barro, carnes assadas e acompanhamentos"
                    title="Buffet Mangusta Restaurante"
                    className="aspect-[16/9] w-full object-cover"
                  />
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="mt-1 h-5 w-5 shrink-0 text-[#B42323]" aria-hidden="true" />
                  <div>
                    <p className="text-[17px] font-bold text-[#2E1612]">Horário de Funcionamento</p>
                    <p className="mt-0.5 text-[16.5px] text-[#4A2B24] tabular-nums">
                      {RESTAURANT_INFO.hours}
                    </p>
                    <p className="mt-1 text-[15.5px] font-semibold text-[#B42323] tabular-nums">
                      Delivery das {openHourStr} às {DELIVERY_CLOSE_LABEL} · Salão até {SALON_CLOSE_LABEL}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t-2 border-[#2E1612]/20 bg-[#F2E7CC]/80 py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <CaatingaLogoMark className="h-11 w-11 shrink-0" />
            <div>
              <p className="font-display text-[1.35rem] font-extrabold text-[#2E1612]">
                {RESTAURANT_INFO.name}
              </p>
              <p className="mt-0.5 text-[16px] leading-relaxed text-[#4A2B24]">
                {RESTAURANT_INFO.address} · {RESTAURANT_INFO.city}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[16.5px] font-medium text-[#4A2B24]">
            {/* Oculta links de cardápio, especiais e pedido do Footer quando não visível */}
            {effectiveIsMenuVisible && hasSpecialsSection && (
              <a href="#especiais" className="hover:text-[#2E1612] whitespace-nowrap">
                Especial da Semana
              </a>
            )}
            {effectiveIsMenuVisible && (
              <>
                <a
                  href="#cardapio"
                  className="hover:text-[#2E1612] whitespace-nowrap"
                >
                  Cardápio
                </a>
                <a
                  href="#pedido"
                  className="hover:text-[#2E1612] whitespace-nowrap"
                >
                  Pedir no WhatsApp
                </a>
              </>
            )}
            <a
              href={RESTAURANT_INFO.googleShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#2E1612] whitespace-nowrap"
            >
              Perfil no Google
            </a>
            <button
              type="button"
              onClick={() => setAdminModalOpen(true)}
              className="font-semibold text-[#B42323] underline decoration-[#B42323]/50 underline-offset-4 hover:text-[#8F1A1A] whitespace-nowrap cursor-pointer"
            >
              Equipe
            </button>
          </div>
        </div>
        <div className="mx-auto mt-6 max-w-6xl border-t border-[#2E1612]/15 px-4 pt-5 text-center sm:px-6 lg:px-8">
          <p className="text-[15.5px] text-[#4A2B24]">
            Feito por{' '}
            <a
              href="https://globalsiem.online"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#B42323] underline decoration-[#B42323]/50 underline-offset-4 hover:text-[#8F1A1A]"
            >
              globalsiem.online
            </a>
          </p>
        </div>
      </footer>

      <DailyMenuAdminModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        timeInfo={timeInfo}
        userEmail={user?.email ?? null}
        isAdmin={isAdmin}
        dailyMeta={dailyMeta}
        allTodayItems={allTodayItems}
        displayTodayItems={displayTodayItems}
        missingDefaultCount={missingDefaultCount}
        weeklySpecials={weeklySpecials}
        saving={saving}
        togglingItemId={togglingItemId}
        adminError={adminError}
        onSignIn={signInAdmin}
        onSignOut={signOutAdmin}
        onPublishSeed={publishMenuFromSeed}
        onCopyYesterday={copyYesterdayMenu}
        onUpdateMeta={updateDailyMeta}
        onToggleItem={toggleItemAvailability}
        onUpdateItemPrice={updateItemPrice}
        onUpdateItem={updateDailyItem}
        onAddItem={addDailyItem}
        onRemoveItem={removeDailyItem}
        onSyncDefaults={syncMissingDefaultItems}
        onSaveWeeklySpecials={saveWeeklySpecials}
        authorizedUsers={authorizedUsers}
        onAddAuthorizedUser={addAuthorizedUser}
        onUpdateAuthorizedUser={updateAuthorizedUser}
        onRemoveAuthorizedUser={removeAuthorizedUser}
        debugSettings={debugSettings}
        onToggleDebugMode={saveDebugSettings}
      />
    </div>
  );
}
