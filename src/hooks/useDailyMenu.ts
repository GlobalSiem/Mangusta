import {useEffect, useMemo, useState} from 'react';
import {onAuthStateChanged, signInWithPopup, signOut, type User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  CATEGORY_LABELS,
  DEFAULT_FEE_PER_KM,
  DEFAULT_MENU_ITEMS,
  DEFAULT_PROTEINA_KG_PRICE,
  DEFAULT_QUENTINHA_PRICES,
  DEFAULT_WEEKLY_SPECIALS,
  DELIVERY_CLOSE_HOUR,
  DELIVERY_CLOSE_MINUTE,
  MAX_WEEKLY_SPECIALS_PER_DAY,
  SALON_CLOSE_HOUR,
  SALON_CLOSE_MINUTE,
  TODAY_SPECIAL_ITEM_ID,
  WEEK_DAYS,
  getActiveDaySpecialItems,
  getFortalezaTimeInfo,
  sanitizeSpecialItemId,
  type MenuCategory,
  type MenuItem,
  type QuentinhaPrices,
  type TodaySpecialProtein,
  type WeekDayKey,
  type WeeklySpecialEntry,
  type WeeklySpecialItem,
  type WeeklySpecialsSchedule,
} from '../data/menuData';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';

export interface DailyMenuMeta {
  dateKey: string;
  isPublished: boolean;
  deliveryOpenHour: number;
  deliveryFeePerKm?: number;
  priceQuentinhaP?: number;
  priceQuentinhaM?: number;
  priceQuentinhaG?: number;
  pricePorcaoEspecial?: number;
  priceProteinaKg?: number;
  dailyNote: string;
  feijoadaActive: boolean;
  paneladaActive: boolean;
  updatedByUid: string;
  updatedByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface NewDailyItemInput {
  name: string;
  category: MenuCategory;
  preparation: string;
  description: string;
  price?: number;
}

export interface AuthorizedUserRecord {
  email: string;
  name: string;
  position: string;
  role: 'admin';
  active: boolean;
  addedByUid: string;
  addedByEmail: string;
  updatedByUid?: string;
  updatedByEmail?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AuthorizedUserInput {
  email: string;
  name: string;
  position: string;
  active?: boolean;
}

export interface AuthorizedUserUpdateInput {
  name: string;
  position: string;
  active: boolean;
}

export interface DebugSettings {
  enableDebugMode: boolean;
  updatedByUid?: string;
  updatedByName?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

const DEFAULT_PRICE_BY_ID = new Map(
  DEFAULT_MENU_ITEMS.filter((i) => typeof i.price === 'number').map((i) => [i.id, i.price as number])
);

function sanitizePrice(raw: unknown, fallback = 0): number {
  const normalized =
    typeof raw === 'string'
      ? Number(
          raw
            .replace(/[R$\s]/gi, '')
            .replace(/\.(?=\d{3}(?:[,.]|$))/g, '')
            .replace(',', '.')
        )
      : Number(raw);
  if (!Number.isFinite(normalized)) return fallback;
  return Math.min(500, Math.max(0, Math.round(normalized * 100) / 100));
}

function sanitizeId(raw: string): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return normalized || `item-${Date.now()}`;
}

export function useDailyMenu() {
  const [timeInfo, setTimeInfo] = useState(() => getFortalezaTimeInfo());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [dailyMeta, setDailyMeta] = useState<DailyMenuMeta | null>(null);
  const [firestoreItems, setFirestoreItems] = useState<MenuItem[]>([]);
  const [weeklySpecials, setWeeklySpecials] = useState<WeeklySpecialsSchedule>(
    DEFAULT_WEEKLY_SPECIALS
  );
  const [hasSavedWeeklySpecials, setHasSavedWeeklySpecials] = useState(false);
  const [debugSettings, setDebugSettings] = useState<DebugSettings>({enableDebugMode: false});
  const [hasSavedDebugSettings, setHasSavedDebugSettings] = useState(false);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [authorizedUsers, setAuthorizedUsers] = useState<AuthorizedUserRecord[]>([]);

  // Refresh Fortaleza clock every 30 seconds
  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeInfo(getFortalezaTimeInfo());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Auth listener + admin verification
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      const isBootstrapped =
        nextUser.emailVerified &&
        nextUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

      if (isBootstrapped) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }

      try {
        const emailLower = nextUser.email?.trim().toLowerCase() ?? '';
        const [adminSnap, authorizedSnap] = await Promise.all([
          getDoc(doc(db, 'admins', nextUser.uid)),
          nextUser.emailVerified && EMAIL_PATTERN.test(emailLower)
            ? getDoc(doc(db, 'authorizedUsers', emailLower))
            : Promise.resolve(null),
        ]);
        const authUserData = authorizedSnap?.exists() ? authorizedSnap.data() : null;
        const isAuthorizedActive = Boolean(
          authUserData && (authUserData.active === undefined || authUserData.active === true)
        );
        setIsAdmin(
          Boolean(nextUser.emailVerified && (adminSnap.exists() || isAuthorizedActive))
        );
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Real-time subscription to authorized team users (admin only)
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setAuthorizedUsers([]);
      return;
    }

