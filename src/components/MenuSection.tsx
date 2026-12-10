import {CalendarClock, Minus, Plus, X} from 'lucide-react';
import {
  CATEGORY_META,
  CATEGORY_PLURALS,
  DELIVERY_CLOSE_LABEL,
  MAX_GUARNICOES,
  MAX_SALADAS_FRUTAS,
  QUENTINHA_SIZE_LABELS,
  QUENTINHA_SIZE_NOTES,
  RESTAURANT_INFO,
  SALON_CLOSE_LABEL,
  formatBRL,
  formatWeightLabel,
  type FortalezaTimeInfo,
  type MenuCategory,
  type MenuItem,
  type OrderMode,
  type QuentinhaPrices,
} from '../data/menuData';
import type {DailyMenuMeta} from '../hooks/useDailyMenu';
import {CactusIcon} from './CaatingaLogoMark';
import {ResilientImage} from './ResilientImage';

interface MenuSectionProps {
  items: MenuItem[];
  dailyMeta: DailyMenuMeta | null;
  timeInfo: FortalezaTimeInfo;
  isAfterOpeningHour: boolean;
  isAfterClosingTime: boolean;
  isAfterSalonClose: boolean;
  deliveryOpenHour: number;
  quentinhaPrices: QuentinhaPrices;
  proteinaKgPrice: number;
  availableModes: OrderMode[];
  activeOrderMode: OrderMode | null;
  onSelectOrderMode: (mode: OrderMode) => void;
  selectedItemIds: string[];
  proteinPortions: Record<string, number>;
  proteinGrams: Record<string, number>;
  extraQuantities: Record<string, number>;
  totalProteinPortions: number;
  maxProteins: number;
  selectedGuarnicoesCount: number;
  selectedSaladasCount: number;
  selectionNotice: string | null;
  onToggleItem: (itemId: string) => void;
  onAdjustProteinPortion: (itemId: string, delta: number) => void;
  onSetProteinWeight: (itemId: string, grams: number) => void;
  onAdjustExtraQuantity: (itemId: string, delta: number) => void;
  onGoToOrder: () => void;
}

const CATEGORIES: MenuCategory[] = ['proteinas', 'guarnicoes', 'saladas', 'bebidas', 'sobremesas'];

