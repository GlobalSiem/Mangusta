export type MenuCategory = 'proteinas' | 'guarnicoes' | 'saladas' | 'bebidas' | 'sobremesas';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  // Opcional para permitir itens seed sem redundância; derivado via CATEGORY_META quando ausente
  categoryLabel?: string;
  preparation: string;
  description: string;
  available: boolean;
  price?: number;
  sortOrder: number;
}

export type QuentinhaSizeId = 'P' | 'M' | 'G' | 'especial';
export type OrderMode = QuentinhaSizeId | 'proteina_kg';

export interface QuentinhaPrices {
  P: number;
  M: number;
  G: number;
  especial: number;
}

export const QUENTINHA_SIZE_LABELS: Record<QuentinhaSizeId, string> = {
  P: 'Quentinha P',
  M: 'Quentinha M',
  G: 'Quentinha G',
  especial: 'Porção Especial (Sex/Sáb)',
};

export const DEFAULT_QUENTINHA_PRICES: QuentinhaPrices = {
  P: 19,
  M: 22,
  G: 0,
  especial: 0,
};

export const DEFAULT_PROTEINA_KG_PRICE = 65;

export const QUENTINHA_MAX_PROTEINS: Record<QuentinhaSizeId, number> = {
  P: 1,
  M: 2,
  G: 2,
  especial: 2,
};

export const MAX_GUARNICOES = 4;
export const MAX_SALADAS_FRUTAS = 3;

// Função unificada para evitar repetição das descrições entre M, G e especial
export function buildSizeNote(sizeId: QuentinhaSizeId): string {
  if (sizeId === 'P') {
    return `1 opção de proteína + até ${MAX_GUARNICOES} guarnições e até ${MAX_SALADAS_FRUTAS} saladas e frutas.`;
  }
  return `Até 2 proteínas (pode escolher duas diferentes ou repetir a mesma) + até ${MAX_GUARNICOES} guarnições e até ${MAX_SALADAS_FRUTAS} saladas e frutas.`;
}

export const QUENTINHA_SIZE_NOTES: Record<QuentinhaSizeId, string> = {
  P: buildSizeNote('P'),
  M: buildSizeNote('M'),
  G: buildSizeNote('G'),
  especial: buildSizeNote('especial'),
};

export const TODAY_SPECIAL_ITEM_ID = 'especial-do-dia';
export const MAX_WEEKLY_SPECIALS_PER_DAY = 10;

export type WeekDayKey = 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom';

export interface WeeklySpecialItem {
  id: string;
  name: string;
  description: string;
  active: boolean;
}

export interface WeeklySpecialEntry {
  name: string;
  description: string;
  active: boolean;
  items?: WeeklySpecialItem[];
}

export interface TodaySpecialProtein extends WeeklySpecialItem {
  proteinItemId: string;
}

export function sanitizeSpecialItemId(raw: string, fallbackIndex = 0): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned || `especial-${fallbackIndex + 1}`;
}

export function getDaySpecialItems(entry: WeeklySpecialEntry | undefined): WeeklySpecialItem[] {
  if (!entry) return [];
  if (Array.isArray(entry.items) && entry.items.length > 0) {
    return entry.items
      .slice(0, MAX_WEEKLY_SPECIALS_PER_DAY)
      .map((item, idx) => ({
        id: sanitizeSpecialItemId(String(item?.id ?? ''), idx),
        name: String(item?.name ?? '').trim().slice(0, 80),
        description: String(item?.description ?? '').trim().slice(0, 220),
        active: Boolean(item?.active),
      }))
      .filter((item) => item.name.length > 0);
  }
  const cleanName = entry.name.trim().slice(0, 80);
  if (!cleanName) return [];
  return [
    {
      id: 'especial-1',
      name: cleanName,
      description: entry.description.trim().slice(0, 220),
      active: Boolean(entry.active),
    },
  ];
}

export function getActiveDaySpecialItems(entry: WeeklySpecialEntry | undefined): WeeklySpecialItem[] {
  return getDaySpecialItems(entry).filter((item) => item.active && item.name.length > 0);
}