    const usersQuery = query(
      collection(db, 'authorizedUsers'),
      where('role', '==', 'admin'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      usersQuery,
      (snapshot) => {
        const loaded: AuthorizedUserRecord[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              email: String(d.email ?? docSnap.id).toLowerCase(),
              name: String(d.name ?? ''),
              position: String(d.position ?? ''),
              role: 'admin' as const,
              active: d.active === undefined ? true : Boolean(d.active),
              addedByUid: String(d.addedByUid ?? ''),
              addedByEmail: String(d.addedByEmail ?? ''),
              updatedByUid: d.updatedByUid ? String(d.updatedByUid) : undefined,
              updatedByEmail: d.updatedByEmail ? String(d.updatedByEmail) : undefined,
              createdAt: (d.createdAt as Timestamp | null | undefined) ?? null,
              updatedAt: (d.updatedAt as Timestamp | null | undefined) ?? null,
            };
          })
          .sort((a, b) => a.email.localeCompare(b.email));
        setAuthorizedUsers(loaded);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'authorizedUsers');
      }
    );

    return () => unsubscribe();
  }, [authReady, isAdmin]);

  // Real-time subscription to today's menu document and items subcollection
  useEffect(() => {
    if (!authReady) return;

    const menuDocPath = `dailyMenus/${timeInfo.dateKey}`;
    const itemsCollectionPath = `dailyMenus/${timeInfo.dateKey}/items`;

    setLoadingMenu(true);

    const unsubMeta = onSnapshot(
      doc(db, 'dailyMenus', timeInfo.dateKey),
      (snapshot) => {
        if (snapshot.exists()) {
          setDailyMeta(snapshot.data() as DailyMenuMeta);
        } else {
          setDailyMeta(null);
        }
        setLoadingMenu(false);
      },
      (error) => {
        setLoadingMenu(false);
        handleFirestoreError(error, OperationType.GET, menuDocPath);
      }
    );

    const itemsQuery = query(
      collection(db, 'dailyMenus', timeInfo.dateKey, 'items'),
      orderBy('sortOrder', 'asc'),
      limit(100)
    );

    const unsubItems = onSnapshot(
      itemsQuery,
      (snapshot) => {
        const loaded: MenuItem[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const id = String(data.id ?? docSnap.id);
          const category = (data.category as MenuCategory) || 'guarnicoes';
          const isExtraPriced = category === 'bebidas' || category === 'sobremesas';
          const rawPrice =
            data.price !== undefined && data.price !== null
              ? Number(data.price)
              : DEFAULT_PRICE_BY_ID.get(id);
          const price = isExtraPriced
            ? sanitizePrice(rawPrice, 0)
            : typeof data.price === 'number' && data.price > 0
              ? sanitizePrice(data.price, 0)
              : undefined;

          return {
            id,
            name: String(data.name ?? ''),
            category,
            categoryLabel: CATEGORY_LABELS[category] ?? 'Prato',
            preparation: String(data.preparation ?? ''),
            description: String(data.description ?? ''),
            available: Boolean(data.available),
            ...(price !== undefined ? {price} : {}),
            sortOrder: Number(data.sortOrder ?? 100),
          };
        });
        const CATEGORY_ORDER: Record<MenuCategory, number> = {
          proteinas: 0,
          guarnicoes: 1,
          saladas: 2,
          bebidas: 3,
          sobremesas: 4,
        };
        loaded.sort((a, b) => {
          const catDiff = (CATEGORY_ORDER[a.category] ?? 99) - (CATEGORY_ORDER[b.category] ?? 99);
          if (catDiff !== 0) return catDiff;
          return a.sortOrder - b.sortOrder;
        });
        setFirestoreItems(loaded);
      },
      (error) => {
        setAdminError('Não foi possível sincronizar os itens do cardápio.');
        handleFirestoreError(error, OperationType.LIST, itemsCollectionPath);
      }
    );

    const unsubWeekly = onSnapshot(
      doc(db, 'settings', 'weeklySpecials'),
      (snapshot) => {
        if (snapshot.exists()) {
          const raw = snapshot.data() as Partial<Record<WeekDayKey, Partial<WeeklySpecialEntry>>>;
          const parsed = {} as WeeklySpecialsSchedule;
          WEEK_DAYS.forEach(({key}) => {
            const entry = raw[key];
            const parsedItems: WeeklySpecialItem[] | undefined = Array.isArray(entry?.items)
              ? entry.items.slice(0, MAX_WEEKLY_SPECIALS_PER_DAY).map((it, idx) => ({
                  id: sanitizeSpecialItemId(String(it?.id ?? ''), idx),
                  name: typeof it?.name === 'string' ? it.name.slice(0, 80) : '',
                  description:
                    typeof it?.description === 'string' ? it.description.slice(0, 220) : '',
                  active: Boolean(it?.active),
                }))
              : undefined;

            parsed[key] = {
              name: typeof entry?.name === 'string' ? entry.name.slice(0, 80) : '',
              description:
                typeof entry?.description === 'string' ? entry.description.slice(0, 220) : '',
              active: Boolean(entry?.active),
              ...(parsedItems ? {items: parsedItems} : {}),
            };
          });
          setWeeklySpecials(parsed);
          setHasSavedWeeklySpecials(true);
        } else {
          setWeeklySpecials(DEFAULT_WEEKLY_SPECIALS);
          setHasSavedWeeklySpecials(false);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'settings/weeklySpecials');
      }
    );

    const unsubDebug = onSnapshot(
      doc(db, 'settings', 'debugSettings'),
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data() as Partial<DebugSettings>;
          setDebugSettings({
            enableDebugMode: Boolean(data.enableDebugMode),
            updatedByUid: data.updatedByUid ? String(data.updatedByUid) : undefined,
            updatedByName: data.updatedByName ? String(data.updatedByName) : undefined,
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          });
          setHasSavedDebugSettings(true);
        } else {
          setDebugSettings({enableDebugMode: false});
          setHasSavedDebugSettings(false);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'settings/debugSettings');
      }
    );

    return () => {
      unsubMeta();
      unsubItems();
      unsubWeekly();
      unsubDebug();
    };
  }, [authReady, timeInfo.dateKey]);

  const signInAdmin = async () => {
    setAdminError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAdminError(
        error instanceof Error ? error.message : 'Não foi possível entrar com sua conta Google.'
      );
    }
  };

  const signOutAdmin = async () => {
    setAdminError(null);
    await signOut(auth);
  };

  const publishMenuFromSeed = async (
    seedItems: MenuItem[] = DEFAULT_MENU_ITEMS,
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
  ) => {
    if (!user || !isAdmin) {
      setAdminError('Apenas a equipe autorizada pode atualizar o cardápio.');
      return;
    }

    setSaving(true);
    setAdminError(null);
    const menuPath = `dailyMenus/${timeInfo.dateKey}`;

    try {
      const batch = writeBatch(db);
      const menuRef = doc(db, 'dailyMenus', timeInfo.dateKey);
      const existingSnap = await getDoc(menuRef);

      const safeNote = (
        overrides?.dailyNote ??
        dailyMeta?.dailyNote ??
        'Cardápio fresquinho do dia preparado na hora com tempero cearense.'
      )
        .trim()
        .slice(0, 240);

      const rawFee = Number(
        overrides?.deliveryFeePerKm ?? dailyMeta?.deliveryFeePerKm ?? DEFAULT_FEE_PER_KM
      );
      const safeFeePerKm = Number.isFinite(rawFee)
        ? Math.min(50, Math.max(0, Math.round(rawFee * 100) / 100))
        : DEFAULT_FEE_PER_KM;
      const rawOpenHour = Number(overrides?.deliveryOpenHour ?? dailyMeta?.deliveryOpenHour ?? 8);
      const safeOpenHour = Number.isFinite(rawOpenHour)
        ? Math.min(23, Math.max(0, Math.round(rawOpenHour)))
        : 8;
      const safePriceP = sanitizePrice(
        overrides?.priceQuentinhaP ?? dailyMeta?.priceQuentinhaP ?? DEFAULT_QUENTINHA_PRICES.P
      );
      const safePriceM = sanitizePrice(
        overrides?.priceQuentinhaM ?? dailyMeta?.priceQuentinhaM ?? DEFAULT_QUENTINHA_PRICES.M
      );
      const safePriceG = sanitizePrice(
        overrides?.priceQuentinhaG ?? dailyMeta?.priceQuentinhaG ?? DEFAULT_QUENTINHA_PRICES.G
      );
      const safePriceEspecial = sanitizePrice(
        overrides?.pricePorcaoEspecial ??
          dailyMeta?.pricePorcaoEspecial ??
          DEFAULT_QUENTINHA_PRICES.especial
      );
      const safePriceProteinaKg = sanitizePrice(
        overrides?.priceProteinaKg ??
          dailyMeta?.priceProteinaKg ??
          DEFAULT_PROTEINA_KG_PRICE
      );

      const authorName =
        (user.displayName || user.email || 'Equipe Mangusta').trim().slice(0, 80) ||
        'Equipe Mangusta';

      if (existingSnap.exists()) {
        batch.update(menuRef, {
          isPublished: Boolean(overrides?.isPublished ?? true),
          deliveryOpenHour: safeOpenHour,
          deliveryFeePerKm: safeFeePerKm,
          priceQuentinhaP: safePriceP,
          priceQuentinhaM: safePriceM,
          priceQuentinhaG: safePriceG,
          pricePorcaoEspecial: safePriceEspecial,
          priceProteinaKg: safePriceProteinaKg,
          dailyNote: safeNote,
          feijoadaActive: Boolean(
            overrides?.feijoadaActive ?? dailyMeta?.feijoadaActive ?? timeInfo.isFriOrSat
          ),
          paneladaActive: Boolean(
            overrides?.paneladaActive ?? dailyMeta?.paneladaActive ?? timeInfo.isFriOrSat
          ),
          updatedByUid: user.uid,
          updatedByName: authorName,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(menuRef, {
          dateKey: timeInfo.dateKey,
          isPublished: Boolean(overrides?.isPublished ?? true),
          deliveryOpenHour: safeOpenHour,
          deliveryFeePerKm: safeFeePerKm,
          priceQuentinhaP: safePriceP,
          priceQuentinhaM: safePriceM,
          priceQuentinhaG: safePriceG,
          pricePorcaoEspecial: safePriceEspecial,
          priceProteinaKg: safePriceProteinaKg,
          dailyNote: safeNote,
          feijoadaActive: overrides?.feijoadaActive ?? timeInfo.isFriOrSat,
          paneladaActive: overrides?.paneladaActive ?? timeInfo.isFriOrSat,
          updatedByUid: user.uid,
          updatedByName: authorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (firestoreItems.length === 0) {
        const existingItemsSnap = await getDocs(
          query(collection(db, 'dailyMenus', timeInfo.dateKey, 'items'), limit(100))
        );
        const existingItemIds = new Set(existingItemsSnap.docs.map((d) => d.id));

        seedItems.forEach((item, index) => {
          const safeId = sanitizeId(item.id);
          const itemRef = doc(db, 'dailyMenus', timeInfo.dateKey, 'items', safeId);
          const safeSort = Math.min(
            1000,
            Math.max(0, Math.round(item.sortOrder || (index + 1) * 10))
          );
          const itemPrice =
            typeof item.price === 'number'
              ? sanitizePrice(item.price)
              : DEFAULT_PRICE_BY_ID.get(safeId);

          if (existingItemIds.has(safeId)) {
            batch.update(itemRef, {
              name: item.name.trim().slice(0, 80),
              category: item.category,
              preparation: item.preparation.trim().slice(0, 100),
              description: item.description.trim().slice(0, 220),
              available: Boolean(item.available),
              ...(itemPrice !== undefined ? {price: itemPrice} : {}),
              sortOrder: safeSort,
              authorUid: user.uid,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(itemRef, {
              id: safeId,
              name: item.name.trim().slice(0, 80),
              category: item.category,
              preparation: item.preparation.trim().slice(0, 100),
              description: item.description.trim().slice(0, 220),
              available: Boolean(item.available),
              ...(itemPrice !== undefined ? {price: itemPrice} : {}),
              sortOrder: safeSort,
              authorUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });
      }

      await batch.commit();
    } catch (error) {
      setAdminError('Não foi possível salvar o cardápio do dia.');
      handleFirestoreError(error, OperationType.WRITE, menuPath);
    } finally {
      setSaving(false);
    }
  };

  const copyYesterdayMenu = async (): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    setSaving(true);
    setAdminError(null);
    const yesterdayPath = `dailyMenus/${timeInfo.yesterdayKey}/items`;

    try {
      const yesterdayItemsSnap = await getDocs(
        query(
          collection(db, 'dailyMenus', timeInfo.yesterdayKey, 'items'),
          orderBy('sortOrder', 'asc'),
          limit(100)
        )
      );

      if (yesterdayItemsSnap.empty) {
        setAdminError('Nenhum cardápio encontrado de ontem para copiar.');
        setSaving(false);
        return false;
      }

      const copiedItems: MenuItem[] = yesterdayItemsSnap.docs.map((docSnap, idx) => {
        const d = docSnap.data();
        const cat = (d.category as MenuCategory) || 'guarnicoes';
        return {
          id: String(d.id ?? docSnap.id),
          name: String(d.name ?? ''),
          category: cat,
          categoryLabel: CATEGORY_LABELS[cat],
          preparation: String(d.preparation ?? ''),
          description: String(d.description ?? ''),
          available: Boolean(d.available),
          sortOrder: Number(d.sortOrder ?? (idx + 1) * 10),
        };
      });

      const yesterdayMetaSnap = await getDoc(doc(db, 'dailyMenus', timeInfo.yesterdayKey));
      const yesterdayNote = yesterdayMetaSnap.exists()
        ? String(yesterdayMetaSnap.data().dailyNote ?? '')
        : undefined;

      await publishMenuFromSeed(copiedItems, {
        dailyNote: yesterdayNote,
        isPublished: true,
      });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, yesterdayPath);
    } finally {
      setSaving(false);
    }
  };

  const updateDailyMeta = async (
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
  ) => {
    if (!user || !isAdmin) {
      setAdminError('Apenas a equipe autorizada pode salvar as configurações.');
      return;
    }
    if (!dailyMeta) {
      await publishMenuFromSeed(DEFAULT_MENU_ITEMS, updates);
      return;
    }

    setSaving(true);
    setAdminError(null);
    const menuPath = `dailyMenus/${timeInfo.dateKey}`;
    const menuRef = doc(db, 'dailyMenus', timeInfo.dateKey);

    try {
      const existingSnap = await getDoc(menuRef);
      if (!existingSnap.exists()) {
        setSaving(false);
        await publishMenuFromSeed(DEFAULT_MENU_ITEMS, updates);
        return;
      }

      const authorName =
        (user.displayName || user.email || 'Equipe Mangusta').trim().slice(0, 80) ||
        'Equipe Mangusta';
      const rawFee = Number(
        updates.deliveryFeePerKm ?? dailyMeta.deliveryFeePerKm ?? DEFAULT_FEE_PER_KM
      );
      const safeFeePerKm = Number.isFinite(rawFee)
        ? Math.min(50, Math.max(0, Math.round(rawFee * 100) / 100))
        : DEFAULT_FEE_PER_KM;
      const rawOpenHour = Number(updates.deliveryOpenHour ?? dailyMeta.deliveryOpenHour ?? 8);
      const safeOpenHour = Number.isFinite(rawOpenHour)
        ? Math.min(23, Math.max(0, Math.round(rawOpenHour)))
        : 8;

      await updateDoc(menuRef, {
        isPublished: Boolean(updates.isPublished ?? dailyMeta.isPublished ?? false),
        deliveryOpenHour: safeOpenHour,
        deliveryFeePerKm: safeFeePerKm,
        priceQuentinhaP: sanitizePrice(
          updates.priceQuentinhaP ?? dailyMeta.priceQuentinhaP ?? DEFAULT_QUENTINHA_PRICES.P
        ),
        priceQuentinhaM: sanitizePrice(
          updates.priceQuentinhaM ?? dailyMeta.priceQuentinhaM ?? DEFAULT_QUENTINHA_PRICES.M
        ),
        priceQuentinhaG: sanitizePrice(
          updates.priceQuentinhaG ?? dailyMeta.priceQuentinhaG ?? DEFAULT_QUENTINHA_PRICES.G
        ),
        pricePorcaoEspecial: sanitizePrice(
          updates.pricePorcaoEspecial ??
            dailyMeta.pricePorcaoEspecial ??
            DEFAULT_QUENTINHA_PRICES.especial
        ),
        priceProteinaKg: sanitizePrice(
          updates.priceProteinaKg ??
            dailyMeta.priceProteinaKg ??
            DEFAULT_PROTEINA_KG_PRICE
        ),
        dailyNote: String(updates.dailyNote ?? dailyMeta.dailyNote ?? '')
          .trim()
          .slice(0, 240),
        feijoadaActive: Boolean(
          updates.feijoadaActive ?? dailyMeta.feijoadaActive ?? timeInfo.isFriOrSat
        ),
        paneladaActive: Boolean(
          updates.paneladaActive ?? dailyMeta.paneladaActive ?? timeInfo.isFriOrSat
        ),
        updatedByUid: user.uid,
        updatedByName: authorName,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      setAdminError('Não foi possível salvar as configurações. Tente novamente.');
      handleFirestoreError(error, OperationType.UPDATE, menuPath);
    } finally {
      setSaving(false);
    }
  };

  const toggleItemAvailability = async (item: MenuItem) => {
    if (!user || !isAdmin) {
      setAdminError('Entre com a conta Google autorizada para desabilitar itens do cardápio.');
      return;
    }

    setTogglingItemId(item.id);
    setAdminError(null);

    const itemPath = `dailyMenus/${timeInfo.dateKey}/items/${item.id}`;
    const itemRef = doc(db, 'dailyMenus', timeInfo.dateKey, 'items', item.id);

    try {
      if (firestoreItems.length === 0) {
        const existingDoc = await getDoc(itemRef);
        if (!existingDoc.exists()) {
          const nextSeed = DEFAULT_MENU_ITEMS.map((baseItem) =>
            baseItem.id === item.id ? {...baseItem, available: !item.available} : baseItem
          );
          await publishMenuFromSeed(nextSeed, {isPublished: true});
          return;
        }
      }

      const itemPrice =
        typeof item.price === 'number' ? sanitizePrice(item.price) : DEFAULT_PRICE_BY_ID.get(item.id);

      await updateDoc(itemRef, {
        name: item.name.trim().slice(0, 80),
        category: item.category,
        preparation: item.preparation.trim().slice(0, 100),
        description: item.description.trim().slice(0, 220),
        available: !item.available,
        ...(itemPrice !== undefined ? {price: itemPrice} : {}),
        sortOrder: Math.min(1000, Math.max(0, Math.round(item.sortOrder))),
        authorUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      setAdminError(`Não foi possível atualizar "${item.name}". Tente novamente.`);
      handleFirestoreError(error, OperationType.UPDATE, itemPath);
    } finally {
      setTogglingItemId(null);
    }
  };

  const updateItemPrice = async (item: MenuItem, nextPrice: number) => {
    if (!user || !isAdmin) return;
    const safePrice = sanitizePrice(nextPrice, 0);
    setTogglingItemId(item.id);
    setAdminError(null);

    const itemPath = `dailyMenus/${timeInfo.dateKey}/items/${item.id}`;
    const itemRef = doc(db, 'dailyMenus', timeInfo.dateKey, 'items', item.id);

    try {
      if (firestoreItems.length === 0) {
        const existingDoc = await getDoc(itemRef);
        if (!existingDoc.exists()) {
          const nextSeed = DEFAULT_MENU_ITEMS.map((baseItem) =>
            baseItem.id === item.id ? {...baseItem, price: safePrice} : baseItem
          );
          await publishMenuFromSeed(nextSeed, {isPublished: true});
          return;
        }
      }

      await updateDoc(itemRef, {
        price: safePrice,
        authorUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      setAdminError(`Não foi possível atualizar o preço de "${item.name}".`);
      handleFirestoreError(error, OperationType.UPDATE, itemPath);
    } finally {
      setTogglingItemId(null);
    }
  };

  const syncMissingDefaultItems = async () => {
    if (!user || !isAdmin) return;
    setSaving(true);
    setAdminError(null);
    const menuPath = `dailyMenus/${timeInfo.dateKey}/items`;

    try {
      const existingSnap = await getDocs(
        query(collection(db, 'dailyMenus', timeInfo.dateKey, 'items'), limit(100))
      );
      const existingIds = new Set(existingSnap.docs.map((d) => d.id));
      const missingItems = DEFAULT_MENU_ITEMS.filter((item) => !existingIds.has(sanitizeId(item.id)));

      if (missingItems.length === 0) {
        setSaving(false);
        return;
      }

      const batch = writeBatch(db);
      const menuRef = doc(db, 'dailyMenus', timeInfo.dateKey);
      const menuSnap = await getDoc(menuRef);
      const authorName = (user.displayName || user.email || 'Equipe Mangusta').trim().slice(0, 80);

      if (!menuSnap.exists()) {
        batch.set(menuRef, {
          dateKey: timeInfo.dateKey,
          isPublished: true,
          deliveryOpenHour: 8,
          deliveryFeePerKm: DEFAULT_FEE_PER_KM,
          priceQuentinhaP: DEFAULT_QUENTINHA_PRICES.P,
          priceQuentinhaM: DEFAULT_QUENTINHA_PRICES.M,
          priceQuentinhaG: DEFAULT_QUENTINHA_PRICES.G,
          pricePorcaoEspecial: DEFAULT_QUENTINHA_PRICES.especial,
          priceProteinaKg: DEFAULT_PROTEINA_KG_PRICE,
          dailyNote: 'Cardápio do dia atualizado pela equipe.',
          feijoadaActive: timeInfo.isFriOrSat,
          paneladaActive: timeInfo.isFriOrSat,
          updatedByUid: user.uid,
          updatedByName: authorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      missingItems.forEach((item) => {
        const safeId = sanitizeId(item.id);
        const itemRef = doc(db, 'dailyMenus', timeInfo.dateKey, 'items', safeId);
        const itemPrice =
          typeof item.price === 'number'
            ? sanitizePrice(item.price)
            : DEFAULT_PRICE_BY_ID.get(safeId);
        batch.set(itemRef, {
          id: safeId,
          name: item.name.trim().slice(0, 80),
          category: item.category,
          preparation: item.preparation.trim().slice(0, 100),
          description: item.description.trim().slice(0, 220),
          available: Boolean(item.available),
          ...(itemPrice !== undefined ? {price: itemPrice} : {}),
          sortOrder: Math.min(1000, Math.max(0, Math.round(item.sortOrder))),
          authorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
    } catch (error) {
      setAdminError('Não foi possível sincronizar os novos itens do cardápio.');
      handleFirestoreError(error, OperationType.WRITE, menuPath);
    } finally {
      setSaving(false);
    }
  };

  // If today's menu was already seeded earlier with the shorter initial catalog,
  // merge the newly added default items once for the admin without altering existing states.
  useEffect(() => {
    if (!authReady || !isAdmin || loadingMenu || firestoreItems.length === 0) return;
    const syncKey = `mangusta_catalog_v2_synced_${timeInfo.dateKey}`;
    try {
      if (window.localStorage.getItem(syncKey)) return;
      const existingIds = new Set(firestoreItems.map((i) => i.id));
      const hasMissing = DEFAULT_MENU_ITEMS.some((d) => !existingIds.has(sanitizeId(d.id)));
      window.localStorage.setItem(syncKey, '1');
      if (hasMissing) {
        void syncMissingDefaultItems();
      }
    } catch {
      // Ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isAdmin, loadingMenu, timeInfo.dateKey, firestoreItems.length]);

  const addDailyItem = async (input: NewDailyItemInput) => {
    if (!user || !isAdmin) {
      setAdminError('Entre com a conta Google autorizada para adicionar itens ao cardápio.');
      return;
    }
    const safeName = input.name.trim().slice(0, 80);
    if (safeName.length < 2) {
      setAdminError('O nome do item precisa ter pelo menos 2 caracteres.');
      return;
    }

    setSaving(true);
    setAdminError(null);
    const baseId = sanitizeId(safeName);
    const itemPath = `dailyMenus/${timeInfo.dateKey}/items/${baseId}`;

    try {
      const batch = writeBatch(db);
      const menuRef = doc(db, 'dailyMenus', timeInfo.dateKey);
      const [menuSnap, existingItemsSnap] = await Promise.all([
        getDoc(menuRef),
        getDocs(query(collection(db, 'dailyMenus', timeInfo.dateKey, 'items'), limit(100))),
      ]);
      const authorName = (user.displayName || user.email || 'Equipe Mangusta').trim().slice(0, 80);

      if (!menuSnap.exists()) {
        batch.set(menuRef, {
          dateKey: timeInfo.dateKey,
          isPublished: true,
          deliveryOpenHour: 8,
          deliveryFeePerKm: DEFAULT_FEE_PER_KM,
          priceQuentinhaP: DEFAULT_QUENTINHA_PRICES.P,
          priceQuentinhaM: DEFAULT_QUENTINHA_PRICES.M,
          priceQuentinhaG: DEFAULT_QUENTINHA_PRICES.G,
          pricePorcaoEspecial: DEFAULT_QUENTINHA_PRICES.especial,
          priceProteinaKg: DEFAULT_PROTEINA_KG_PRICE,
          dailyNote: 'Cardápio do dia atualizado pela equipe.',
          feijoadaActive: timeInfo.isFriOrSat,
          paneladaActive: timeInfo.isFriOrSat,
          updatedByUid: user.uid,
          updatedByName: authorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const existingIds = new Set(existingItemsSnap.docs.map((d) => d.id));
      let currentMaxSort = existingItemsSnap.docs.reduce(
        (max, d) => Math.max(max, Number(d.data().sortOrder ?? 0)),
        0
      );

      // Preserve default catalog items if this is the very first write of the day
      if (existingItemsSnap.empty) {
        DEFAULT_MENU_ITEMS.forEach((seedItem, index) => {
          const seedId = sanitizeId(seedItem.id);
          existingIds.add(seedId);
          const seedSort = Math.min(
            1000,
            Math.max(0, Math.round(seedItem.sortOrder || (index + 1) * 10))
          );
          const seedPrice =
            typeof seedItem.price === 'number' ? sanitizePrice(seedItem.price) : undefined;
          currentMaxSort = Math.max(currentMaxSort, seedSort);
          const seedRef = doc(db, 'dailyMenus', timeInfo.dateKey, 'items', seedId);
          batch.set(seedRef, {
            id: seedId,
            name: seedItem.name.trim().slice(0, 80),
            category: seedItem.category,
            preparation: seedItem.preparation.trim().slice(0, 100),
            description: seedItem.description.trim().slice(0, 220),
            available: Boolean(seedItem.available),
            ...(seedPrice !== undefined ? {price: seedPrice} : {}),
            sortOrder: seedSort,
            authorUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      }

      const uniqueId = existingIds.has(baseId)
        ? `${baseId.slice(0, 40)}-${Date.now().toString().slice(-5)}`
        : baseId;

      const isExtraPriced = input.category === 'bebidas' || input.category === 'sobremesas';
      const customPrice =
        isExtraPriced || (typeof input.price === 'number' && input.price > 0)
          ? sanitizePrice(input.price ?? 0)
          : undefined;

      const itemRef = doc(db, 'dailyMenus', timeInfo.dateKey, 'items', uniqueId);
      batch.set(itemRef, {
        id: uniqueId,
        name: safeName,
        category: input.category,
        preparation: input.preparation.trim().slice(0, 100),
        description: input.description.trim().slice(0, 220),
        available: true,
        ...(customPrice !== undefined ? {price: customPrice} : {}),
        sortOrder: Math.min(1000, currentMaxSort + 10),
        authorUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (error) {
      setAdminError(`Não foi possível adicionar "${safeName}". Tente novamente.`);
      handleFirestoreError(error, OperationType.CREATE, itemPath);
    } finally {
      setSaving(false);
    }
  };

  const updateDailyItem = async (
    item: MenuItem,
    updates: {
      name: string;
      category: MenuCategory;
      preparation: string;
      description: string;
      price?: number;
    }
  ) => {
    if (!user || !isAdmin) {
      setAdminError('Entre com a conta Google autorizada para editar itens do cardápio.');
      return;
    }
    const safeName = updates.name.trim().slice(0, 80);
    if (safeName.length < 2) {
      setAdminError('O nome do item precisa ter pelo menos 2 caracteres.');
      return;
    }

    setTogglingItemId(item.id);
    setAdminError(null);
    const itemPath = `dailyMenus/${timeInfo.dateKey}/items/${item.id}`;
    const itemRef = doc(db, 'dailyMenus', timeInfo.dateKey, 'items', item.id);

    const hasNumericPrice = typeof updates.price === 'number' && Number.isFinite(updates.price);
    const safePrice = hasNumericPrice ? sanitizePrice(updates.price, 0) : undefined;
    const nextPrep = updates.preparation.trim().slice(0, 100);
    const nextDesc = updates.description.trim().slice(0, 220);

    try {
      if (firestoreItems.length === 0) {
        const existingDoc = await getDoc(itemRef);
        if (!existingDoc.exists()) {
          const nextSeed = DEFAULT_MENU_ITEMS.map((baseItem) =>
            baseItem.id === item.id
              ? {
                  ...baseItem,
                  name: safeName,
                  category: updates.category,
                  categoryLabel: CATEGORY_LABELS[updates.category],
                  preparation: nextPrep,
                  description: nextDesc,
                  ...(safePrice !== undefined ? {price: safePrice} : {}),
                }
              : baseItem
          );
          await publishMenuFromSeed(nextSeed, {isPublished: true});
          return;
        }
      }

      await updateDoc(itemRef, {
        name: safeName,
        category: updates.category,
        preparation: nextPrep,
        description: nextDesc,
        ...(safePrice !== undefined ? {price: safePrice} : {}),
        authorUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      setAdminError(`Não foi possível atualizar "${safeName}". Tente novamente.`);
      handleFirestoreError(error, OperationType.UPDATE, itemPath);
    } finally {
      setTogglingItemId(null);
    }
  };

  const removeDailyItem = async (itemId: string) => {
    if (!user || !isAdmin) return;
    const itemPath = `dailyMenus/${timeInfo.dateKey}/items/${itemId}`;
    setSaving(true);
    setAdminError(null);
    try {
      if (firestoreItems.length === 0) {
        const existingDoc = await getDoc(doc(db, 'dailyMenus', timeInfo.dateKey, 'items', itemId));
        if (!existingDoc.exists()) {
          const nextSeed = DEFAULT_MENU_ITEMS.filter((baseItem) => baseItem.id !== itemId);
          await publishMenuFromSeed(nextSeed, {isPublished: true});
          return;
        }
      }
      await deleteDoc(doc(db, 'dailyMenus', timeInfo.dateKey, 'items', itemId));
    } catch (error) {
      setAdminError('Não foi possível remover o item do cardápio.');
      handleFirestoreError(error, OperationType.DELETE, itemPath);
    } finally {
      setSaving(false);
    }
  };

  const saveWeeklySpecials = async (schedule: WeeklySpecialsSchedule) => {
    if (!user || !isAdmin) {
      setAdminError('Apenas a equipe autorizada pode atualizar o Especial da Semana.');
      return;
    }

    setSaving(true);
    setAdminError(null);
    const settingsPath = 'settings/weeklySpecials';

    try {
      const settingsRef = doc(db, 'settings', 'weeklySpecials');
      const existingSnap = await getDoc(settingsRef);
      const authorName = (user.displayName || user.email || 'Equipe Mangusta').trim().slice(0, 80);

      const cleanDay = (entry: WeeklySpecialEntry): WeeklySpecialEntry => {
        const rawItems: WeeklySpecialItem[] =
          Array.isArray(entry.items) && entry.items.length > 0
            ? entry.items.slice(0, MAX_WEEKLY_SPECIALS_PER_DAY)
            : entry.name.trim().length > 0
              ? [
                  {
                    id: 'especial-1',
                    name: entry.name,
                    description: entry.description,
                    active: entry.active,
                  },
                ]
              : [];

        const usedIds = new Set<string>();
        const cleanedItems: WeeklySpecialItem[] = rawItems
          .map((item, idx) => {
            const cleanName = String(item.name ?? '').trim().slice(0, 80);
            let itemId = sanitizeSpecialItemId(String(item.id ?? ''), idx);
            if (usedIds.has(itemId)) {
              itemId = `${itemId.slice(0, 40)}-${idx + 1}`;
            }
            usedIds.add(itemId);
            return {
              id: itemId,
              name: cleanName,
              description: String(item.description ?? '').trim().slice(0, 220),
              active: cleanName.length > 0 && Boolean(item.active),
            };
          })
          .filter((item) => item.name.length > 0);

        const primary = cleanedItems.find((item) => item.active) ?? cleanedItems[0];
        return {
          name: primary?.name ?? '',
          description: primary?.description ?? '',
          active: cleanedItems.some((item) => item.active),
          items: cleanedItems,
        };
      };

      const payloadDays = {
        seg: cleanDay(schedule.seg),
        ter: cleanDay(schedule.ter),
        qua: cleanDay(schedule.qua),
        qui: cleanDay(schedule.qui),
        sex: cleanDay(schedule.sex),
        sab: cleanDay(schedule.sab),
        dom: cleanDay(schedule.dom),
      };

      if (existingSnap.exists() || hasSavedWeeklySpecials) {
        await updateDoc(settingsRef, {
          ...payloadDays,
          updatedByUid: user.uid,
          updatedByName: authorName,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(settingsRef, {
          ...payloadDays,
          updatedByUid: user.uid,
          updatedByName: authorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      setAdminError('Não foi possível salvar o Especial da Semana.');
      handleFirestoreError(error, OperationType.WRITE, settingsPath);
    } finally {
      setSaving(false);
    }
  };

  const saveDebugSettings = async (enableDebugMode: boolean): Promise<boolean> => {
    if (!user || !isAdmin) {
      setAdminError('Apenas a equipe autorizada pode alterar o modo debug.');
      return false;
    }

    setSaving(true);
    setAdminError(null);
    const settingsPath = 'settings/debugSettings';

    try {
      const settingsRef = doc(db, 'settings', 'debugSettings');
      const existingSnap = await getDoc(settingsRef);
      const authorName = (user.displayName || user.email || 'Equipe Mangusta').trim().slice(0, 80);

      if (existingSnap.exists() || hasSavedDebugSettings) {
        await updateDoc(settingsRef, {
          enableDebugMode: Boolean(enableDebugMode),
          updatedByUid: user.uid,
          updatedByName: authorName,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(settingsRef, {
          enableDebugMode: Boolean(enableDebugMode),
          updatedByUid: user.uid,
          updatedByName: authorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return true;
    } catch (error) {
      setAdminError('Não foi possível salvar o Modo Debug.');
      handleFirestoreError(error, OperationType.WRITE, settingsPath);
    } finally {
      setSaving(false);
    }
  };

  const addAuthorizedUser = async (input: AuthorizedUserInput): Promise<boolean> => {
    if (!user || !isAdmin) {
      setAdminError('Apenas a equipe autorizada pode adicionar novos usuários.');
      return false;
    }

    const cleanEmail = input.email.trim().toLowerCase();
    const cleanName = input.name.trim().slice(0, 80);
    const cleanPosition = input.position.trim().slice(0, 60);

    if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > 120) {
      setAdminError('Informe um endereço de e-mail Google válido (ex: nome@gmail.com).');
      return false;
    }

    if (cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      setAdminError('Este e-mail já é o administrador principal.');
      return false;
    }

    if (authorizedUsers.some((u) => u.email === cleanEmail)) {
      setAdminError(`O e-mail ${cleanEmail} já está cadastrado na equipe.`);
      return false;
    }

    setSaving(true);
    setAdminError(null);
    const userPath = `authorizedUsers/${cleanEmail}`;

    try {
      await setDoc(doc(db, 'authorizedUsers', cleanEmail), {
        email: cleanEmail,
        name: cleanName,
        position: cleanPosition,
        role: 'admin',
        active: input.active ?? true,
        addedByUid: user.uid,
        addedByEmail: (user.email ?? '').trim().toLowerCase().slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (error) {
      setAdminError(`Não foi possível cadastrar "${cleanEmail}".`);
      handleFirestoreError(error, OperationType.CREATE, userPath);
    } finally {
      setSaving(false);
    }
  };

  const updateAuthorizedUser = async (
    email: string,
    updates: AuthorizedUserUpdateInput
  ): Promise<boolean> => {
    if (!user || !isAdmin) {
      setAdminError('Apenas a equipe autorizada pode editar usuários.');
      return false;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (
      !EMAIL_PATTERN.test(cleanEmail) ||
      cleanEmail.length > 120 ||
      cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    ) {
      setAdminError('Este usuário não pode ser editado por aqui.');
      return false;
    }

    setSaving(true);
    setAdminError(null);
    const userPath = `authorizedUsers/${cleanEmail}`;

    try {
      await updateDoc(doc(db, 'authorizedUsers', cleanEmail), {
        name: updates.name.trim().slice(0, 80),
        position: updates.position.trim().slice(0, 60),
        active: Boolean(updates.active),
        updatedByUid: user.uid,
        updatedByEmail: (user.email ?? '').trim().toLowerCase().slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (error) {
      setAdminError(`Não foi possível atualizar "${cleanEmail}".`);
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    } finally {
      setSaving(false);
    }
  };

  const removeAuthorizedUser = async (email: string): Promise<boolean> => {
    if (!user || !isAdmin) {
      setAdminError('Apenas a equipe autorizada pode remover usuários.');
      return false;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      setAdminError('O administrador principal não pode ser removido.');
      return false;
    }

    setSaving(true);
    setAdminError(null);
    const userPath = `authorizedUsers/${cleanEmail}`;

    try {
      await deleteDoc(doc(db, 'authorizedUsers', cleanEmail));
      return true;
    } catch (error) {
      setAdminError(`Não foi possível remover "${cleanEmail}".`);
      handleFirestoreError(error, OperationType.DELETE, userPath);
    } finally {
      setSaving(false);
    }
  };

  const todaySpecialEntry = weeklySpecials[timeInfo.dayOfWeekKey];
  const activeTodaySpecialItems = useMemo(
    () => getActiveDaySpecialItems(todaySpecialEntry),
    [todaySpecialEntry]
  );

  const todaySpecial =
    activeTodaySpecialItems.length > 0 ? activeTodaySpecialItems[0] : null;

  const deliveryOpenHour = dailyMeta?.deliveryOpenHour ?? 8;
  const deliveryFeePerKm = dailyMeta?.deliveryFeePerKm ?? DEFAULT_FEE_PER_KM;
  const proteinaKgPrice = dailyMeta?.priceProteinaKg ?? DEFAULT_PROTEINA_KG_PRICE;
  const quentinhaPrices: QuentinhaPrices = {
    P: dailyMeta?.priceQuentinhaP ?? DEFAULT_QUENTINHA_PRICES.P,
    M: dailyMeta?.priceQuentinhaM ?? DEFAULT_QUENTINHA_PRICES.M,
    G: dailyMeta?.priceQuentinhaG ?? DEFAULT_QUENTINHA_PRICES.G,
    especial: dailyMeta?.pricePorcaoEspecial ?? DEFAULT_QUENTINHA_PRICES.especial,
  };

  const nowMinutes = timeInfo.hour * 60 + timeInfo.minute;
  const openMinutes = deliveryOpenHour * 60;
  const closeMinutes = DELIVERY_CLOSE_HOUR * 60 + DELIVERY_CLOSE_MINUTE;
  const salonCloseMinutes = SALON_CLOSE_HOUR * 60 + SALON_CLOSE_MINUTE;

  const isAfterOpeningHour = nowMinutes >= openMinutes;
  const isBeforeClosingTime = nowMinutes < closeMinutes;
  const isAfterClosingTime = nowMinutes >= closeMinutes;
  const isAfterSalonClose = nowMinutes >= salonCloseMinutes;
  const isTodayPublished = Boolean(dailyMeta?.isPublished);

  const displayTodayItems = firestoreItems.length > 0 ? firestoreItems : DEFAULT_MENU_ITEMS;

  const baseActiveItems = useMemo(
    () => displayTodayItems.filter((item) => item.available),
    [displayTodayItems]
  );

  const todayDayLabel =
    WEEK_DAYS.find((d) => d.key === timeInfo.dayOfWeekKey)?.label ?? 'Hoje';

  const todaySpecials = useMemo<TodaySpecialProtein[]>(() => {
    const usedIds = new Set<string>(baseActiveItems.map((i) => i.id));
    return activeTodaySpecialItems.map((specialItem, idx) => {
      const existingMatch = baseActiveItems.find(
        (item) =>
          item.category === 'proteinas' &&
          item.name.trim().toLowerCase() === specialItem.name.trim().toLowerCase()
      );
      if (existingMatch) {
        return {...specialItem, proteinItemId: existingMatch.id};
      }
      let candidateId =
        idx === 0 && specialItem.id === 'especial-1'
          ? TODAY_SPECIAL_ITEM_ID
          : `${TODAY_SPECIAL_ITEM_ID}-${sanitizeSpecialItemId(specialItem.id, idx)}`;
      if (usedIds.has(candidateId)) {
        candidateId = `${TODAY_SPECIAL_ITEM_ID}-${idx + 1}`;
      }
      usedIds.add(candidateId);
      return {...specialItem, proteinItemId: candidateId};
    });
  }, [activeTodaySpecialItems, baseActiveItems]);

  const todaySpecialItemId = todaySpecials[0]?.proteinItemId ?? null;

  // All active specials of the day enter directly as protein options on the public menu
  const activeMenuItems = useMemo<MenuItem[]>(() => {
    const existingIds = new Set(baseActiveItems.map((item) => item.id));
    const injectedSpecialProteins: MenuItem[] = todaySpecials
      .filter((sp) => !existingIds.has(sp.proteinItemId))
      .map((sp, idx) => ({
        id: sp.proteinItemId,
        name: sp.name,
        category: 'proteinas',
        categoryLabel: 'Proteína',
        preparation: `Especial do Dia · ${todayDayLabel}`,
        description: sp.description,
        available: true,
        sortOrder: 5 + idx,
      }));
    return injectedSpecialProteins.length > 0
      ? [...injectedSpecialProteins, ...baseActiveItems]
      : baseActiveItems;
  }, [todaySpecials, todayDayLabel, baseActiveItems]);

  const existingIdsSet = new Set(firestoreItems.map((i) => i.id));
  const missingDefaultCount =
    firestoreItems.length > 0
      ? DEFAULT_MENU_ITEMS.filter((d) => !existingIdsSet.has(sanitizeId(d.id))).length
      : 0;

  // Delivery is unlocked strictly between 08:00 (openMinutes) and 13:45 (closeMinutes) Fortaleza time,
  // and if a daily menu doc exists it must be published.
  const isDeliveryUnlocked =
    isAfterOpeningHour && isBeforeClosingTime && (dailyMeta ? dailyMeta.isPublished : true);

  return {
    timeInfo,
    user,
    authReady,
    isAdmin,
    dailyMeta,
    allTodayItems: firestoreItems,
    displayTodayItems,
    activeMenuItems,
    missingDefaultCount,
    weeklySpecials,
    todaySpecial,
    todaySpecials,
    todaySpecialItemId,
    loadingMenu,
    saving,
    togglingItemId,
    adminError,
    deliveryOpenHour,
    deliveryFeePerKm,
    quentinhaPrices,
    proteinaKgPrice,
    isAfterOpeningHour,
    isBeforeClosingTime,
    isAfterClosingTime,
    isAfterSalonClose,
    isTodayPublished,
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
  };
}