export function MenuSection({
  items,
  dailyMeta,
  timeInfo,
  isAfterOpeningHour,
  isAfterClosingTime,
  isAfterSalonClose,
  deliveryOpenHour,
  quentinhaPrices,
  proteinaKgPrice,
  availableModes,
  activeOrderMode,
  onSelectOrderMode,
  selectedItemIds,
  proteinPortions,
  proteinGrams,
  extraQuantities,
  totalProteinPortions,
  maxProteins,
  selectedGuarnicoesCount,
  selectedSaladasCount,
  selectionNotice,
  onToggleItem,
  onAdjustProteinPortion,
  onSetProteinWeight,
  onAdjustExtraQuantity,
  onGoToOrder,
}: MenuSectionProps) {
  const isProteinaKgMode = activeOrderMode === 'proteina_kg';
  const isServiceClosedToday = isAfterClosingTime && isAfterSalonClose;
  const openHourStr = `${String(deliveryOpenHour).padStart(2, '0')}h00`;

  return (
    <section id="cardapio" className="border-t-2 border-[#2E1612]/20 bg-[#FAF4E4] py-16 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="min-w-0 lg:col-span-5 lg:sticky lg:top-24">
            <p className="inline-flex items-center gap-2 text-base sm:text-[1.0625rem] font-bold text-[#B42323]">
              <CactusIcon className="h-4 w-4 shrink-0" />
              <span>Cardápio de Hoje</span>
            </p>
            <h2 className="mt-2 font-display text-[2rem] font-extrabold leading-[1.12] tracking-[-0.02em] text-[#2E1612] sm:text-[2.45rem] [text-wrap:balance]">
              Proteínas, guarnições, saladas e frutas, bebidas e sobremesas
            </h2>
            <p className="mt-4 text-[17.5px] sm:text-[19px] leading-[1.65] text-[#4A2B24]">
              {dailyMeta?.isPublished && dailyMeta.dailyNote
                ? dailyMeta.dailyNote
                : 'Escolha a modalidade abaixo e marque os itens do seu pedido diretamente nos cartões.'}
            </p>

            {/* Interactive Type / Size Selector synced with Order Builder */}
            {availableModes.length > 0 && (
              <div className="mt-5">
                <p className="text-base font-bold text-[#2E1612]">
                  Escolha como deseja montar seu pedido:
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  {availableModes.map((mode) => {
                    const active = activeOrderMode === mode;
                    const isKg = mode === 'proteina_kg';
                    const title = isKg ? 'Só a Proteína (por kg)' : QUENTINHA_SIZE_LABELS[mode];
                    const priceText = isKg
                      ? proteinaKgPrice > 0
                        ? `${formatBRL(proteinaKgPrice)}/kg`
                        : 'Por kg'
                      : formatBRL(quentinhaPrices[mode]);
                    const noteText = isKg
                      ? 'Apenas carnes ou peixes (venda avulsa pelo peso a partir de 100 g), sem guarnições nem saladas e frutas.'
                      : QUENTINHA_SIZE_NOTES[mode];

                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onSelectOrderMode(mode)}
                        aria-pressed={active}
                        className={`min-w-0 rounded-lg border-2 px-4 py-3.5 text-left text-[15.5px] transition-colors cursor-pointer ${
                          active
                            ? 'border-[#2E1612] bg-[#B42323] text-white shadow-[3px_3px_0_#2E1612]'
                            : 'border-[#2E1612]/30 bg-[#F2E7CC]/60 text-[#2E1612] hover:border-[#B42323]'
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                          <span className="font-bold">{title}</span>
                          <span className="text-[17px] sm:text-lg font-extrabold tabular-nums">{priceText}</span>
                        </div>
                        <span
                          className={`mt-1 block text-[14.5px] sm:text-[15px] leading-relaxed ${
                            active ? 'text-white/95' : 'text-[#4A2B24]'
                          }`}
                        >
                          {noteText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectionNotice && (
              <div
                role="status"
                className="mt-3 rounded-lg border-2 border-[#B42323]/40 bg-[#B42323]/[0.08] px-4 py-3 text-[15.5px] font-medium text-[#8F1A1A]"
              >
                {selectionNotice}
              </div>
            )}

            {/* Daily publication & clock context */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-b border-[#2E1612]/20 py-3.5 text-[16px] font-medium text-[#4A2B24]">
              <div className="inline-flex items-center gap-2">
                <CalendarClock
                  className="h-4 w-4 shrink-0 text-[#B42323]"
                  aria-hidden="true"
                />
                <span
                  className={`tabular-nums ${
                    isServiceClosedToday ? 'font-bold text-[#B42323]' : ''
                  }`}
                >
                  {isAfterClosingTime
                    ? isAfterSalonClose
                      ? `Atendimento encerrado hoje · Agora ${timeInfo.timeFormatted}`
                      : `Delivery encerrado (${DELIVERY_CLOSE_LABEL}) · Salão aberto até ${SALON_CLOSE_LABEL}`
                    : dailyMeta?.isPublished
                      ? `Cardápio de hoje publicado (${timeInfo.dateKey}) · Agora ${timeInfo.timeFormatted}`
                      : isAfterOpeningHour
                        ? `Cardápio disponível · Agora ${timeInfo.timeFormatted}`
                        : `Atualização diária às ${openHourStr} · Agora ${timeInfo.timeFormatted}`}
                </span>
              </div>
            </div>

            <div className="mt-6 overflow-hidden rounded-lg border-2 border-[#2E1612] bg-[#F2E7CC] shadow-[4px_4px_0_rgba(46,22,18,0.14)]">
              <div className="aspect-[4/3] w-full">
                <ResilientImage
                  src={RESTAURANT_INFO.menuShowcaseImage}
                  alt="Pratos com proteínas de frango, porco e gado, farofa de cuscuz, macarrão, feijão e salada de batata"
                  title="Cardápio Caseiro do Dia"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-col gap-3 border-t-2 border-[#2E1612]/20 bg-[#FAF4E4] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0 text-[17px] text-[#4A2B24]">
                  <span className="font-bold text-[#2E1612] tabular-nums">
                    {selectedItemIds.length}
                  </span>{' '}
                  {selectedItemIds.length === 1 ? 'item selecionado' : 'itens selecionados'}
                  {activeOrderMode && (
                    <span className="block text-[15px] text-[#5E4239]">
                      {isProteinaKgMode
                        ? 'Modalidade: Só a Proteína (kg)'
                        : `${QUENTINHA_SIZE_LABELS[activeOrderMode]} · ${totalProteinPortions}/${maxProteins} ${
                            maxProteins === 1 ? 'proteína' : 'proteínas'
                          }`}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onGoToOrder}
                  className="inline-flex min-h-[46px] w-full items-center justify-center rounded-md border border-[#2E1612] bg-[#B42323] px-4 py-2.5 text-[16px] font-semibold text-white transition-colors duration-150 hover:bg-[#8F1A1A] sm:w-auto sm:whitespace-nowrap sm:shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]"
                >
                  Finalizar no WhatsApp
                </button>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-7">
            <div className="space-y-10">
              {CATEGORIES.map((cat, catIndex) => {
                const catItems = items.filter((item) => item.category === cat);
                if (catItems.length === 0) {
                  return null;
                }

                const isBlockedInKgMode =
                  isProteinaKgMode && (cat === 'guarnicoes' || cat === 'saladas');
                const isExtraCat = cat === 'bebidas' || cat === 'sobremesas';
                const extraCatUnits = isExtraCat
                  ? catItems.reduce(
                      (sum, item) =>
                        selectedItemIds.includes(item.id)
                          ? sum + Math.max(1, extraQuantities[item.id] ?? 1)
                          : sum,
                      0
                    )
                  : 0;

                return (
                  <div key={cat}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#2E1612]/20 pb-3">
                      <div>
                        <h3 className="flex items-center gap-2 font-display text-[1.65rem] sm:text-[1.9rem] font-extrabold leading-tight tracking-[-0.015em] text-[#2E1612]">
                          <span className="text-[17px] font-bold text-[#B42323] tabular-nums">
                            0{catIndex + 1}
                          </span>
                          <CactusIcon className="h-5 w-5 shrink-0" />
                          <span>{CATEGORY_PLURALS[cat]}</span>
                        </h3>
                        {cat === 'proteinas' && (
                          <p className="mt-1.5 text-[16px] font-semibold leading-snug text-[#4A2B24] tabular-nums">
                            {isProteinaKgMode
                              ? `Só a Proteína (${formatBRL(proteinaKgPrice)}/kg padrão): escolha apenas carnes/peixes e defina o peso em gramas.`
                              : maxProteins === 1
                                ? `Quentinha P: escolha 1 proteína para acompanhar seu prato (${totalProteinPortions}/1 escolhida)`
                                : `Quentinha M: escolha até ${maxProteins} proteínas — pode repetir a mesma (${totalProteinPortions}/${maxProteins} escolhidas)`}
                          </p>
                        )}
                        {!isProteinaKgMode && cat === 'guarnicoes' && (
                          <p className="mt-1.5 text-[16px] font-semibold leading-snug text-[#4A2B24] tabular-nums">
                            Escolha até {MAX_GUARNICOES} guarnições ({selectedGuarnicoesCount}/{MAX_GUARNICOES})
                          </p>
                        )}
                        {!isProteinaKgMode && cat === 'saladas' && (
                          <p className="mt-1.5 text-[16px] font-semibold leading-snug text-[#4A2B24] tabular-nums">
                            Escolha até {MAX_SALADAS_FRUTAS} itens de saladas e frutas ({selectedSaladasCount}/{MAX_SALADAS_FRUTAS})
                          </p>
                        )}
                        {isExtraCat && (
                          <p className="mt-1.5 text-[16px] font-semibold leading-snug text-[#4A2B24] tabular-nums">
                            Pode escolher quantos itens e unidades quiser
                            {extraCatUnits > 0
                              ? ` · ${extraCatUnits} ${extraCatUnits === 1 ? 'unidade selecionada' : 'unidades selecionadas'}`
                              : ''}
                          </p>
                        )}
                        {isBlockedInKgMode && (
                          <p className="mt-1.5 text-[16px] font-semibold leading-snug text-[#B42323]">
                            Não disponível no modo Só a Proteína (nessa opção você compra apenas carnes/peixes por peso).
                          </p>
                        )}
                      </div>
                      <span className="text-[15.5px] font-semibold text-[#5E4239] tabular-nums">
                        {catItems.length} {catItems.length === 1 ? 'item' : 'itens'}
                      </span>
                    </div>

                    {catItems.length === 0 ? (
                      <p className="mt-4 text-[17px] text-[#4A2B24]">
                        Nenhum item disponível nesta categoria no momento.
                      </p>
                    ) : (
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        {catItems.map((item) => {
                          const isSelected = selectedItemIds.includes(item.id);
                          const isUnavailable = !item.available;
                          const isProtein = item.category === 'proteinas';
                          const isExtraItem =
                            item.category === 'bebidas' || item.category === 'sobremesas';
                          const portion = Math.max(1, proteinPortions[item.id] ?? 1);
                          const extraQty = Math.max(1, extraQuantities[item.id] ?? 1);
                          const grams = Math.max(100, proteinGrams[item.id] ?? 500);
                          const canRepeat = !isProteinaKgMode && maxProteins > 1;
                          const canAddMoreProtein = totalProteinPortions < maxProteins;

                          return (
                            <div
                              key={item.id}
                              className={`flex min-w-0 flex-col justify-between rounded-lg border-2 p-5 transition-colors duration-150 ${
                                isUnavailable || isBlockedInKgMode
                                  ? 'border-[#2E1612]/20 bg-[#F2E7CC]/60 opacity-75'
                                  : isSelected
                                    ? 'border-[#B42323] bg-[#B42323]/[0.07]'
                                    : 'border-[#2E1612]/25 bg-[#FAF4E4] hover:border-[#B42323]'
                              }`}
                            >
                              <div>
                                <div className="flex items-start justify-between gap-3">
                                  <span className="text-[15px] sm:text-[15.5px] font-semibold tracking-[0.01em] text-[#5E4239]">
                                    {item.preparation || item.categoryLabel || CATEGORY_META[item.category].singular}
                                  </span>
                                </div>

                                <div className="mt-1.5 flex items-start justify-between gap-2.5">
                                  <h4
                                    className={`flex min-w-0 items-start gap-2 font-display text-[1.4rem] sm:text-[1.5rem] font-bold leading-snug tracking-[-0.015em] ${
                                      isUnavailable
                                        ? 'text-[#5E4239] line-through'
                                        : 'text-[#2E1612]'
                                    }`}
                                  >
                                    <CactusIcon className="mt-[5px] h-[19px] w-[19px] shrink-0" />
                                    <span className="min-w-0">
                                      {isProtein && !isProteinaKgMode && isSelected && portion > 1
                                        ? `${portion}× ${item.name}`
                                        : isExtraItem && isSelected && extraQty > 1
                                          ? `${extraQty}× ${item.name}`
                                          : item.name}
                                    </span>
                                  </h4>
                                  {typeof item.price === 'number' && item.price > 0 && (
                                    <span className="mt-0.5 shrink-0 font-display text-[1.2rem] font-extrabold text-[#B42323] tabular-nums">
                                      {formatBRL(item.price)}
                                      {item.category === 'proteinas' ? '/kg' : ''}
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="mt-2 text-[16.5px] sm:text-[17px] leading-[1.62] text-[#4A2B24]">
                                    {item.description}
                                  </p>
                                )}
                              </div>

                              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
                                {isUnavailable ? (
                                  <span className="text-[16px] font-semibold text-[#B42323]">
                                    Esgotado hoje
                                  </span>
                                ) : isBlockedInKgMode ? (
                                  <span className="text-[16px] font-medium text-[#5E4239]">
                                    Indisponível no modo Só Proteína
                                  </span>
                                ) : isProtein && isSelected && canRepeat ? (
                                  <div className="flex w-full items-center justify-between gap-2.5">
                                    <div className="flex items-center gap-2.5">
                                      <div className="inline-flex items-center rounded-md border border-[#2E1612]/35 bg-[#FAF4E4]">
                                        <button
                                          type="button"
                                          onClick={() => onAdjustProteinPortion(item.id, -1)}
                                          aria-label={`Diminuir porção de ${item.name}`}
                                          className="flex h-10 w-10 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                                        >
                                          <Minus className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                        <span className="w-10 text-center text-[16px] font-bold text-[#2E1612] tabular-nums">
                                          {portion}×
                                        </span>
                                        <button
                                          type="button"
                                          disabled={!canAddMoreProtein}
                                          onClick={() => onAdjustProteinPortion(item.id, 1)}
                                          aria-label={`Repetir ${item.name}`}
                                          className="flex h-10 w-10 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                        >
                                          <Plus className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                      </div>
                                      <span className="text-[16px] font-semibold text-[#B42323]">
                                        {portion > 1 ? 'Repetida' : 'Pode repetir'}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onToggleItem(item.id)}
                                      aria-label={`Remover ${item.name}`}
                                      title={`Remover ${item.name}`}
                                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#2E1612]/25 bg-[#FAF4E4] text-[#5E4239] hover:border-[#B42323] hover:text-[#B42323] cursor-pointer"
                                    >
                                      <X className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                  </div>
                                ) : isProtein && isSelected && isProteinaKgMode ? (
                                  <div className="flex w-full items-center justify-between gap-2">
                                    <div className="inline-flex items-center rounded-md border border-[#2E1612]/35 bg-[#FAF4E4]">
                                      <button
                                        type="button"
                                        onClick={() => onSetProteinWeight(item.id, grams - 100)}
                                        aria-label={`Diminuir 100g de ${item.name}`}
                                        className="flex h-10 w-10 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                                      >
                                        <Minus className="h-4 w-4" aria-hidden="true" />
                                      </button>
                                      <span className="min-w-[66px] px-1.5 text-center text-[16px] font-bold text-[#2E1612] tabular-nums">
                                        {formatWeightLabel(grams)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onSetProteinWeight(item.id, grams + 100)}
                                        aria-label={`Aumentar 100g de ${item.name}`}
                                        className="flex h-10 w-10 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                                      >
                                        <Plus className="h-4 w-4" aria-hidden="true" />
                                      </button>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onToggleItem(item.id)}
                                      aria-label={`Remover ${item.name}`}
                                      title={`Remover ${item.name}`}
                                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#2E1612]/25 bg-[#FAF4E4] text-[#5E4239] hover:border-[#B42323] hover:text-[#B42323] cursor-pointer"
                                    >
                                      <X className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                  </div>
                                ) : isExtraItem && isSelected ? (
                                  <div className="flex w-full flex-wrap items-center justify-between gap-2.5">
                                    <div className="flex flex-wrap items-center gap-2.5">
                                      <div className="inline-flex items-center rounded-md border border-[#2E1612]/35 bg-[#FAF4E4]">
                                        <button
                                          type="button"
                                          onClick={() => onAdjustExtraQuantity(item.id, -1)}
                                          aria-label={`Diminuir quantidade de ${item.name}`}
                                          className="flex h-10 w-10 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                                        >
                                          <Minus className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                        <span className="w-10 text-center text-[16px] font-bold text-[#2E1612] tabular-nums">
                                          {extraQty}×
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => onAdjustExtraQuantity(item.id, 1)}
                                          aria-label={`Aumentar quantidade de ${item.name}`}
                                          className="flex h-10 w-10 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                                        >
                                          <Plus className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                      </div>
                                      <span className="text-[16px] font-semibold text-[#B42323] tabular-nums">
                                        {typeof item.price === 'number' && item.price > 0
                                          ? formatBRL(Math.round(item.price * extraQty * 100) / 100)
                                          : extraQty > 1
                                            ? `${extraQty} unidades`
                                            : 'Pode pedir mais de 1'}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onToggleItem(item.id)}
                                      aria-label={`Remover ${item.name}`}
                                      title={`Remover ${item.name}`}
                                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#2E1612]/25 bg-[#FAF4E4] text-[#5E4239] hover:border-[#B42323] hover:text-[#B42323] cursor-pointer"
                                    >
                                      <X className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                  </div>
                                ) : isSelected ? (
                                  <div className="flex w-full items-center justify-between gap-2">
                                    <span className="text-[16px] font-semibold text-[#B42323]">
                                      Selecionado para o pedido
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onToggleItem(item.id)}
                                      aria-label={`Remover ${item.name}`}
                                      title={`Remover ${item.name}`}
                                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#2E1612]/25 bg-[#FAF4E4] text-[#5E4239] hover:border-[#B42323] hover:text-[#B42323] cursor-pointer"
                                    >
                                      <X className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onToggleItem(item.id)}
                                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md border border-[#2E1612] bg-[#B42323] px-4 py-2 text-[15.5px] font-semibold text-white transition-colors duration-150 hover:bg-[#8F1A1A] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]"
                                  >
                                    Adicionar ao pedido
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