export type WeeklySpecialsSchedule = Record<WeekDayKey, WeeklySpecialEntry>;

export const WEEK_DAYS: {key: WeekDayKey; label: string; shortLabel: string}[] = [
  {key: 'seg', label: 'Segunda-feira', shortLabel: 'Segunda'},
  {key: 'ter', label: 'Terça-feira', shortLabel: 'Terça'},
  {key: 'qua', label: 'Quarta-feira', shortLabel: 'Quarta'},
  {key: 'qui', label: 'Quinta-feira', shortLabel: 'Quinta'},
  {key: 'sex', label: 'Sexta-feira', shortLabel: 'Sexta'},
  {key: 'sab', label: 'Sábado', shortLabel: 'Sábado'},
  {key: 'dom', label: 'Domingo', shortLabel: 'Domingo'},
];

export const DEFAULT_WEEKLY_SPECIALS: WeeklySpecialsSchedule = {
  seg: {name: '', description: '', active: false},
  ter: {name: '', description: '', active: false},
  qua: {name: '', description: '', active: false},
  qui: {name: '', description: '', active: false},
  sex: {
    name: 'Panelada Cearense',
    description:
      'Receita tradicional preparada com cozimento longo, caldo encorpado, coentro fresco e limão.',
    active: true,
  },
  sab: {
    name: 'Feijoada Caseira',
    description:
      'Feijão-preto cozido lentamente com cortes selecionados de porco, calabresa, arroz branco, farofa e laranja.',
    active: true,
  },
  dom: {name: '', description: '', active: false},
};

export function formatWeightLabel(grams: number): string {
  const safeGrams = Math.max(100, Math.round(grams));
  if (safeGrams < 1000) return `${safeGrams} g`;
  return `${(safeGrams / 1000).toLocaleString('pt-BR', {maximumFractionDigits: 2})} kg`;
}

export interface FortalezaTimeInfo {
  dateKey: string;
  yesterdayKey: string;
  hour: number;
  minute: number;
  timeFormatted: string;
  dateFormatted: string;
  isFriOrSat: boolean;
  dayOfWeekKey: WeekDayKey;
}

// Mapa unificado de metadados de categorias (singular + plural)
export const CATEGORY_META: Record<MenuCategory, {singular: string; plural: string}> = {
  proteinas: {singular: 'Proteína', plural: 'Proteínas'},
  guarnicoes: {singular: 'Guarnição', plural: 'Guarnições'},
  saladas: {singular: 'Salada / Fruta', plural: 'Saladas e Frutas'},
  bebidas: {singular: 'Bebida', plural: 'Bebidas'},
  sobremesas: {singular: 'Sobremesa', plural: 'Sobremesas'},
};

// Aliases temporários derivados de CATEGORY_META para compatibilidade com módulos existentes
export const CATEGORY_LABELS: Record<MenuCategory, string> = {
  proteinas: CATEGORY_META.proteinas.singular,
  guarnicoes: CATEGORY_META.guarnicoes.singular,
  saladas: CATEGORY_META.saladas.singular,
  bebidas: CATEGORY_META.bebidas.singular,
  sobremesas: CATEGORY_META.sobremesas.singular,
};

export const CATEGORY_PLURALS: Record<MenuCategory, string> = {
  proteinas: CATEGORY_META.proteinas.plural,
  guarnicoes: CATEGORY_META.guarnicoes.plural,
  saladas: CATEGORY_META.saladas.plural,
  bebidas: CATEGORY_META.bebidas.plural,
  sobremesas: CATEGORY_META.sobremesas.plural,
};

