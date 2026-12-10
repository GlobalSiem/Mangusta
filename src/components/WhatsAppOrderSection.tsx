import {useMemo, useState, type FormEvent} from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  CATEGORY_PLURALS,
  DELIVERY_CLOSE_LABEL,
  FREE_DELIVERY_KM,
  QUENTINHA_SIZE_LABELS,
  RESTAURANT_INFO,
  SALON_CLOSE_LABEL,
  WEEK_DAYS,
  calculateDeliveryFeeFromMeters,
  formatBRL,
  formatWeightLabel,
  type FortalezaTimeInfo,
  type MenuCategory,
  type MenuItem,
  type OrderMode,
  type QuentinhaPrices,
  type QuentinhaSizeId,
  type TodaySpecialProtein,
} from '../data/menuData';
import type {DailyMenuMeta} from '../hooks/useDailyMenu';
import {CactusIcon} from './CaatingaLogoMark';

interface WhatsAppOrderSectionProps {
  menuItems: MenuItem[];
  dailyMeta: DailyMenuMeta | null;
  timeInfo: FortalezaTimeInfo;
  isAfterOpeningHour: boolean;
  isAfterClosingTime: boolean;
  isAfterSalonClose: boolean;
  isDeliveryUnlocked: boolean;
  deliveryOpenHour: number;
  deliveryFeePerKm: number;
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
  onToggleItem: (itemId: string) => void;
  onAdjustProteinPortion: (itemId: string, delta: number) => void;
  onSetProteinWeight: (itemId: string, grams: number) => void;
  onAdjustExtraQuantity: (itemId: string, delta: number) => void;
  todaySpecials: TodaySpecialProtein[];
  selectionNotice: string | null;
  onResetSelection: () => void;
  onGoToMenu: () => void;
}

interface DistanceLookupResult {
  addressQueried: string;
  distanceMeters: number;
  durationMinutes: number;
  matchedAddress: string;
  source: 'route' | 'estimate';
}

type DeliveryMode = 'entrega' | 'retirada';
type PaymentMethod = 'Pix' | 'Cartão' | 'Dinheiro';

const WEIGHT_PRESETS_GRAMS = [250, 500, 750, 1000];

const ORDERED_CATEGORIES: MenuCategory[] = [
  'proteinas',
  'guarnicoes',
  'saladas',
  'bebidas',
  'sobremesas',
];

async function copyTextReliably(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below handles sandboxed iframes where navigator.clipboard is blocked
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const succeeded = document.execCommand('copy');
    document.body.removeChild(textarea);
    return succeeded;
  } catch {
    return false;
  }
}

