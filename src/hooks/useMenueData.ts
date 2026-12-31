import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { buildFirestoreErrorInfo, db, handleFirestoreError } from '../lib/firebase';
import {
  buildHistoricalRevenueBaseline,
  DEFAULT_SETTINGS,
  ensureInitialDataSeeded,
} from '../lib/seedData';
import { generateOrderCode } from '../lib/format';
import {
  MenuItem,
  OperationType,
  Order,
  OrderLineItem,
  OrderStatus,
  PaymentMethod,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
  RevenueRecord,
  WaiterCall,
  WaiterCallReason,
} from '../types/menue';

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === 'number') return new Date(val);
  return new Date();
}

export function useMenueData(enabled: boolean) {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [waiterCalls, setWaiterCalls] = useState<WaiterCall[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [liveRevenueRecords, setLiveRevenueRecords] = useState<RevenueRecord[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const reportListenerError = useCallback(
    (error: unknown, operationType: OperationType, path: string) => {
      const info = buildFirestoreErrorInfo(error, operationType, path);
      console.error('Firestore Listener Error:', JSON.stringify(info));
      setSyncError('Instabilidade temporária ao sincronizar com o banco de dados.');
    },
    []
  );

  // Track browser online/offline state for transparent resilience indicator
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Guarded one-time seed
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    ensureInitialDataSeeded()
      .catch((err) => {
        console.error('Seed check error:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [enabled]);

  // Live Firestore subscriptions with bounded limits & rule-aligned single-field queries
  useEffect(() => {
    if (!enabled) return;

    const unsubSettings = onSnapshot(
      doc(db, 'restaurantSettings', 'main'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setSettings({
            restaurantName: String(d.restaurantName ?? DEFAULT_SETTINGS.restaurantName),
            subtitle: String(d.subtitle ?? DEFAULT_SETTINGS.subtitle),
            serviceFeePercent: Number(d.serviceFeePercent ?? DEFAULT_SETTINGS.serviceFeePercent),
            totalTables: Number(d.totalTables ?? DEFAULT_SETTINGS.totalTables),
            whatsappNumber: String(d.whatsappNumber ?? DEFAULT_SETTINGS.whatsappNumber),
            pixKey: String(d.pixKey ?? DEFAULT_SETTINGS.pixKey),
            openingHours: String(d.openingHours ?? DEFAULT_SETTINGS.openingHours),
            defaultDarkMode: Boolean(d.defaultDarkMode ?? false),
            lgpdEnabled: Boolean(d.lgpdEnabled ?? true),
            updatedAt: d.updatedAt ? toDate(d.updatedAt) : null,
          });
        }
        setSyncError(null);
      },
      (error) => {
        reportListenerError(error, OperationType.GET, 'restaurantSettings/main');
      }
    );

    const menuQuery = query(
      collection(db, 'menuItems'),
      where('price', '>', 0),
      limit(60)
    );
    const unsubMenu = onSnapshot(
      menuQuery,
      (snap) => {
        const list: MenuItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name ?? ''),
              category: data.category as MenuItem['category'],
              description: String(data.description ?? ''),
              price: Number(data.price ?? 0),
              prepTimeMinutes: Number(data.prepTimeMinutes ?? 15),
              imageUrl: String(data.imageUrl ?? ''),
              pairing: String(data.pairing ?? ''),
              dietaryNote: String(data.dietaryNote ?? ''),
              featured: Boolean(data.featured),
              available: Boolean(data.available),
              sortOrder: Number(data.sortOrder ?? 50),
              updatedAt: data.updatedAt ? toDate(data.updatedAt) : null,
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
        setMenuItems(list);
        setLoading(false);
        setSyncError(null);
      },
      (error) => {
        reportListenerError(error, OperationType.LIST, 'menuItems');
      }
    );

    const ordersQuery = query(
      collection(db, 'orders'),
      where('tableNumber', '>=', 1),
      limit(80)
    );
    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list: Order[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              orderCode: String(data.orderCode ?? d.id),
              tableNumber: Number(data.tableNumber ?? 1),
              customerName: String(data.customerName ?? ''),
              accountId: String(data.accountId ?? ''),
              items: Array.isArray(data.items) ? (data.items as OrderLineItem[]) : [],
              subtotal: Number(data.subtotal ?? 0),
              serviceFee: Number(data.serviceFee ?? 0),
              total: Number(data.total ?? 0),
              notes: String(data.notes ?? ''),
              status: data.status as OrderStatus,
              paymentMethod: data.paymentMethod as PaymentMethod,
              createdAt: toDate(data.createdAt),
              updatedAt: toDate(data.updatedAt),
            };
          })
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setOrders(list);
      },
      (error) => {
        reportListenerError(error, OperationType.LIST, 'orders');
      }
    );

    const callsQuery = query(
      collection(db, 'waiterCalls'),
      where('tableNumber', '>=', 1),
      limit(60)
    );
    const unsubCalls = onSnapshot(
      callsQuery,
      (snap) => {
        const list: WaiterCall[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              tableNumber: Number(data.tableNumber ?? 1),
              customerName: String(data.customerName ?? ''),
              accountId: String(data.accountId ?? ''),
              reason: data.reason as WaiterCallReason,
              note: String(data.note ?? ''),
              status: data.status as WaiterCall['status'],
              createdAt: toDate(data.createdAt),
              resolvedAt: data.resolvedAt ? toDate(data.resolvedAt) : null,
            };
          })
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setWaiterCalls(list);
      },
      (error) => {
        reportListenerError(error, OperationType.LIST, 'waiterCalls');
      }
    );

    const reservationsQuery = query(
      collection(db, 'reservations'),
      where('guests', '>=', 1),
      limit(60)
    );
    const unsubReservations = onSnapshot(
      reservationsQuery,
      (snap) => {
        const list: Reservation[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              customerName: String(data.customerName ?? ''),
              accountId: String(data.accountId ?? ''),
              guests: Number(data.guests ?? 2),
              dateStr: String(data.dateStr ?? ''),
              timeStr: String(data.timeStr ?? ''),
              tablePreference: String(data.tablePreference ?? ''),
              status: data.status as ReservationStatus,
              createdAt: toDate(data.createdAt),
              updatedAt: toDate(data.updatedAt),
            };
          })
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setReservations(list);
      },
      (error) => {
        reportListenerError(error, OperationType.LIST, 'reservations');
      }
    );

    const revenueQuery = query(
      collection(db, 'revenueRecords'),
      where('amount', '>=', 0),
      limit(120)
    );
    const unsubRevenue = onSnapshot(
      revenueQuery,
      (snap) => {
        const list: RevenueRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              dateIso: String(data.dateIso ?? ''),
              amount: Number(data.amount ?? 0),
              ordersCount: Number(data.ordersCount ?? 1),
              paymentMethod: data.paymentMethod as RevenueRecord['paymentMethod'],
              source: data.source as RevenueRecord['source'],
              label: String(data.label ?? ''),
              createdAt: toDate(data.createdAt),
            };
          })
          .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
        setLiveRevenueRecords(list);
      },
      (error) => {
        reportListenerError(error, OperationType.LIST, 'revenueRecords');
      }
    );

    return () => {
      unsubSettings();
      unsubMenu();
      unsubOrders();
      unsubCalls();
      unsubReservations();
      unsubRevenue();
    };
  }, [enabled]);

  // Combine rich historical baseline with live Firestore revenue records
  const allRevenueRecords = useMemo(() => {
    const baseline = buildHistoricalRevenueBaseline();
    const seen = new Set(liveRevenueRecords.map((r) => r.id));
    return [...baseline.filter((b) => !seen.has(b.id)), ...liveRevenueRecords];
  }, [liveRevenueRecords]);

  // --- Mutations ---

  const createOrder = useCallback(
    async (params: {
      tableNumber: number;
      customerName: string;
      accountId: string;
      items: OrderLineItem[];
      notes: string;
    }): Promise<Order> => {
      const id = `ord_${Date.now()}_${Math.floor(100 + Math.random() * 899)}`;
      const orderCode = generateOrderCode();
      const subtotal = Number(
        params.items.reduce((acc, item) => acc + item.price * item.quantity, 0).toFixed(2)
      );
      const serviceFee = Number(
        ((subtotal * settings.serviceFeePercent) / 100).toFixed(2)
      );
      const total = Number((subtotal + serviceFee).toFixed(2));
      const trimmedNotes = params.notes.trim().slice(0, 300);

      try {
        await setDoc(doc(db, 'orders', id), {
          orderCode,
          tableNumber: Math.max(1, Math.min(99, Math.round(params.tableNumber))),
          customerName: params.customerName.trim().slice(0, 90),
          accountId: params.accountId.slice(0, 64),
          items: params.items.slice(0, 30),
          subtotal,
          serviceFee,
          total,
          notes: trimmedNotes,
          status: 'recebido',
          paymentMethod: 'pendente',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `orders/${id}`);
      }

      const now = new Date();
      return {
        id,
        orderCode,
        tableNumber: params.tableNumber,
        customerName: params.customerName,
        accountId: params.accountId,
        items: params.items,
        subtotal,
        serviceFee,
        total,
        notes: trimmedNotes,
        status: 'recebido',
        paymentMethod: 'pendente',
        createdAt: now,
        updatedAt: now,
      };
    },
    [settings.serviceFeePercent]
  );

  const updateOrderStatus = useCallback(
    async (
      order: Order,
      nextStatus: OrderStatus,
      paymentMethod?: Exclude<PaymentMethod, 'pendente'>
    ) => {
      const ref = doc(db, 'orders', order.id);
      try {
        if (paymentMethod) {
          await updateDoc(ref, {
            status: nextStatus,
            paymentMethod,
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        }

        // When paid, immediately record immutable revenue entry for live admin chart
        if (nextStatus === 'pago') {
          const revId = `rev_${order.id}`;
          const todayIso = new Date().toISOString().slice(0, 10);
          await setDoc(doc(db, 'revenueRecords', revId), {
            dateIso: todayIso,
            amount: order.total,
            ordersCount: 1,
            paymentMethod: paymentMethod ?? (order.paymentMethod === 'pendente' ? 'pix' : order.paymentMethod),
            source: 'pedido',
            label: `Mesa ${String(order.tableNumber).padStart(2, '0')} · ${order.orderCode}`,
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
      }
    },
    []
  );

  const createWaiterCall = useCallback(
    async (params: {
      tableNumber: number;
      customerName: string;
      accountId: string;
      reason: WaiterCallReason;
      note: string;
    }) => {
      const id = `call_${Date.now()}_${Math.floor(100 + Math.random() * 899)}`;
      try {
        await setDoc(doc(db, 'waiterCalls', id), {
          tableNumber: Math.max(1, Math.min(99, Math.round(params.tableNumber))),
          customerName: params.customerName.trim().slice(0, 90),
          accountId: params.accountId.slice(0, 64),
          reason: params.reason,
          note: params.note.trim().slice(0, 200),
          status: 'pendente',
          createdAt: serverTimestamp(),
          resolvedAt: null,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `waiterCalls/${id}`);
      }
    },
    []
  );

  const resolveWaiterCall = useCallback(async (callId: string) => {
    try {
      await updateDoc(doc(db, 'waiterCalls', callId), {
        status: 'atendido',
        resolvedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `waiterCalls/${callId}`);
    }
  }, []);

  const createReservation = useCallback(
    async (params: {
      customerName: string;
      accountId: string;
      guests: number;
      dateStr: string;
      timeStr: string;
      tablePreference: string;
    }) => {
      const id = `res_${Date.now()}_${Math.floor(100 + Math.random() * 899)}`;
      try {
        await setDoc(doc(db, 'reservations', id), {
          customerName: params.customerName.trim().slice(0, 90),
          accountId: params.accountId.slice(0, 64),
          guests: Math.max(1, Math.min(20, Math.round(params.guests))),
          dateStr: params.dateStr.trim().slice(0, 20),
          timeStr: params.timeStr.trim().slice(0, 10),
          tablePreference: params.tablePreference.trim().slice(0, 60),
          status: 'pendente',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `reservations/${id}`);
      }
    },
    []
  );

  const updateReservationStatus = useCallback(
    async (reservationId: string, status: ReservationStatus) => {
      try {
        await updateDoc(doc(db, 'reservations', reservationId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `reservations/${reservationId}`);
      }
    },
    []
  );

  const saveMenuItem = useCallback(
    async (item: Omit<MenuItem, 'id' | 'updatedAt'>, existingId?: string) => {
      const id =
        existingId ??
        `item_${Date.now()}_${Math.floor(100 + Math.random() * 899)}`;
      const safeName = item.name.trim().slice(0, 80);
      const safeDesc = item.description.trim().slice(0, 360);
      const payload = {
        name: safeName.length >= 2 ? safeName : 'Prato Autoral',
        category: item.category,
        description: safeDesc.length >= 4 ? safeDesc : 'Preparo exclusivo da cozinha Menuê.',
        price: Math.max(1, Math.min(10000, Number(item.price) || 10)),
        prepTimeMinutes: Math.max(1, Math.min(180, Math.round(Number(item.prepTimeMinutes) || 15))),
        imageUrl: item.imageUrl.trim().slice(0, 300),
        pairing: item.pairing.trim().slice(0, 140),
        dietaryNote: item.dietaryNote.trim().slice(0, 120),
        featured: Boolean(item.featured),
        available: Boolean(item.available),
        sortOrder: Math.max(0, Math.min(999, Math.round(Number(item.sortOrder) || 50))),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'menuItems', id), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `menuItems/${id}`);
      }
    },
    []
  );

  const deleteMenuItem = useCallback(async (itemId: string) => {
    try {
      await deleteDoc(doc(db, 'menuItems', itemId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `menuItems/${itemId}`);
    }
  }, []);

  const saveSettings = useCallback(async (next: RestaurantSettings) => {
    const safeName = next.restaurantName.trim().slice(0, 80);
    const safeSub = next.subtitle.trim().slice(0, 140);
    const safePix = next.pixKey.trim().slice(0, 100);
    const safeHours = next.openingHours.trim().slice(0, 80);
    try {
      await setDoc(doc(db, 'restaurantSettings', 'main'), {
        restaurantName: safeName.length >= 2 ? safeName : DEFAULT_SETTINGS.restaurantName,
        subtitle: safeSub.length >= 2 ? safeSub : DEFAULT_SETTINGS.subtitle,
        serviceFeePercent: Math.max(0, Math.min(25, Number(next.serviceFeePercent) || 0)),
        totalTables: Math.max(1, Math.min(60, Math.round(Number(next.totalTables) || 12))),
        whatsappNumber: next.whatsappNumber.trim().slice(0, 25),
        pixKey: safePix.length >= 3 ? safePix : DEFAULT_SETTINGS.pixKey,
        openingHours: safeHours.length >= 3 ? safeHours : DEFAULT_SETTINGS.openingHours,
        defaultDarkMode: Boolean(next.defaultDarkMode),
        lgpdEnabled: Boolean(next.lgpdEnabled),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'restaurantSettings/main');
    }
  }, []);

  return {
    menuItems,
    orders,
    waiterCalls,
    reservations,
    revenueRecords: allRevenueRecords,
    liveRevenueRecords,
    settings,
    loading,
    syncError,
    isOffline,
    createOrder,
    updateOrderStatus,
    createWaiterCall,
    resolveWaiterCall,
    createReservation,
    updateReservationStatus,
    saveMenuItem,
    deleteMenuItem,
    saveSettings,
  };
}