function formatHourMinuteLabel(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}h${String(minute).padStart(2, '0')}`;
}

export function getFortalezaTimeInfo(now: Date = new Date()): FortalezaTimeInfo {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  }).formatToParts(now);

  const getPart = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');
  const hour = Number(getPart('hour')) % 24;
  const minute = Number(getPart('minute'));
  const weekday = getPart('weekday').toLowerCase();

  const dateKey = `${year}-${month}-${day}`;

  // Calculate yesterday and day-of-week safely from UTC noon of dateKey
  const baseDate = new Date(`${dateKey}T12:00:00Z`);
  const utcDay = baseDate.getUTCDay(); // 0=Sun..6=Sat
  const dayMap: Record<number, WeekDayKey> = {
    0: 'dom',
    1: 'seg',
    2: 'ter',
    3: 'qua',
    4: 'qui',
    5: 'sex',
    6: 'sab',
  };
  const dayOfWeekKey: WeekDayKey = dayMap[utcDay] ?? 'seg';

  baseDate.setUTCDate(baseDate.getUTCDate() - 1);
  const yesterdayKey = baseDate.toISOString().slice(0, 10);

  const dateFormatted = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Fortaleza',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(now);

  const timeFormatted = formatHourMinuteLabel(hour, minute);
  const isFriOrSat =
    weekday.startsWith('fri') ||
    weekday.startsWith('sat') ||
    weekday.startsWith('sex') ||
    weekday.startsWith('sáb');

  return {
    dateKey,
    yesterdayKey,
    hour,
    minute,
    timeFormatted,
    dateFormatted,
    isFriOrSat,
    dayOfWeekKey,
  };
}

// Labels de horário gerados dinamicamente a partir das constantes numéricas
export const DELIVERY_CLOSE_HOUR = 13;
export const DELIVERY_CLOSE_MINUTE = 45;
export const DELIVERY_CLOSE_LABEL = formatHourMinuteLabel(
  DELIVERY_CLOSE_HOUR,
  DELIVERY_CLOSE_MINUTE
);
export const SALON_CLOSE_HOUR = 14;
export const SALON_CLOSE_MINUTE = 0;
export const SALON_CLOSE_LABEL = formatHourMinuteLabel(
  SALON_CLOSE_HOUR,
  SALON_CLOSE_MINUTE
);
export const FREE_DELIVERY_METERS = 2000;
export const FREE_DELIVERY_KM = 2.0;
export const DEFAULT_FEE_PER_KM = 2.5;

export interface DeliveryFeeBreakdown {
  distanceMeters: number;
  distanceKm: number;
  excessMeters: number;
  blocks100m: number;
  feePer100m: number;
  fee: number;
  isFree: boolean;
}

export function calculateDeliveryFeeFromMeters(
  distanceMeters: number,
  feePerKm: number = DEFAULT_FEE_PER_KM
): DeliveryFeeBreakdown {
  const safeMeters = Number.isFinite(distanceMeters) ? Math.max(0, Math.round(distanceMeters)) : 0;
  const distanceKm = safeMeters / 1000;
  const safeFeePerKm = Number.isFinite(feePerKm) ? Math.max(0, feePerKm) : DEFAULT_FEE_PER_KM;
  const feePer100m = safeFeePerKm / 10;

  if (safeMeters <= FREE_DELIVERY_METERS) {
    return {
      distanceMeters: safeMeters,
      distanceKm,
      excessMeters: 0,
      blocks100m: 0,
      feePer100m,
      fee: 0,
      isFree: true,
    };
  }

  const excessMeters = safeMeters - FREE_DELIVERY_METERS;
  const blocks100m = Math.ceil(excessMeters / 100);
  const fee = Math.round(blocks100m * feePer100m * 100) / 100;

  return {
    distanceMeters: safeMeters,
    distanceKm,
    excessMeters,
    blocks100m,
    feePer100m,
    fee,
    isFree: false,
  };
}

// Formatação BRL unificada com parâmetro opcional de símbolo monetário
export function formatBRL(value: number, withCurrency = true): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value * 100) / 100) : 0;
  return safe.toLocaleString('pt-BR', {
    ...(withCurrency ? {style: 'currency', currency: 'BRL'} : {}),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatBRLDecimal(value: number): string {
  return formatBRL(value, false);
}

export function parseBRLInput(raw: string, max = 500): number {
  const cleaned = raw.replace(/[R$\s]/gi, '').trim();
  if (!cleaned) return 0;
  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(max, Math.max(0, Math.round(parsed * 100) / 100));
}

export const RESTAURANT_INFO = {
  name: 'Mangusta Restaurante',
  whatsappNumber: '5585994147020',
  phoneDisplay: '(85) 99414-7020',
  pixKey: '85994147020',
  address: 'Rua da Assunção, 1195 — José Bonifácio',
  city: 'Fortaleza, CE · CEP 60050-011',
  hours: 'Segunda a Sábado · 11h00 às 14h00',
  deliveryRule: 'Delivery das 08h00 às 13h45 · Salão até 14h00 · Delivery grátis até 2 km',
  googleShareUrl: 'https://share.google/AOGEFqBj972OUxpbx',
  logoImage: '/src/assets/images/mangusta_logo_hq_1796822411303.jpg',
  heroImage: '/src/assets/images/hero_mangusta_buffet_1796333297847.jpg',
  menuShowcaseImage: '/src/assets/images/carnes_guarnicoes_caseiras_1796333299283.jpg',
  xiloSertaoImage: '/src/assets/images/xilogravura_sertao_cearense_1796405082878.jpg',
  xiloPanoramaImage: '/src/assets/images/xilogravura_faixa_nordestina_1796405083549.jpg',
};

// Propriedade categoryLabel removida dos itens seed; derivada de CATEGORY_META
export const DEFAULT_MENU_ITEMS: MenuItem[] = [
  // Proteínas
  {
    id: 'frango',
    name: 'Frango',
    category: 'proteinas',
    preparation: 'Assado dourado · Grelhado · Ao molho caseiro',
    description:
      'Coxa, sobrecoxa e filé temperados com alho, limão e ervas frescas, sempre macios por dentro e bem dourados por fora.',
    available: true,
    sortOrder: 10,
  },
  {
    id: 'porco',
    name: 'Porco',
    category: 'proteinas',
    preparation: 'Bisteca na chapa · Costelinha · Pernil assado',
    description:
      'Cortes suínos suculentos preparados na medida certa, com tempero de alho, cebola e cheiro-verde que marca o sabor caseiro.',
    available: true,
    sortOrder: 20,
  },
  {
    id: 'gado',
    name: 'Gado',
    category: 'proteinas',
    preparation: 'Carne de panela · Bife acebolado · Assado',
    description:
      'Carne bovina macia cozida lentamente no próprio caldo ou grelhada na hora com cebola caramelizada.',
    available: true,
    sortOrder: 30,
  },
  {
    id: 'carne-de-sol',
    name: 'Carne de sol na chapa',
    category: 'proteinas',
    preparation: 'Com cebola roxa e manteiga da terra',
    description:
      'Tiras macias de carne de sol selecionada salteadas na chapa quente com cebola roxa e cheiro-verde.',
    available: true,
    sortOrder: 32,
  },
  {
    id: 'peixe-frito',
    name: 'Peixe frito',
    category: 'proteinas',
    preparation: 'Postas crocantes com toque de limão',
    description:
      'Postas de peixe temperadas no alho e limão, empanadas levemente e fritas na hora até ficarem douradas.',
    available: true,
    sortOrder: 34,
  },
  {
    id: 'linguica-toscana',
    name: 'Linguiça toscana',
    category: 'proteinas',
    preparation: 'Assada e acebolada',
    description:
      'Linguiça suculenta assada até dourar e finalizada com rodelas de cebola na chapa.',
    available: true,
    sortOrder: 36,
  },
  {
    id: 'figado-acebolado',
    name: 'Fígado acebolado',
    category: 'proteinas',
    preparation: 'Com pimentão e cebola dourada',
    description:
      'Iscas de fígado bovino bem temperadas, macias e salteadas rapidamente com cebola e pimentão.',
    available: true,
    sortOrder: 38,
  },
  // Guarnições
  {
    id: 'baiao-de-dois',
    name: 'Baião de dois',
    category: 'guarnicoes',
    preparation: 'Receita tradicional cearense',
    description:
      'Arroz e feijão-de-corda cozidos juntos com queijo coalho em cubos, nata e cheiro-verde fresquinho.',
    available: true,
    sortOrder: 40,
  },
  {
    id: 'vatapa',
    name: 'Vatapá',
    category: 'guarnicoes',
    preparation: 'Cremoso e aromático',
    description:
      'Vatapá aveludado preparado com leite de coco, azeite de dendê na medida equilibrada e temperos naturais.',
    available: true,
    sortOrder: 50,
  },
  {
    id: 'farofa-de-cuscuz',
    name: 'Farofa de cuscuz',
    category: 'guarnicoes',
    preparation: 'Nordestina na manteiga da terra',
    description:
      'Flocão de milho refogado com manteiga, cebola roxa, cheiro-verde e pedacinhos crocantes de bacon.',
    available: true,
    sortOrder: 60,
  },
  {
    id: 'arroz',
    name: 'Arroz',
    category: 'guarnicoes',
    preparation: 'Branco soltinho feito na hora',
    description:
      'Arroz branco leve, soltinho e refogado suavemente no alho para acompanhar qualquer proteína do dia.',
    available: true,
    sortOrder: 70,
  },
  {
    id: 'feijao',
    name: 'Feijão',
    category: 'guarnicoes',
    preparation: 'Caldo encorpado e caseiro',
    description:
      'Feijão cozido diariamente com folha de louro e refogado fresco de alho e cebola.',
    available: true,
    sortOrder: 80,
  },
  {
    id: 'macarrao',
    name: 'Macarrão',
    category: 'guarnicoes',
    preparation: 'Ao molho caseiro ou alho e óleo',
    description:
      'Massa cozida no ponto certo com molho de tomate caseiro bem temperado e toque de manjericão.',
    available: true,
    sortOrder: 90,
  },
  {
    id: 'farofa',
    name: 'Farofa',
    category: 'guarnicoes',
    preparation: 'Torrada e crocante',
    description:
      'Farinha de mandioca regional torrada lentamente com manteiga, cebola dourada e tempero da casa.',
    available: true,
    sortOrder: 100,
  },
  {
    id: 'pure-de-macaxeira',
    name: 'Purê de macaxeira',
    category: 'guarnicoes',
    preparation: 'Cremoso com manteiga e queijo',
    description:
      'Macaxeira cozida e batida com manteiga da terra e toque de queijo coalho para acompanhar carnes e peixes.',
    available: true,
    sortOrder: 102,
  },
  {
    id: 'batata-frita',
    name: 'Batata frita',
    category: 'guarnicoes',
    preparation: 'Sequinha e crocante',
    description:
      'Porção de batatas fritas na hora com leve toque de sal para completar o prato ou a marmita.',
    available: true,
    sortOrder: 104,
  },
  // Saladas
  {
    id: 'salada-verde',
    name: 'Salada verde',
    category: 'saladas',
    preparation: 'Folhas selecionadas do dia',
    description:
      'Mix fresco de alface crocante, rúcula, tomate maduro e pepino higienizados e repostos ao longo do almoço.',
    available: true,
    sortOrder: 110,
  },
  {
    id: 'salada-de-batata',
    name: 'Salada de batata',
    category: 'saladas',
    preparation: 'Cremosa e refrescante',
    description:
      'Batatas cozidas al dente envolvidas em maionese leve da casa, cenoura, milho, ervilha e ovo cozido.',
    available: true,
    sortOrder: 120,
  },
  {
    id: 'vinagrete',
    name: 'Vinagrete fresco',
    category: 'saladas',
    preparation: 'Tomate, cebola e cheiro-verde',
    description:
      'Molho à campanha tradicional com tomate maduro, cebola, pimentão e coentro temperados no azeite e limão.',
    available: true,
    sortOrder: 122,
  },
  {
    id: 'salada-repolho',
    name: 'Salada de repolho com cenoura',
    category: 'saladas',
    preparation: 'Crocante com milho verde',
    description:
      'Repolho branco e roxo cortados bem fininhos com cenoura ralada e milho verde.',
    available: true,
    sortOrder: 124,
  },
  {
    id: 'salada-feijao-fradinho',
    name: 'Salada de feijão-fradinho',
    category: 'saladas',
    preparation: 'Nordestina no azeite e coentro',
    description:
      'Feijão-fradinho cozido al dente com cebola roxa, pimentão colorido, tomate e cheiro-verde fresco.',
    available: true,
    sortOrder: 126,
  },
  {
    id: 'melancia-fresca',
    name: 'Melancia fresca',
    category: 'saladas',
    preparation: 'Fatias ou cubos gelados',
    description:
      'Fruta fresca da estação selecionada e cortada no dia para acompanhar a refeição.',
    available: true,
    sortOrder: 127,
  },
  {
    id: 'abacaxi-fresco',
    name: 'Abacaxi fresco',
    category: 'saladas',
    preparation: 'Em rodelas ou cubos docinhos',
    description:
      'Abacaxi maduro e refrescante cortado na hora para equilibrar o almoço.',
    available: true,
    sortOrder: 128,
  },
  // Bebidas
  {
    id: 'sucos-naturais',
    name: 'Sucos naturais da fruta',
    category: 'bebidas',
    preparation: 'Caju · Goiaba · Acerola · Maracujá',
    description:
      'Polpa e frutas selecionadas batidas na hora, bem geladas para acompanhar seu almoço.',
    available: true,
    price: 7,
    sortOrder: 130,
  },
  {
    id: 'cajuina',
    name: 'Cajuína gelada',
    category: 'bebidas',
    preparation: 'Tradicional do Ceará · 250ml / 500ml',
    description:
      'Bebida típica cearense feita de suco de caju clarificado, sem adição de açúcar e servida bem gelada.',
    available: true,
    price: 6,
    sortOrder: 135,
  },
  {
    id: 'refrigerantes',
    name: 'Refrigerantes',
    category: 'bebidas',
    preparation: 'Lata 350ml · 1L · 2L',
    description:
      'Opções tradicionais e zero açúcar bem geladas para o salão ou delivery.',
    available: true,
    price: 6,
    sortOrder: 140,
  },
  {
    id: 'agua-de-coco',
    name: 'Água de coco',
    category: 'bebidas',
    preparation: 'Natural e gelada · 300ml / 500ml',
    description:
      'Água de coco verde bem gelada e refrescante para os dias quentes de Fortaleza.',
    available: true,
    price: 6,
    sortOrder: 145,
  },
  {
    id: 'agua-mineral',
    name: 'Água mineral',
    category: 'bebidas',
    preparation: 'Com ou sem gás · 500ml',
    description: 'Água mineral natural ou com gás servida bem gelada.',
    available: true,
    price: 3.5,
    sortOrder: 150,
  },
  // Sobremesas
  {
    id: 'pudim-caseiro',
    name: 'Pudim de leite caseiro',
    category: 'sobremesas',
    preparation: 'Calda caramelizada artesanal',
    description:
      'Pudim cremoso de leite condensado feito na cozinha do Mangusta com calda de caramelo dourada.',
    available: true,
    price: 8,
    sortOrder: 160,
  },
  {
    id: 'mousse-do-dia',
    name: 'Mousse do dia',
    category: 'sobremesas',
    preparation: 'Maracujá · Limão · Chocolate',
    description:
      'Porção individual leve e refrescante preparada diariamente pela nossa cozinha.',
    available: true,
    price: 7,
    sortOrder: 170,
  },
  {
    id: 'pave-tradicional',
    name: 'Pavê tradicional',
    category: 'sobremesas',
    preparation: 'Creme branco e chocolate',
    description:
      'Sobremesa gelada em camadas de biscoito umedecido, creme suave e cobertura de chocolate.',
    available: true,
    price: 8,
    sortOrder: 175,
  },
  {
    id: 'doce-regional',
    name: 'Doce regional',
    category: 'sobremesas',
    preparation: 'Doce de leite · Cocada cremosa',
    description:
      'Doces típicos nordestinos para fechar o almoço com gosto de casa.',
    available: true,
    price: 6,
    sortOrder: 180,
  },
  {
    id: 'salada-de-frutas',
    name: 'Salada de frutas',
    category: 'sobremesas',
    preparation: 'Frutas frescas da estação',
    description:
      'Combinação leve de mamão, manga, banana, melão e abacaxi cortados no dia.',
    available: true,
    price: 7,
    sortOrder: 185,
  },
];