export function WhatsAppOrderSection({
  menuItems,
  dailyMeta,
  timeInfo,
  isAfterOpeningHour,
  isAfterClosingTime,
  isAfterSalonClose,
  isDeliveryUnlocked,
  deliveryOpenHour,
  deliveryFeePerKm,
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
  onToggleItem,
  onAdjustProteinPortion,
  onSetProteinWeight,
  onAdjustExtraQuantity,
  todaySpecials,
  selectionNotice,
  onResetSelection,
  onGoToMenu,
}: WhatsAppOrderSectionProps) {
  const [customerName, setCustomerName] = useState('');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('entrega');
  const [address, setAddress] = useState('');
  const [addressReference, setAddressReference] = useState('');
  const [calculatingDistance, setCalculatingDistance] = useState(false);
  const [distanceLookup, setDistanceLookup] = useState<DistanceLookupResult | null>(null);
  const [distanceError, setDistanceError] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Pix');
  const [cashChangeFor, setCashChangeFor] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<{name?: string; address?: string; proteins?: string}>({});
  const [isReady, setIsReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [pixCopied, setPixCopied] = useState(false);

  const isProteinaKgMode = activeOrderMode === 'proteina_kg';
  const activeQuentinhaSize: QuentinhaSizeId | null =
    activeOrderMode && activeOrderMode !== 'proteina_kg' ? activeOrderMode : null;

  const selectedItems = useMemo(
    () => menuItems.filter((item) => selectedItemIds.includes(item.id)),
    [menuItems, selectedItemIds]
  );

  const selectedProteins = useMemo(
    () => selectedItems.filter((item) => item.category === 'proteinas'),
    [selectedItems]
  );

  const getProteinKgPrice = (item: MenuItem): number =>
    typeof item.price === 'number' && item.price > 0 ? item.price : proteinaKgPrice;

  const proteinKgSelections = useMemo(() => {
    if (!isProteinaKgMode) return [];
    return selectedProteins.map((item) => {
      const grams = Math.max(100, proteinGrams[item.id] ?? 500);
      const pricePerKg = getProteinKgPrice(item);
      const subtotal = Math.round(pricePerKg * (grams / 1000) * 100) / 100;
      return {
        item,
        grams,
        pricePerKg,
        subtotal,
      };
    });
  }, [isProteinaKgMode, selectedProteins, proteinGrams, proteinaKgPrice]);

  const quentinhaPrice = activeQuentinhaSize ? quentinhaPrices[activeQuentinhaSize] : 0;

  const baseSubtotal = useMemo(() => {
    if (isProteinaKgMode) {
      return (
        Math.round(proteinKgSelections.reduce((sum, entry) => sum + entry.subtotal, 0) * 100) / 100
      );
    }
    return quentinhaPrice;
  }, [isProteinaKgMode, proteinKgSelections, quentinhaPrice]);

  const pricedExtraSelections = useMemo(() => {
    return selectedItems
      .filter(
        (item) =>
          item.category !== 'proteinas' &&
          (item.category === 'bebidas' ||
            item.category === 'sobremesas' ||
            (item.price ?? 0) > 0) &&
          typeof item.price === 'number' &&
          item.price > 0
      )
      .map((item) => {
        const qty = Math.max(1, extraQuantities[item.id] ?? 1);
        const unitPrice = item.price ?? 0;
        return {
          item,
          qty,
          unitPrice,
          subtotal: Math.round(unitPrice * qty * 100) / 100,
        };
      });
  }, [selectedItems, extraQuantities]);

  const extrasSubtotal = useMemo(
    () =>
      Math.round(
        pricedExtraSelections.reduce((sum, entry) => sum + entry.subtotal, 0) * 100
      ) / 100,
    [pricedExtraSelections]
  );

  const todayDayLabel =
    WEEK_DAYS.find((d) => d.key === timeInfo.dayOfWeekKey)?.label ?? 'Hoje';

  const isDistanceCurrent =
    distanceLookup !== null && distanceLookup.addressQueried === address.trim();

  const feeBreakdown = useMemo(() => {
    if (!distanceLookup) return null;
    return calculateDeliveryFeeFromMeters(distanceLookup.distanceMeters, deliveryFeePerKm);
  }, [distanceLookup, deliveryFeePerKm]);

  const deliveryFee =
    deliveryMode === 'entrega' ? (feeBreakdown ? feeBreakdown.fee : null) : 0;

  const itemsSubtotal = Math.round((baseSubtotal + extrasSubtotal) * 100) / 100;
  const grandTotal =
    deliveryFee !== null ? Math.round((itemsSubtotal + deliveryFee) * 100) / 100 : null;

  const formattedMessage = useMemo(() => {
    const lines: string[] = [
      `Olá, *${RESTAURANT_INFO.name}*!`,
      `Gostaria de fazer um pedido (${timeInfo.dateKey}):`,
      '',
      `*Cliente:* ${customerName.trim() || 'Não informado'}`,
      isProteinaKgMode
        ? `*Tipo:* Só a Proteína (por kg)`
        : `*Quentinha:* ${
            activeQuentinhaSize
              ? `${QUENTINHA_SIZE_LABELS[activeQuentinhaSize]} (${formatBRL(quentinhaPrice)})`
              : 'A combinar'
          }`,
    ];

    if (isProteinaKgMode) {
      if (proteinKgSelections.length > 0) {
        lines.push('');
        lines.push('*Proteínas (por kg):*');
        proteinKgSelections.forEach((entry) => {
          lines.push(
            `- ${formatWeightLabel(entry.grams)} de ${entry.item.name} (${formatBRL(
              entry.subtotal
            )})`
          );
        });
      }
      (['bebidas', 'sobremesas'] as MenuCategory[]).forEach((cat) => {
        const groupItems = selectedItems.filter((item) => item.category === cat);
        if (groupItems.length > 0) {
          lines.push('');
          lines.push(`*${CATEGORY_PLURALS[cat]}:*`);
          groupItems.forEach((item) => {
            const qty = Math.max(1, extraQuantities[item.id] ?? 1);
            if (typeof item.price === 'number' && item.price > 0) {
              const subtotal = Math.round(item.price * qty * 100) / 100;
              lines.push(`- ${qty}× ${item.name} (${formatBRL(subtotal)})`);
            } else {
              lines.push(`- ${qty > 1 ? `${qty}× ${item.name}` : item.name}`);
            }
          });
        }
      });
    } else {
      ORDERED_CATEGORIES.forEach((cat) => {
        const groupItems = selectedItems.filter((item) => item.category === cat);
        if (groupItems.length > 0) {
          lines.push('');
          lines.push(`*${CATEGORY_PLURALS[cat]}:*`);
          groupItems.forEach((item) => {
            if (cat === 'proteinas') {
              const portion = Math.max(1, proteinPortions[item.id] ?? 1);
              lines.push(`- ${portion > 1 ? `${portion}× ${item.name}` : item.name}`);
              return;
            }
            const qty = Math.max(1, extraQuantities[item.id] ?? 1);
            if (typeof item.price === 'number' && item.price > 0) {
              const subtotal = Math.round(item.price * qty * 100) / 100;
              lines.push(`- ${qty}× ${item.name} (${formatBRL(subtotal)})`);
              return;
            }
            lines.push(
              `- ${
                (cat === 'bebidas' || cat === 'sobremesas') && qty > 1
                  ? `${qty}× ${item.name}`
                  : item.name
              }`
            );
          });
        }
      });

      if (selectedItems.length === 0) {
        lines.push('');
        lines.push('*Prato:*');
        lines.push('- Sugestão completa do dia');
      }
    }

    lines.push('');
    if (deliveryMode === 'entrega') {
      lines.push(`*Entrega:* ${address.trim() || 'A informar no WhatsApp'}`);
      if (addressReference.trim()) {
        lines.push(`*Referência:* ${addressReference.trim()}`);
      }
      if (feeBreakdown) {
        const kmStr = feeBreakdown.distanceKm.toFixed(2).replace('.', ',');
        lines.push(
          `*Distância calculada:* ${kmStr} km (${feeBreakdown.distanceMeters} m) — ${
            feeBreakdown.isFree
              ? `Grátis até ${FREE_DELIVERY_KM.toFixed(0)} km`
              : `Taxa de entrega: ${formatBRL(feeBreakdown.fee)}`
          }`
        );
      } else {
        lines.push('*Taxa de entrega:* A confirmar pelo endereço no WhatsApp');
      }
    } else {
      lines.push('*Retirada:* No balcão do restaurante (R$ 0,00)');
    }

    if (notes.trim()) {
      lines.push('');
      lines.push(`*Observações:* ${notes.trim()}`);
      lines.push('');
    } else {
      lines.push('');
    }

    lines.push(
      isProteinaKgMode
        ? `*Subtotal (Proteínas + Extras):* ${formatBRL(itemsSubtotal)}`
        : `*Subtotal (Quentinha + Itens):* ${formatBRL(itemsSubtotal)}`
    );
    if (grandTotal !== null) {
      lines.push(`*Total do pedido:* ${formatBRL(grandTotal)}`);
    } else {
      lines.push(`*Total parcial (sem taxa de entrega):* ${formatBRL(itemsSubtotal)}`);
    }

    if (paymentMethod === 'Cartão') {
      lines.push('*Pagamento:* Cartão (o entregador vai levar a máquina)');
    } else if (paymentMethod === 'Dinheiro') {
      lines.push(
        cashChangeFor.trim()
          ? `*Pagamento:* Dinheiro (Troco para: ${cashChangeFor.trim()})`
          : '*Pagamento:* Dinheiro'
      );
    } else {
      lines.push(`*Pagamento:* ${paymentMethod}`);
    }

    return lines.join('\n');
  }, [
    timeInfo.dateKey,
    customerName,
    isProteinaKgMode,
    activeQuentinhaSize,
    quentinhaPrice,
    proteinKgSelections,
    selectedItems,
    proteinPortions,
    extraQuantities,
    deliveryMode,
    address,
    addressReference,
    feeBreakdown,
    itemsSubtotal,
    grandTotal,
    paymentMethod,
    cashChangeFor,
    notes,
  ]);

  const whatsappUrl = `https://api.whatsapp.com/send?phone=${
    RESTAURANT_INFO.whatsappNumber
  }&text=${encodeURIComponent(formattedMessage)}`;

  const openHourStr = `${String(deliveryOpenHour).padStart(2, '0')}h00`;
  const deliveryBlockedNow = deliveryMode === 'entrega' && !isDeliveryUnlocked;
  const canSendDirectlyNow =
    !deliveryBlockedNow &&
    !calculatingDistance &&
    customerName.trim().length >= 2 &&
    (deliveryMode === 'retirada' || (address.trim().length >= 6 && isDistanceCurrent)) &&
    (!isProteinaKgMode || selectedProteins.length > 0);

  const lookupAddressDistance = async (targetAddress: string): Promise<DistanceLookupResult | null> => {
    const trimmed = targetAddress.trim();
    if (trimmed.length < 6) {
      setErrors((prev) => ({
        ...prev,
        address: 'Informe rua, número e bairro (ou CEP) para calcular a entrega.',
      }));
      return null;
    }

    setCalculatingDistance(true);
    setDistanceError(null);

    try {
      const response = await fetch('/api/delivery-distance', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({address: trimmed}),
      });
      const data = await response.json();

      if (!response.ok || !data.ok) {
        setDistanceLookup(null);
        setDistanceError(
          data.error ||
            'Não foi possível localizar esse endereço em Fortaleza ou região metropolitana. Informe rua, número, bairro e cidade.'
        );
        return null;
      }

      const result: DistanceLookupResult = {
        addressQueried: trimmed,
        distanceMeters: Number(data.distanceMeters),
        durationMinutes: Number(data.durationMinutes ?? 10),
        matchedAddress: String(data.matchedAddress ?? trimmed),
        source: data.source === 'estimate' ? 'estimate' : 'route',
      };
      setDistanceLookup(result);
      return result;
    } catch {
      setDistanceError('Não foi possível calcular a rota agora. Tente novamente em instantes.');
      return null;
    } finally {
      setCalculatingDistance(false);
    }
  };

  const focusFirstError = (nextErrors: {name?: string; address?: string; proteins?: string}) => {
    if (nextErrors.name) {
      const el = document.getElementById('customer-name');
      el?.scrollIntoView({behavior: 'smooth', block: 'center'});
      el?.focus();
      return;
    }
    if (nextErrors.address) {
      const el = document.getElementById('delivery-address');
      el?.scrollIntoView({behavior: 'smooth', block: 'center'});
      el?.focus();
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (deliveryBlockedNow) return;

    const nextErrors: {name?: string; address?: string; proteins?: string} = {};

    if (customerName.trim().length < 2) {
      nextErrors.name = 'Informe seu nome para identificarmos seu pedido.';
    }
    if (deliveryMode === 'entrega' && address.trim().length < 6) {
      nextErrors.address = 'Informe rua, número e bairro para a entrega rápida.';
    }
    if (isProteinaKgMode && selectedProteins.length === 0) {
      nextErrors.proteins = 'Selecione pelo menos uma proteína para comprar por kg.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstError(nextErrors);
      return;
    }

    if (deliveryMode === 'entrega' && !isDistanceCurrent) {
      await lookupAddressDistance(address);
    }

    setIsReady(true);
  };

  const handleCopy = async () => {
    const ok = await copyTextReliably(formattedMessage);
    if (ok) {
      setCopied(true);
      setCopyFeedback('Mensagem do pedido copiada! Agora é só colar no WhatsApp.');
      window.setTimeout(() => {
        setCopied(false);
        setCopyFeedback(null);
      }, 3000);
    } else {
      setCopied(false);
      setCopyFeedback('Não foi possível copiar automaticamente. Selecione o texto do pedido abaixo.');
      setIsReady(true);
    }
  };

  const handleCopyPixKey = async () => {
    const ok = await copyTextReliably(RESTAURANT_INFO.pixKey);
    if (ok) {
      setPixCopied(true);
      window.setTimeout(() => {
        setPixCopied(false);
      }, 3000);
    }
  };

  const visibleOrderCategories: MenuCategory[] = isProteinaKgMode
    ? ['proteinas', 'bebidas', 'sobremesas']
    : ORDERED_CATEGORIES;

  return (
    <section id="pedido" className="border-t-2 border-[#2E1612]/25 bg-[#F2E7CC]/80 py-16 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left column: Hospitality & Delivery Promise */}
          <div className="min-w-0 lg:col-span-5">
            <p className="inline-flex items-center gap-2 text-base sm:text-[1.0625rem] font-bold text-[#B42323]">
              <CactusIcon className="h-4 w-4 shrink-0" />
              <span>Entrega e Retirada</span>
            </p>
            <h2 className="mt-2 font-display text-[2rem] font-extrabold leading-[1.12] tracking-[-0.02em] text-[#2E1612] sm:text-[2.45rem] lg:text-[2.7rem] [text-wrap:balance]">
              Da nossa cozinha direto para a sua mesa
            </h2>

            <dl className="mt-6 space-y-6 border-t-2 border-[#2E1612]/20 pt-6">
              <div>
                <dt className="font-display text-[1.35rem] sm:text-[1.45rem] font-extrabold text-[#2E1612]">
                  01. Entrega gratuita até 2 km
                </dt>
                <dd className="mt-1.5 text-[17px] leading-[1.65] text-[#4A2B24]">
                  Entregamos gratuitamente em um raio de <span className="tabular-nums">2 km</span>. Para distâncias maiores, cobramos uma taxa fixa de{' '}
                  <span className="font-bold text-[#2E1612] tabular-nums">
                    {formatBRL(deliveryFeePerKm)}
                  </span>{' '}
                  por km adicional. O valor exato do seu frete é calculado automaticamente ao informar seu endereço no pedido.
                </dd>
              </div>
              <div>
                <dt className="font-display text-[1.35rem] sm:text-[1.45rem] font-extrabold text-[#2E1612]">
                  02. Horários de atendimento
                </dt>
                <dd className="mt-1.5 text-[17px] leading-[1.65] text-[#4A2B24] tabular-nums">
                  Atendimento no salão das 11h às 14h. Delivery pelo WhatsApp das{' '}
                  {String(deliveryOpenHour).padStart(2, '0')}h às {DELIVERY_CLOSE_LABEL}.
                </dd>
              </div>
              <div>
                <dt className="font-display text-[1.35rem] sm:text-[1.45rem] font-extrabold text-[#2E1612]">
                  03. Atendimento no WhatsApp
                </dt>
                <dd className="mt-1.5 text-[17px] leading-[1.65] text-[#4A2B24]">
                  Atendimento humanizado diretamente pelo WhatsApp (
                  <span className="font-bold text-[#2E1612] tabular-nums">
                    {RESTAURANT_INFO.phoneDisplay}
                  </span>
                  ). Tire dúvidas ou faça seu pedido.
                </dd>
              </div>
            </dl>
          </div>

          {/* Right column: Interactive Order Finalizer */}
          <div className="min-w-0 lg:col-span-7">
            <div className="min-w-0 overflow-hidden rounded-xl border-2 border-[#2E1612] bg-[#FAF4E4] p-4 shadow-[5px_5px_0_rgba(46,22,18,0.14)] sm:p-6 lg:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#2E1612]/20 pb-5">
                <div>
                  <h3 className="font-display text-[1.6rem] sm:text-[1.85rem] font-extrabold leading-tight tracking-[-0.015em] text-[#2E1612]">
                    Finalize seu pedido para o WhatsApp
                  </h3>
                  <p className="mt-1.5 text-[16.5px] font-medium text-[#4A2B24] tabular-nums">
                    Horário de Fortaleza: {timeInfo.timeFormatted}
                  </p>
                </div>
                {selectedItemIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetSelection();
                      setIsReady(false);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-[15.5px] font-bold text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Limpar seleção</span>
                  </button>
                )}
              </div>

              {/* 08h00 - 13h45 Gate Notice */}
              {!isDeliveryUnlocked && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-3 rounded-lg border-2 border-[#B42323]/45 bg-[#B42323]/[0.08] p-4"
                >
                  <Lock className="mt-1 h-5 w-5 shrink-0 text-[#B42323]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 text-[16.5px]">
                    <p className="font-bold text-[#2E1612]">
                      {!isAfterOpeningHour
                        ? `Pedidos de delivery abrem às ${openHourStr}`
                        : isAfterClosingTime
                          ? isAfterSalonClose
                            ? `Delivery encerrado às ${DELIVERY_CLOSE_LABEL} · Salão encerra às ${SALON_CLOSE_LABEL}`
                            : `Delivery encerrado às ${DELIVERY_CLOSE_LABEL} · Salão aberto até ${SALON_CLOSE_LABEL}`
                          : 'Cardápio de hoje aguardando liberação da cozinha'}
                    </p>
                    <p className="mt-1 text-[15.5px] leading-[1.62] text-[#4A2B24]">
                      {!isAfterOpeningHour
                        ? `Informamos o cardápio completo diariamente às ${openHourStr}. Você já pode montar sua seleção ou escolher retirar no balcão durante o almoço.`
                        : isAfterClosingTime
                          ? isAfterSalonClose
                            ? `Os pedidos de delivery encerram às ${DELIVERY_CLOSE_LABEL} e o atendimento no salão encerra às ${SALON_CLOSE_LABEL} (horário de Fortaleza). Amanhã às ${openHourStr} divulgaremos o novo menu.`
                            : `Os pedidos para entrega encerraram às ${DELIVERY_CLOSE_LABEL} (horário de Fortaleza), mas o salão e a retirada no local seguem funcionando até as ${SALON_CLOSE_LABEL}.`
                          : dailyMeta && !dailyMeta.isPublished
                            ? 'A equipe pausou temporariamente os pedidos online enquanto finaliza os itens do dia.'
                            : `Atendimento de entrega das ${openHourStr} às ${DELIVERY_CLOSE_LABEL} e salão até ${SALON_CLOSE_LABEL}.`}
                    </p>
                    {deliveryMode === 'entrega' && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeliveryMode('retirada');
                          setErrors((prev) => ({...prev, address: undefined}));
                        }}
                        className="mt-2.5 inline-flex min-h-[40px] items-center rounded-md border border-[#2E1612]/30 bg-[#FAF4E4] px-3 py-1.5 text-[15px] font-bold text-[#B42323] hover:border-[#B42323] cursor-pointer"
                      >
                        Mudar para Retirar no Local
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!isReady ? (
                <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
                  {/* Compact Selected Order Review (synced with #cardapio — no duplicate menu grid) */}
                  <div className="min-w-0 space-y-4 rounded-xl border-2 border-[#2E1612]/25 bg-[#F2E7CC]/65 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[17px] font-bold text-[#2E1612]">
                        Itens escolhidos no cardápio
                      </span>
                      <button
                        type="button"
                        onClick={onGoToMenu}
                        className="text-[15px] font-bold text-[#B42323] underline decoration-[#B42323]/50 underline-offset-4 hover:text-[#8F1A1A] cursor-pointer"
                      >
                        Alterar pratos no cardápio
                      </button>
                    </div>

                    {/* Static summary of the selected size/mode with shortcut back to menu */}
                    {availableModes.length > 0 && activeOrderMode && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-[#2E1612]/20 bg-[#FAF4E4] px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center gap-2 text-[15.5px]">
                          <span className="font-semibold text-[#5E4239]">
                            {isProteinaKgMode ? 'Modalidade escolhida:' : 'Tamanho escolhido:'}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#B42323]/35 bg-[#B42323]/[0.08] px-2.5 py-1 font-bold text-[#2E1612]">
                            <span>
                              {isProteinaKgMode
                                ? 'Só a Proteína (por kg)'
                                : activeQuentinhaSize
                                  ? QUENTINHA_SIZE_LABELS[activeQuentinhaSize]
                                  : 'A combinar'}
                            </span>
                            <span className="text-[#B42323] tabular-nums">
                              ·{' '}
                              {isProteinaKgMode
                                ? proteinaKgPrice > 0
                                  ? `${formatBRL(proteinaKgPrice)}/kg`
                                  : 'Por kg'
                                : formatBRL(quentinhaPrice)}
                            </span>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={onGoToMenu}
                          className="text-[15px] font-bold text-[#B42323] underline decoration-[#B42323]/50 underline-offset-4 hover:text-[#8F1A1A] cursor-pointer"
                        >
                          Alterar tamanho
                        </button>
                      </div>
                    )}

                    {selectionNotice && (
                      <div
                        role="status"
                        className="rounded-lg border-2 border-[#B42323]/40 bg-[#B42323]/[0.08] px-3.5 py-2.5 text-[15.5px] font-medium text-[#8F1A1A]"
                      >
                        {selectionNotice}
                      </div>
                    )}

                    {/* Compact Especial do Dia shortcuts synced as protein options */}
                    {todaySpecials.length > 0 && (
                      <div className="space-y-2">
                        {todaySpecials.map((sp) => {
                          const isSpSelected = selectedItemIds.includes(sp.proteinItemId);
                          return (
                            <label
                              key={sp.proteinItemId}
                              className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#2E1612]/20 bg-[#FAF4E4] px-3.5 py-2.5 text-[16px] sm:text-[16.5px]"
                            >
                              <span className="flex items-center gap-2.5 text-[#2E1612]">
                                <input
                                  type="checkbox"
                                  checked={isSpSelected}
                                  onChange={() => {
                                    if (errors.proteins) {
                                      setErrors((prev) => ({...prev, proteins: undefined}));
                                    }
                                    onToggleItem(sp.proteinItemId);
                                  }}
                                  className="h-4 w-4 shrink-0 accent-[#B42323] cursor-pointer"
                                />
                                <CactusIcon className="h-4 w-4 shrink-0" />
                                <span>
                                  Especial de Hoje ({todayDayLabel}) · Proteína:{' '}
                                  <strong className="font-bold">{sp.name}</strong>
                                </span>
                              </span>
                              {isSpSelected && (
                                <span className="shrink-0 text-[15px] font-bold text-[#B42323]">
                                  Nas proteínas
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {/* Selected items list (with controls only for selected items) */}
                    {selectedItems.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#2E1612]/30 bg-[#FAF4E4] p-4 text-center">
                        <p className="text-[16px] leading-relaxed text-[#4A2B24]">
                          {isProteinaKgMode
                            ? 'Nenhuma proteína selecionada para compra por peso.'
                            : 'Nenhum prato selecionado ainda (ou enviaremos a sugestão do dia).'}
                        </p>
                        <button
                          type="button"
                          onClick={onGoToMenu}
                          className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#2E1612] bg-[#B42323] px-4 py-2 text-[15.5px] font-semibold text-white hover:bg-[#8F1A1A] cursor-pointer"
                        >
                          Escolher itens no cardápio
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {visibleOrderCategories.map((cat) => {
                          const catItems = selectedItems.filter((item) => item.category === cat);
                          if (catItems.length === 0) return null;

                          const isProteinCat = cat === 'proteinas';
                          const isExtraPricedCat = cat === 'bebidas' || cat === 'sobremesas';

                          return (
                            <div
                              key={cat}
                              className="rounded-lg border border-[#2E1612]/20 bg-[#FAF4E4] p-3.5"
                            >
                              <p className="inline-flex items-center gap-1.5 text-[16px] font-bold text-[#4A2B24]">
                                <CactusIcon className="h-4 w-4 shrink-0" />
                                <span>{CATEGORY_PLURALS[cat]}</span>
                              </p>

                              {isProteinCat && isProteinaKgMode ? (
                                <div className="mt-2.5 space-y-3">
                                  {proteinKgSelections.map(({item, grams, pricePerKg, subtotal}) => (
                                    <div
                                      key={item.id}
                                      className="space-y-2 border-b border-[#2E1612]/15 pb-3 last:border-b-0 last:pb-0"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2 text-[16px] sm:text-[16.5px]">
                                        <div className="flex min-w-0 flex-1 items-center gap-2">
                                          <CactusIcon className="h-4 w-4 shrink-0" />
                                          <div className="min-w-0">
                                            <span className="font-bold text-[#2E1612]">{item.name}</span>
                                            <span className="ml-1.5 text-[15px] text-[#5E4239] tabular-nums">
                                              ({formatBRL(pricePerKg)}/kg)
                                            </span>
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                          <span className="font-bold text-[#B42323] tabular-nums">
                                            {formatBRL(subtotal)}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => onToggleItem(item.id)}
                                            aria-label={`Remover ${item.name}`}
                                            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#2E1612]/20 text-[#5E4239] hover:border-[#B42323] hover:text-[#B42323] cursor-pointer"
                                          >
                                            <X className="h-4 w-4" aria-hidden="true" />
                                          </button>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap gap-1.5">
                                          {WEIGHT_PRESETS_GRAMS.map((preset) => (
                                            <button
                                              key={preset}
                                              type="button"
                                              onClick={() => onSetProteinWeight(item.id, preset)}
                                              className={`min-h-[38px] rounded-md border px-2.5 py-1 text-[14.5px] sm:text-[15px] font-bold tabular-nums transition-colors cursor-pointer ${
                                                grams === preset
                                                  ? 'border-[#2E1612] bg-[#B42323] text-white'
                                                  : 'border-[#2E1612]/25 bg-[#F2E7CC] text-[#4A2B24] hover:border-[#B42323]'
                                              }`}
                                            >
                                              {formatWeightLabel(preset)}
                                            </button>
                                          ))}
                                        </div>

                                        <div className="inline-flex items-center rounded-md border border-[#2E1612]/25 bg-[#F2E7CC]">
                                          <button
                                            type="button"
                                            onClick={() => onSetProteinWeight(item.id, grams - 100)}
                                            aria-label={`Diminuir 100g de ${item.name}`}
                                            className="flex h-9 w-9 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                                          >
                                            <Minus className="h-4 w-4" aria-hidden="true" />
                                          </button>
                                          <span className="min-w-[60px] px-1.5 text-center text-[15px] font-bold text-[#2E1612] tabular-nums">
                                            {formatWeightLabel(grams)}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => onSetProteinWeight(item.id, grams + 100)}
                                            aria-label={`Aumentar 100g de ${item.name}`}
                                            className="flex h-9 w-9 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                                          >
                                            <Plus className="h-4 w-4" aria-hidden="true" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : isProteinCat && maxProteins > 1 ? (
                                <div className="mt-2.5 space-y-2.5">
                                  {catItems.map((item) => {
                                    const portion = Math.max(1, proteinPortions[item.id] ?? 1);
                                    const canAddMore = totalProteinPortions < maxProteins;
                                    return (
                                      <div
                                        key={item.id}
                                        className="flex flex-wrap items-center justify-between gap-2 text-[16px] sm:text-[16.5px]"
                                      >
                                        <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-[#2E1612]">
                                          <CactusIcon className="h-4 w-4 shrink-0" />
                                          <span className="truncate">{item.name}</span>
                                        </span>
                                        <div className="flex shrink-0 items-center gap-2">
                                          <div className="inline-flex items-center rounded-md border border-[#2E1612]/25 bg-[#F2E7CC]">
                                            <button
                                              type="button"
                                              onClick={() => onAdjustProteinPortion(item.id, -1)}
                                              aria-label={`Diminuir porção de ${item.name}`}
                                              className="flex h-9 w-9 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                                            >
                                              <Minus className="h-4 w-4" aria-hidden="true" />
                                            </button>
                                            <span className="w-9 text-center font-bold text-[#2E1612] tabular-nums">
                                              {portion}×
                                            </span>
                                            <button
                                              type="button"
                                              disabled={!canAddMore}
                                              onClick={() => onAdjustProteinPortion(item.id, 1)}
                                              aria-label={`Repetir ${item.name}`}
                                              className="flex h-9 w-9 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                            >
                                              <Plus className="h-4 w-4" aria-hidden="true" />
                                            </button>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => onToggleItem(item.id)}
                                            aria-label={`Remover ${item.name}`}
                                            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#2E1612]/20 text-[#5E4239] hover:border-[#B42323] hover:text-[#B42323] cursor-pointer"
                                          >
                                            <X className="h-4 w-4" aria-hidden="true" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : isExtraPricedCat ? (
                                <div className="mt-2.5 space-y-2.5">
                                  {catItems.map((item) => {
                                    const qty = Math.max(1, extraQuantities[item.id] ?? 1);
                                    const hasPrice = typeof item.price === 'number' && item.price > 0;
                                    const lineSubtotal = hasPrice
                                      ? Math.round(item.price! * qty * 100) / 100
                                      : 0;
                                    return (
                                      <div
                                        key={item.id}
                                        className="flex flex-wrap items-center justify-between gap-2 text-[16px] sm:text-[16.5px]"
                                      >
                                        <span className="inline-flex min-w-0 flex-1 items-center gap-2 font-semibold text-[#2E1612]">
                                          <CactusIcon className="h-4 w-4 shrink-0" />
                                          <span className="truncate">{item.name}</span>
                                        </span>
                                        <div className="flex shrink-0 items-center gap-2">
                                          <div className="inline-flex items-center rounded-md border border-[#2E1612]/25 bg-[#F2E7CC]">
                                            <button
                                              type="button"
                                              onClick={() => onAdjustExtraQuantity(item.id, -1)}
                                              aria-label={`Diminuir quantidade de ${item.name}`}
                                              className="flex h-9 w-9 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                                            >
                                              <Minus className="h-4 w-4" aria-hidden="true" />
                                            </button>
                                            <span className="w-9 text-center font-bold text-[#2E1612] tabular-nums">
                                              {qty}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => onAdjustExtraQuantity(item.id, 1)}
                                              aria-label={`Aumentar quantidade de ${item.name}`}
                                              className="flex h-9 w-9 items-center justify-center text-[#4A2B24] hover:text-[#2E1612] cursor-pointer"
                                            >
                                              <Plus className="h-4 w-4" aria-hidden="true" />
                                            </button>
                                          </div>
                                          {hasPrice && (
                                            <span className="min-w-[72px] text-right font-bold text-[#B42323] tabular-nums">
                                              {formatBRL(lineSubtotal)}
                                            </span>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() => onToggleItem(item.id)}
                                            aria-label={`Remover ${item.name}`}
                                            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#2E1612]/20 text-[#5E4239] hover:border-[#B42323] hover:text-[#B42323] cursor-pointer"
                                          >
                                            <X className="h-4 w-4" aria-hidden="true" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                  {catItems.map((item) => (
                                    <span
                                      key={item.id}
                                      className="inline-flex items-center gap-1.5 rounded-md border border-[#B42323]/35 bg-[#B42323]/[0.08] px-3 py-1.5 text-[15.5px] sm:text-[16px] font-semibold text-[#2E1612]"
                                    >
                                      <CactusIcon className="h-3.5 w-3.5 shrink-0" />
                                      <span>{item.name}</span>
                                      {item.category !== 'proteinas' &&
                                        typeof item.price === 'number' &&
                                        item.price > 0 && (
                                          <span className="text-[14.5px] font-bold text-[#B42323] tabular-nums">
                                            ({formatBRL(item.price)})
                                          </span>
                                        )}
                                      <button
                                        type="button"
                                        onClick={() => onToggleItem(item.id)}
                                        aria-label={`Remover ${item.name}`}
                                        className="ml-0.5 rounded p-0.5 text-[#4A2B24] hover:text-[#B42323] cursor-pointer"
                                      >
                                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {errors.proteins && (
                      <p role="alert" className="text-[15.5px] font-semibold text-[#B42323]">
                        {errors.proteins}
                      </p>
                    )}
                  </div>

                  {/* Notes */}
                  <div className="min-w-0">
                    <label htmlFor="order-notes" className="block text-[16.5px] sm:text-[17px] font-bold text-[#2E1612]">
                      Observações (opcional)
                    </label>
                    <input
                      id="order-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ex: Sem cebola, troco para R$ 50"
                      className="mt-1.5 min-h-[48px] w-full rounded-lg border-2 border-[#2E1612]/25 bg-[#F2E7CC]/60 px-3.5 py-2.5 text-[16.5px] text-[#2E1612] placeholder:text-[#70564D] focus:border-[#B42323] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {/* Delivery mode & Name */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="min-w-0">
                      <label htmlFor="customer-name" className="block text-[16.5px] sm:text-[17px] font-bold text-[#2E1612]">
                        Seu nome
                      </label>
                      <input
                        id="customer-name"
                        type="text"
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value);
                          if (errors.name) setErrors((prev) => ({...prev, name: undefined}));
                        }}
                        placeholder="Ex: Maria Clara"
                        className="mt-1.5 min-h-[48px] w-full rounded-lg border-2 border-[#2E1612]/25 bg-[#F2E7CC]/60 px-3.5 py-2.5 text-[16.5px] text-[#2E1612] placeholder:text-[#70564D] focus:border-[#B42323] focus:bg-white focus:outline-none"
                      />
                      {errors.name && (
                        <p role="alert" className="mt-1.5 text-[15px] font-semibold text-[#B42323]">
                          {errors.name}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0">
                      <span className="block text-[16.5px] sm:text-[17px] font-bold text-[#2E1612]">
                        Como deseja receber
                      </span>
                      <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border-2 border-[#2E1612]/20 bg-[#F2E7CC] p-1">
                        <button
                          type="button"
                          onClick={() => setDeliveryMode('entrega')}
                          className={`min-h-[42px] rounded-md px-2 py-2 text-[15.5px] font-bold transition-colors cursor-pointer ${
                            deliveryMode === 'entrega'
                              ? 'border border-[#2E1612]/25 bg-[#FAF4E4] text-[#2E1612] shadow-xs'
                              : 'text-[#4A2B24] hover:text-[#2E1612]'
                          }`}
                        >
                          Entrega Rápida
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeliveryMode('retirada');
                            setErrors((prev) => ({...prev, address: undefined}));
                          }}
                          className={`min-h-[42px] rounded-md px-2 py-2 text-[15.5px] font-bold transition-colors cursor-pointer ${
                            deliveryMode === 'retirada'
                              ? 'border border-[#2E1612]/25 bg-[#FAF4E4] text-[#2E1612] shadow-xs'
                              : 'text-[#4A2B24] hover:text-[#2E1612]'
                          }`}
                        >
                          Retirar no Local
                        </button>
                      </div>
                    </div>
                  </div>

                  {deliveryMode === 'entrega' && (
                    <div className="min-w-0 space-y-3">
                      <div>
                        <label htmlFor="delivery-address" className="block text-[16.5px] sm:text-[17px] font-bold text-[#2E1612]">
                          Endereço de entrega (rua, número, bairro, cidade ou CEP)
                        </label>
                        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                          <input
                            id="delivery-address"
                            type="text"
                            value={address}
                            onChange={(e) => {
                              setAddress(e.target.value);
                              if (errors.address) setErrors((prev) => ({...prev, address: undefined}));
                              if (distanceError) setDistanceError(null);
                            }}
                            onBlur={() => {
                              if (address.trim().length >= 6 && !isDistanceCurrent) {
                                void lookupAddressDistance(address);
                              }
                            }}
                            placeholder="Ex: Rua Pedro I, 200, Centro, Caucaia (ou Fortaleza)"
                            className="min-h-[48px] w-full min-w-0 flex-1 rounded-lg border-2 border-[#2E1612]/25 bg-[#F2E7CC]/60 px-3.5 py-2.5 text-[16.5px] text-[#2E1612] placeholder:text-[#70564D] focus:border-[#B42323] focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={calculatingDistance}
                            onClick={() => void lookupAddressDistance(address)}
                            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border-2 border-[#2E1612] bg-[#FAF4E4] px-4 py-2 text-[15.5px] font-bold text-[#B42323] transition-colors hover:bg-[#B42323] hover:text-white sm:w-auto sm:whitespace-nowrap sm:shrink-0 cursor-pointer disabled:opacity-60"
                          >
                            {calculatingDistance ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                <span>Calculando...</span>
                              </>
                            ) : (
                              <>
                                <MapPin className="h-4 w-4" aria-hidden="true" />
                                <span>Calcular Entrega</span>
                              </>
                            )}
                          </button>
                        </div>
                        {errors.address && (
                          <p role="alert" className="mt-1.5 text-[15px] font-semibold text-[#B42323]">
                            {errors.address}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="delivery-reference"
                          className="block text-[16.5px] sm:text-[17px] font-bold text-[#2E1612]"
                        >
                          Ponto de referência (opcional)
                        </label>
                        <input
                          id="delivery-reference"
                          type="text"
                          value={addressReference}
                          onChange={(e) => setAddressReference(e.target.value)}
                          placeholder="Ex: Próximo à praça, portão branco, apto 202"
                          className="mt-1.5 min-h-[48px] w-full rounded-lg border-2 border-[#2E1612]/25 bg-[#F2E7CC]/60 px-3.5 py-2.5 text-[16.5px] text-[#2E1612] placeholder:text-[#70564D] focus:border-[#B42323] focus:bg-white focus:outline-none"
                        />
                      </div>

                      {distanceError && (
                        <div
                          role="status"
                          className="rounded-lg border-2 border-[#B42323]/40 bg-[#B42323]/[0.08] px-4 py-3 text-[15.5px] font-medium text-[#4A2B24]"
                        >
                          {distanceError}
                        </div>
                      )}

                      {feeBreakdown && distanceLookup && (
                        <div className="min-w-0 overflow-hidden rounded-xl border-2 border-[#2E1612]/25 bg-[#F2E7CC]/75 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-[15px] font-semibold text-[#5E4239]">
                                Rota calculada a partir do restaurante
                                {distanceLookup.source === 'estimate' ? ' (distância estimada)' : ''}
                              </p>
                              <p className="mt-0.5 break-words text-[15.5px] font-medium text-[#2E1612]">
                                {distanceLookup.matchedAddress}
                              </p>
                            </div>
                            <div className="shrink-0 sm:text-right">
                              <p className="text-[15px] text-[#5E4239]">Taxa de entrega</p>
                              <p
                                className={`font-display text-[1.35rem] font-bold tabular-nums ${
                                  feeBreakdown.isFree ? 'text-[#244F33]' : 'text-[#B42323]'
                                }`}
                              >
                                {feeBreakdown.isFree ? 'Grátis (R$ 0,00)' : formatBRL(feeBreakdown.fee)}
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#2E1612]/15 pt-3 text-[15.5px] text-[#4A2B24] tabular-nums">
                            <span className="min-w-0">
                              Distância:{' '}
                              <strong className="text-[#2E1612]">
                                {feeBreakdown.distanceKm.toFixed(2).replace('.', ',')} km
                              </strong>{' '}
                              ({feeBreakdown.distanceMeters} m)
                            </span>
                            <span className="min-w-0 break-words">
                              {feeBreakdown.isFree
                                ? 'Dentro da faixa gratuita de 2,0 km'
                                : `${feeBreakdown.blocks100m} × 100 m acima de 2 km (${formatBRL(
                                    feeBreakdown.feePer100m
                                  )}/100 m)`}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Resumo de Valores */}
                  <div className="min-w-0 overflow-hidden rounded-xl border-2 border-[#2E1612]/25 bg-[#F2E7CC]/75 p-4">
                    <p className="text-[17px] font-bold text-[#2E1612]">
                      Resumo de valores
                    </p>
                    <dl className="mt-3 space-y-2.5 text-[16.5px]">
                      {isProteinaKgMode ? (
                        proteinKgSelections.length > 0 ? (
                          proteinKgSelections.map((entry) => (
                            <div
                              key={`${entry.item.id}-kg-summary`}
                              className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"
                            >
                              <dt className="min-w-0 flex-1 break-words text-[#4A2B24]">
                                {formatWeightLabel(entry.grams)} de {entry.item.name} (
                                {formatBRL(entry.pricePerKg)}/kg)
                              </dt>
                              <dd className="shrink-0 whitespace-nowrap font-bold text-[#2E1612] tabular-nums">
                                {formatBRL(entry.subtotal)}
                              </dd>
                            </div>
                          ))
                        ) : (
                          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                            <dt className="min-w-0 flex-1 text-[#5E4239]">
                              Só a Proteína (selecione acima)
                            </dt>
                            <dd className="shrink-0 whitespace-nowrap text-[#5E4239] tabular-nums">
                              {formatBRL(0)}
                            </dd>
                          </div>
                        )
                      ) : (
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <dt className="min-w-0 flex-1 text-[#4A2B24]">
                            {activeQuentinhaSize
                              ? QUENTINHA_SIZE_LABELS[activeQuentinhaSize]
                              : 'Quentinha'}
                          </dt>
                          <dd className="shrink-0 whitespace-nowrap font-bold text-[#2E1612] tabular-nums">
                            {activeQuentinhaSize ? formatBRL(quentinhaPrice) : '—'}
                          </dd>
                        </div>
                      )}

                      {pricedExtraSelections.length > 0 ? (
                        pricedExtraSelections.map((entry) => (
                          <div
                            key={`${entry.item.id}-summary`}
                            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[16px]"
                          >
                            <dt className="min-w-0 flex-1 break-words text-[#4A2B24] tabular-nums">
                              {entry.qty}× {entry.item.name} ({formatBRL(entry.unitPrice)})
                            </dt>
                            <dd className="shrink-0 whitespace-nowrap font-semibold text-[#2E1612] tabular-nums">
                              {formatBRL(entry.subtotal)}
                            </dd>
                          </div>
                        ))
                      ) : (
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[16px]">
                          <dt className="min-w-0 flex-1 text-[#5E4239]">Bebidas e sobremesas</dt>
                          <dd className="shrink-0 whitespace-nowrap text-[#5E4239] tabular-nums">
                            {formatBRL(0)}
                          </dd>
                        </div>
                      )}

                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[16px]">
                        <dt className="min-w-0 flex-1 text-[#4A2B24]">
                          {deliveryMode === 'entrega' ? 'Taxa de entrega' : 'Retirada no balcão'}
                        </dt>
                        <dd className="shrink-0 whitespace-nowrap font-semibold text-[#2E1612] tabular-nums">
                          {deliveryMode === 'retirada'
                            ? formatBRL(0)
                            : feeBreakdown
                              ? feeBreakdown.isFree
                                ? 'Grátis (R$ 0,00)'
                                : formatBRL(feeBreakdown.fee)
                              : 'Calcular pelo endereço'}
                        </dd>
                      </div>

                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t-2 border-[#2E1612]/20 pt-2.5">
                        <dt className="min-w-0 font-display text-[1.2rem] font-bold text-[#2E1612]">
                          {grandTotal !== null ? 'Total do pedido' : 'Subtotal dos itens'}
                        </dt>
                        <dd className="shrink-0 text-right font-display text-[1.65rem] sm:text-[1.8rem] font-extrabold text-[#B42323] tabular-nums">
                          <span>
                            {grandTotal !== null ? formatBRL(grandTotal) : formatBRL(itemsSubtotal)}
                          </span>
                          {grandTotal === null && (
                            <span className="ml-1 text-[15px] font-semibold text-[#4A2B24]">
                              + entrega
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Payment method */}
                  <div className="min-w-0 space-y-4">
                    <div className="min-w-0">
                      <span className="block text-[16.5px] sm:text-[17px] font-bold text-[#2E1612]">
                        Forma de pagamento
                      </span>
                      <div className="mt-1.5 grid grid-cols-3 gap-2">
                        {(['Pix', 'Cartão', 'Dinheiro'] as PaymentMethod[]).map((method) => (
                          <button
                            key={method}
                            type="button"
                            onClick={() => setPaymentMethod(method)}
                            className={`min-h-[48px] rounded-lg border-2 px-2 py-2 text-[15.5px] font-bold transition-colors cursor-pointer ${
                              paymentMethod === method
                                ? 'border-[#2E1612] bg-[#B42323] text-white'
                                : 'border-[#2E1612]/25 bg-[#F2E7CC]/60 text-[#2E1612] hover:border-[#B42323]'
                            }`}
                          >
                            {method}
                          </button>
                        ))}
                      </div>
                    </div>

                    {paymentMethod === 'Pix' && (
                      <div className="space-y-2">
                        <div className="rounded-xl border-2 border-[#2E1612]/30 bg-[#F2E7CC]/70 px-4 py-3 text-[16px] font-bold text-[#B42323]">
                          Nos mande o comprovante por gentileza.
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyPixKey}
                          className="flex min-h-[56px] w-full flex-col items-start justify-between gap-2.5 rounded-xl border-2 border-[#B42323] bg-[#B42323]/[0.07] px-4 py-3.5 text-left transition-colors duration-150 hover:bg-[#B42323]/[0.13] sm:flex-row sm:items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]"
                        >
                          <span className="min-w-0 space-y-0.5">
                            <span className="block text-[16px] font-bold text-[#8F1A1A]">
                              Mangusta Restaurante — Pague com Pix
                            </span>
                            <span className="block text-[16.5px] text-[#2E1612]">
                              Chave Pix:{' '}
                              <strong className="font-extrabold tracking-wide tabular-nums">
                                {RESTAURANT_INFO.pixKey}
                              </strong>
                            </span>
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-2 rounded-lg border-2 border-[#2E1612] bg-[#FAF4E4] px-3.5 py-2 text-[15.5px] font-bold text-[#2E1612] whitespace-nowrap">
                            {pixCopied ? (
                              <>
                                <Check className="h-4 w-4 shrink-0 text-[#244F33]" aria-hidden="true" />
                                <span className="text-[#244F33]">Chave Pix copiada!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-4 w-4 shrink-0 text-[#B42323]" aria-hidden="true" />
                                <span>Copiar chave Pix</span>
                              </>
                            )}
                          </span>
                        </button>
                        {pixCopied && (
                          <p role="status" className="text-[15.5px] font-semibold text-[#244F33]">
                            Chave Pix {RESTAURANT_INFO.pixKey} copiada! Agora é só colar no aplicativo do seu banco.
                          </p>
                        )}
                      </div>
                    )}

                    {paymentMethod === 'Cartão' && (
                      <div
                        role="status"
                        className="rounded-xl border-2 border-[#2E1612]/30 bg-[#F2E7CC]/70 px-4 py-3 text-[15.5px] font-semibold text-[#2E1612]"
                      >
                        O entregador vai levar a máquina de cartão.
                      </div>
                    )}

                    {paymentMethod === 'Dinheiro' && (
                      <div className="min-w-0">
                        <label
                          htmlFor="cash-change-for"
                          className="block text-[16.5px] sm:text-[17px] font-bold text-[#2E1612]"
                        >
                          Troco para quanto? (opcional)
                        </label>
                        <input
                          id="cash-change-for"
                          type="text"
                          value={cashChangeFor}
                          onChange={(e) => setCashChangeFor(e.target.value)}
                          placeholder="Ex: R$ 50,00 ou Não precisa de troco"
                          className="mt-1.5 min-h-[48px] w-full rounded-lg border-2 border-[#2E1612]/25 bg-[#F2E7CC]/60 px-3.5 py-2.5 text-[16.5px] text-[#2E1612] placeholder:text-[#70564D] focus:border-[#B42323] focus:bg-white focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-4 border-t-2 border-[#2E1612]/20 pt-5">
                    <p className="min-w-0 text-[16px] leading-relaxed text-[#4A2B24]">
                      {deliveryBlockedNow
                        ? 'Para pedidos no salão ou retirada, altere acima para Retirar no Local.'
                        : canSendDirectlyNow
                          ? 'Tudo preenchido! Envie direto no WhatsApp ou copie a mensagem do pedido.'
                          : 'Preencha seu nome e endereço (ou escolha retirar no local) para enviar no WhatsApp, ou copie o pedido abaixo.'}
                    </p>

                    {copyFeedback && (
                      <p role="status" className="text-[15.5px] font-semibold text-[#244F33]">
                        {copyFeedback}
                      </p>
                    )}

                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                      {canSendDirectlyNow ? (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setIsReady(true)}
                          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg border-2 border-[#2E1612] bg-[#B42323] px-5 py-3 text-[16.5px] font-bold text-white shadow-[3px_3px_0_#2E1612] transition-colors duration-150 hover:bg-[#8F1A1A] sm:flex-1 sm:whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]"
                        >
                          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Enviar no WhatsApp</span>
                          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </a>
                      ) : (
                        <button
                          type="submit"
                          disabled={deliveryBlockedNow || calculatingDistance}
                          className={`inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg border-2 border-[#2E1612] px-5 py-3 text-[16.5px] font-bold text-white transition-colors duration-150 sm:flex-1 sm:whitespace-nowrap ${
                            deliveryBlockedNow || calculatingDistance
                              ? 'border-[#2E1612]/30 bg-[#5E4239]/45 cursor-not-allowed'
                              : 'bg-[#B42323] shadow-[3px_3px_0_#2E1612] hover:bg-[#8F1A1A] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]'
                          }`}
                        >
                          {deliveryBlockedNow ? (
                            <>
                              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>
                                {isAfterClosingTime
                                  ? `Delivery encerrou às ${DELIVERY_CLOSE_LABEL}`
                                  : `Delivery abre às ${openHourStr}`}
                              </span>
                            </>
                          ) : calculatingDistance ? (
                            <>
                              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                              <span>Calculando entrega...</span>
                            </>
                          ) : (
                            <>
                              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Enviar no WhatsApp</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg border-2 border-[#2E1612]/40 bg-[#FAF4E4] px-5 py-3 text-[16.5px] font-bold text-[#2E1612] transition-colors duration-150 hover:border-[#B42323] hover:bg-[#F2E7CC] sm:w-auto sm:whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]"
                      >
                        {copied ? (
                          <>
                            <Check className="h-4 w-4 shrink-0 text-[#244F33]" aria-hidden="true" />
                            <span>Pedido Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Copiar Pedido</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                <div className="mt-6 space-y-5">
                  <div className="rounded-lg border-2 border-[#B42323]/40 bg-[#B42323]/[0.07] p-4">
                    <p className="text-[17px] font-bold text-[#8F1A1A]">
                      Pedido pronto para envio
                    </p>
                    <p className="mt-1 text-[15.5px] text-[#4A2B24]">
                      Revise os dados abaixo e toque no botão para enviar diretamente para o WhatsApp do Mangusta Restaurante, ou copie a mensagem.
                    </p>
                  </div>

                  <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded-lg border-2 border-[#2E1612]/25 bg-[#F2E7CC]/65 p-4 font-sans text-[16.5px] leading-relaxed text-[#2E1612] select-all">
                    {formattedMessage}
                  </pre>

                  {paymentMethod === 'Pix' && (
                    <div className="space-y-2">
                      <div className="rounded-xl border-2 border-[#2E1612]/30 bg-[#F2E7CC]/70 px-4 py-3 text-[16px] font-bold text-[#B42323]">
                        Nos mande o comprovante por gentileza.
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyPixKey}
                        className="flex min-h-[56px] w-full flex-col items-start justify-between gap-2.5 rounded-xl border-2 border-[#B42323] bg-[#B42323]/[0.07] px-4 py-3.5 text-left transition-colors duration-150 hover:bg-[#B42323]/[0.13] sm:flex-row sm:items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42323]"
                      >
                        <span className="min-w-0 space-y-0.5">
                          <span className="block text-[16px] font-bold text-[#8F1A1A]">
                            Mangusta Restaurante — Pague com Pix
                          </span>
                          <span className="block text-[16.5px] text-[#2E1612]">
                            Chave Pix:{' '}
                            <strong className="font-extrabold tracking-wide tabular-nums">
                              {RESTAURANT_INFO.pixKey}
                            </strong>
                          </span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-2 rounded-lg border-2 border-[#2E1612] bg-[#FAF4E4] px-3.5 py-2 text-[15.5px] font-bold text-[#2E1612] whitespace-nowrap">
                          {pixCopied ? (
                            <>
                              <Check className="h-4 w-4 shrink-0 text-[#244F33]" aria-hidden="true" />
                              <span className="text-[#244F33]">Chave Pix copiada!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4 shrink-0 text-[#B42323]" aria-hidden="true" />
                              <span>Copiar chave Pix</span>
                            </>
                          )}
                        </span>
                      </button>
                      {pixCopied && (
                        <p role="status" className="text-[15.5px] font-semibold text-[#244F33]">
                          Chave Pix {RESTAURANT_INFO.pixKey} copiada! Agora é só colar no aplicativo do seu banco.
                        </p>
                      )}
                    </div>
                  )}

                  {copyFeedback && (
                    <p role="status" className="text-[15.5px] font-semibold text-[#244F33]">
                      {copyFeedback}
                    </p>
                  )}

                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg border-2 border-[#2E1612] bg-[#B42323] px-5 py-3 text-[16.5px] font-bold text-white shadow-[3px_3px_0_#2E1612] transition-colors duration-150 hover:bg-[#8F1A1A] sm:flex-1 sm:whitespace-nowrap"
                    >
                      <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Enviar no WhatsApp Agora</span>
                      <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>

                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg border-2 border-[#2E1612]/35 bg-[#FAF4E4] px-5 py-3 text-[16.5px] font-bold text-[#2E1612] transition-colors duration-150 hover:bg-[#F2E7CC] sm:w-auto sm:whitespace-nowrap cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="h-4 w-4 shrink-0 text-[#244F33]" aria-hidden="true" />
                          <span>Pedido Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Copiar Pedido</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsReady(false)}
                      className="inline-flex min-h-[52px] w-full items-center justify-center px-4 py-3 text-[16.5px] font-semibold text-[#4A2B24] hover:text-[#2E1612] sm:w-auto sm:whitespace-nowrap cursor-pointer"
                    >
                      Editar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
