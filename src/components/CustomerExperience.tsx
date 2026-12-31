import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  ChefHat,
  Clock,
  Copy,
  CreditCard,
  LogOut,
  Mic,
  MicOff,
  Minus,
  Moon,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Wine,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  buildTableUrl,
  buildWhatsappUrl,
  formatBRL,
  formatRelativeTime,
  formatTimeClock,
} from '../lib/format';
import { HERO_IMAGE_URL } from '../lib/seedData';
import {
  AccountSession,
  CartItem,
  MENU_CATEGORIES,
  MenuCategory,
  MenuItem,
  Order,
  OrderLineItem,
  PaymentMethod,
  Reservation,
  RestaurantSettings,
  WAITER_CALL_REASONS,
  WaiterCall,
  WaiterCallReason,
} from '../types/menue';
import { ProboHubSalesFooter, ProboHubTopBanner } from './ProboHubChrome';
import { PWAInstallButton } from './PWAInstallButton';

interface CustomerExperienceProps {
  session: AccountSession;
  menuItems: MenuItem[];
  orders: Order[];
  waiterCalls: WaiterCall[];
  reservations: Reservation[];
  settings: RestaurantSettings;
  tableNumber: number;
  onChangeTable: (n: number) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  isOffline: boolean;
  onLogout: () => void;
  onSwitchToAdmin?: () => void;
  onCreateOrder: (params: {
    tableNumber: number;
    customerName: string;
    accountId: string;
    items: OrderLineItem[];
    notes: string;
  }) => Promise<Order>;
  onPayOrder: (
    order: Order,
    paymentMethod: Exclude<PaymentMethod, 'pendente'>
  ) => Promise<void>;
  onCreateWaiterCall: (params: {
    tableNumber: number;
    customerName: string;
    accountId: string;
    reason: WaiterCallReason;
    note: string;
  }) => Promise<void>;
  onCreateReservation: (params: {
    customerName: string;
    accountId: string;
    guests: number;
    dateStr: string;
    timeStr: string;
    tablePreference: string;
  }) => Promise<void>;
}

const QUICK_PREP_PRESETS = [
  'Ao ponto',
  'Mal passado',
  'Bem passado',
  'Sem cebola',
  'Molho à parte',
  'Gelo e limão',
  'Sem glúten (atenção)',
];

const ORDER_STATUS_META: Record<
  Order['status'],
  { label: string; step: number; textClass: string }
> = {
  recebido: {
    label: 'Recebido na cozinha',
    step: 1,
    textClass: 'text-[#B88A44] dark:text-[#D4A85C]',
  },
  preparo: {
    label: 'Em preparo pelo chef',
    step: 2,
    textClass: 'text-[#C26A1B] dark:text-[#F59E0B]',
  },
  pronto: {
    label: 'Pronto para servir',
    step: 3,
    textClass: 'text-[#0F4C3A] dark:text-[#34D399]',
  },
  entregue: {
    label: 'Servido na mesa',
    step: 4,
    textClass: 'text-[#0F4C3A] dark:text-[#34D399]',
  },
  pago: {
    label: 'Conta liquidada',
    step: 5,
    textClass: 'text-[#57554E] dark:text-[#A3A198]',
  },
  cancelado: {
    label: 'Cancelado',
    step: 0,
    textClass: 'text-[#B91C1C] dark:text-[#F87171]',
  },
};

export function CustomerExperience({
  session,
  menuItems,
  orders,
  waiterCalls,
  reservations,
  settings,
  tableNumber,
  onChangeTable,
  darkMode,
  onToggleDarkMode,
  isOffline,
  onLogout,
  onSwitchToAdmin,
  onCreateOrder,
  onPayOrder,
  onCreateWaiterCall,
  onCreateReservation,
}: CustomerExperienceProps) {
  const [activeCategory, setActiveCategory] = useState<'Todos' | MenuCategory>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [listeningVoice, setListeningVoice] = useState(false);

  // Cart & Drawer
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'sacola' | 'pedidos'>('sacola');
  const [orderNote, setOrderNote] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // Dish customization modal (3-Click Rule)
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [dishQty, setDishQty] = useState(1);
  const [dishPresets, setDishPresets] = useState<string[]>([]);
  const [dishCustomNote, setDishCustomNote] = useState('');

  // Waiter Bell modal
  const [bellOpen, setBellOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<WaiterCallReason>('Chamar Garçom');
  const [bellNote, setBellNote] = useState('');
  const [sendingBell, setSendingBell] = useState(false);

  // Checkout / Payment modal
  const [checkoutOrder, setCheckoutOrder] = useState<Order | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] =
    useState<Exclude<PaymentMethod, 'pendente'>>('pix');
  const [payingOrder, setPayingOrder] = useState(false);

  // Table QR copy feedback
  const [copiedTableLink, setCopiedTableLink] = useState(false);

  // Reservations form
  const todayIso = new Date().toISOString().slice(0, 10);
  const [resDate, setResDate] = useState(todayIso);
  const [resTime, setResTime] = useState('20:00');
  const [resGuests, setResGuests] = useState(2);
  const [resPref, setResPref] = useState('Salão Principal');
  const [savingRes, setSavingRes] = useState(false);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    window.setTimeout(() => {
      setFeedbackToast((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  // Native Web Speech API voice dictation (search or note)
  const triggerVoiceInput = (onResult: (text: string) => void) => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Comando de voz disponível em navegadores compatíveis (Chrome/Safari).');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'pt-BR';
      rec.interimResults = false;
      setListeningVoice(true);
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          onResult(transcript);
        }
      };
      rec.onerror = () => setListeningVoice(false);
      rec.onend = () => setListeningVoice(false);
      rec.start();
    } catch {
      setListeningVoice(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (!item.available) return false;
      const matchesCat = activeCategory === 'Todos' || item.category === activeCategory;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.pairing.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [menuItems, activeCategory, searchQuery]);

  const photoItems = useMemo(
    () => filteredItems.filter((i) => Boolean(i.imageUrl)),
    [filteredItems]
  );
  const curatedListItems = useMemo(
    () => filteredItems.filter((i) => !i.imageUrl),
    [filteredItems]
  );

  const myOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.accountId === session.accountId || o.tableNumber === tableNumber
      ),
    [orders, session.accountId, tableNumber]
  );

  const activeTableCalls = useMemo(
    () =>
      waiterCalls.filter(
        (c) =>
          (c.tableNumber === tableNumber || c.accountId === session.accountId) &&
          c.status === 'pendente'
      ),
    [waiterCalls, tableNumber, session.accountId]
  );

  const myReservations = useMemo(
    () => reservations.filter((r) => r.accountId === session.accountId),
    [reservations, session.accountId]
  );

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.menuItem.price * item.quantity, 0),
    [cart]
  );
  const cartServiceFee = useMemo(
    () => Number(((cartSubtotal * settings.serviceFeePercent) / 100).toFixed(2)),
    [cartSubtotal, settings.serviceFeePercent]
  );
  const cartTotal = useMemo(
    () => Number((cartSubtotal + cartServiceFee).toFixed(2)),
    [cartSubtotal, cartServiceFee]
  );

  const quickAddToCart = (item: MenuItem, qty = 1, note = '') => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.menuItem.id === item.id && c.note.trim() === note.trim()
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
        return next;
      }
      return [...prev, { menuItem: item, quantity: qty, note: note.trim() }];
    });
    showToast(`${item.name} adicionado à comanda.`);
  };

  const updateCartQty = (index: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c, idx) =>
          idx === index ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const openDishModal = (item: MenuItem) => {
    setSelectedDish(item);
    setDishQty(1);
    setDishPresets([]);
    setDishCustomNote('');
  };

  const confirmDishModal = () => {
    if (!selectedDish) return;
    const combinedNote = [...dishPresets, dishCustomNote.trim()]
      .filter(Boolean)
      .join(' · ');
    quickAddToCart(selectedDish, dishQty, combinedNote);
    setSelectedDish(null);
  };

  const handleSubmitOrder = async () => {
    if (cart.length === 0 || submittingOrder) return;
    setSubmittingOrder(true);
    try {
      const lineItems: OrderLineItem[] = cart.map((c) => ({
        itemId: c.menuItem.id,
        name: c.menuItem.name,
        price: c.menuItem.price,
        quantity: c.quantity,
        note: c.note.slice(0, 120),
      }));
      const created = await onCreateOrder({
        tableNumber,
        customerName: session.fullName,
        accountId: session.accountId,
        items: lineItems,
        notes: orderNote,
      });
      setCart([]);
      setOrderNote('');
      setDrawerTab('pedidos');
      showToast(`Pedido ${created.orderCode} enviado para a cozinha.`);
    } catch {
      showToast('Não foi possível enviar o pedido agora. Tente novamente.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleSendWaiterCall = async () => {
    if (sendingBell) return;
    setSendingBell(true);
    try {
      await onCreateWaiterCall({
        tableNumber,
        customerName: session.fullName,
        accountId: session.accountId,
        reason: selectedReason,
        note: bellNote,
      });
      setBellNote('');
      setBellOpen(false);
      showToast(
        `Sino acionado na Mesa ${String(tableNumber).padStart(2, '0')} (${selectedReason}).`
      );
    } catch {
      showToast('Não foi possível acionar o sino agora. Tente novamente.');
    } finally {
      setSendingBell(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!checkoutOrder || payingOrder) return;
    setPayingOrder(true);
    try {
      await onPayOrder(checkoutOrder, selectedPayMethod);
      showToast(`Pagamento do pedido ${checkoutOrder.orderCode} confirmado.`);
      setCheckoutOrder(null);
    } catch {
      showToast('Não foi possível confirmar o pagamento agora. Tente novamente.');
    } finally {
      setPayingOrder(false);
    }
  };

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRes) return;
    setSavingRes(true);
    try {
      await onCreateReservation({
        customerName: session.fullName,
        accountId: session.accountId,
        guests: resGuests,
        dateStr: resDate,
        timeStr: resTime,
        tablePreference: resPref,
      });
      showToast('Reserva registrada. Você pode confirmar pelo WhatsApp em 1 toque.');
    } catch {
      showToast('Não foi possível registrar a reserva agora. Tente novamente.');
    } finally {
      setSavingRes(false);
    }
  };

  const copyTableQrLink = async () => {
    try {
      await navigator.clipboard.writeText(buildTableUrl(tableNumber));
      setCopiedTableLink(true);
      setTimeout(() => setCopiedTableLink(false), 2000);
    } catch {
      showToast('Link da mesa disponível no QR Code.');
    }
  };

  const tableUrl = buildTableUrl(tableNumber);
  const tableList = Array.from(
    { length: Math.max(4, Math.min(30, settings.totalTables)) },
    (_, i) => i + 1
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#0C0D0C] text-[#141413] dark:text-[#F4F3EE]">
      <ProboHubTopBanner />

      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E6E4DD] dark:border-[#242724] bg-[#FAF9F6]/95 dark:bg-[#0C0D0C]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#cardapio"
            className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141413] dark:text-[#F4F3EE] whitespace-nowrap shrink-0"
          >
            Menuê
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57554E] dark:text-[#A3A198]">
            <a
              href="#cardapio"
              className="hover:text-[#0F4C3A] dark:hover:text-[#D4A85C] transition-colors whitespace-nowrap shrink-0"
            >
              Cardápio
            </a>
            <button
              type="button"
              onClick={() => {
                setDrawerTab('pedidos');
                setDrawerOpen(true);
              }}
              className="hover:text-[#0F4C3A] dark:hover:text-[#D4A85C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Meus Pedidos
            </button>
            <a
              href="#qr-mesa"
              className="hover:text-[#0F4C3A] dark:hover:text-[#D4A85C] transition-colors whitespace-nowrap shrink-0"
            >
              QR da Mesa
            </a>
            <a
              href="#reservas"
              className="hover:text-[#0F4C3A] dark:hover:text-[#D4A85C] transition-colors whitespace-nowrap shrink-0"
            >
              Reservas
            </a>
          </nav>

          <button
            type="button"
            onClick={() => {
              setDrawerTab('sacola');
              setDrawerOpen(true);
            }}
            className="menue-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] active:bg-[#07291F] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] dark:active:bg-[#B88A44] text-white dark:text-[#0C0D0C] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Comanda</span>
            <span className="font-mono tabular-nums">({cartCount})</span>
          </button>
        </div>
      </header>

      {/* Contextual Table Utility Toolbar (below header, keeps top bar pure 3-zone) */}
      <div className="border-b border-[#ECEAE2] dark:border-[#1E211E] bg-white dark:bg-[#121412]">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#57554E] dark:text-[#A3A198]">
            <div className="flex items-center gap-2">
              <QrCode className="w-3.5 h-3.5 text-[#0F4C3A] dark:text-[#D4A85C]" />
              <label htmlFor="table-select" className="font-medium text-[#141413] dark:text-[#F4F3EE]">
                Mesa ativa:
              </label>
              <select
                id="table-select"
                value={tableNumber}
                onChange={(e) => onChangeTable(Number(e.target.value))}
                className="font-mono tabular-nums text-xs font-semibold bg-[#F3F2EE] dark:bg-[#1D201D] border border-[#DCD9CE] dark:border-[#2E322E] rounded-md px-2 py-1 text-[#141413] dark:text-[#F4F3EE] focus:outline-none focus:border-[#0F4C3A] dark:focus:border-[#D4A85C]"
              >
                {tableList.map((n) => (
                  <option key={n} value={n}>
                    Mesa {String(n).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </div>

            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="truncate max-w-[200px]">
              Visitante: <strong className="font-semibold text-[#141413] dark:text-[#F4F3EE]">{session.fullName}</strong>
            </span>
            {isOffline && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#B88A44] dark:text-[#D4A85C]">
                  Modo offline ativo (sincronização automática)
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBellOpen(true)}
              className="menue-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4A85C] bg-[#D4A85C]/12 hover:bg-[#D4A85C] text-[#7D5B1F] dark:text-[#E5BE76] hover:text-[#141413] dark:hover:text-[#0C0D0C] text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>
                Chamar Garçom
                {activeTableCalls.length > 0 ? ` (${activeTableCalls.length})` : ''}
              </span>
            </button>

            {onSwitchToAdmin && (
              <button
                type="button"
                onClick={onSwitchToAdmin}
                className="menue-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F4C3A] dark:border-[#34D399]/50 text-[#0F4C3A] dark:text-[#34D399] hover:bg-[#0F4C3A] hover:text-white dark:hover:bg-[#34D399] dark:hover:text-[#0C0D0C] text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Painel Admin</span>
              </button>
            )}

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label="Alternar tema"
              className="menue-btn p-2 rounded-lg border border-[#E6E4DD] dark:border-[#2A2E2A] bg-[#FAF9F6] dark:bg-[#191C19] text-[#57554E] dark:text-[#C7C4B8] hover:text-[#0F4C3A] dark:hover:text-[#D4A85C] cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={onLogout}
              title="Trocar conta ou sair"
              className="menue-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E6E4DD] dark:border-[#2A2E2A] text-xs font-medium text-[#57554E] dark:text-[#A3A198] hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:text-[#F87171] whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Toast Feedback */}
      {feedbackToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-[#141413] dark:bg-[#F4F3EE] text-[#F4F3EE] dark:text-[#141413] text-sm font-medium shadow-xl flex items-center gap-2.5 max-w-[92vw]">
          <Check className="w-4 h-4 text-[#D4A85C] dark:text-[#0F4C3A] shrink-0" />
          <span>{feedbackToast}</span>
        </div>
      )}

      <main className="flex-1">
        {/* Hero Editorial Frame */}
        <section className="max-w-7xl mx-auto px-5 sm:px-6 pt-8 pb-10">
          <div className="group relative rounded-2xl overflow-hidden border border-[#E6E4DD] dark:border-[#242724] min-h-[340px] sm:min-h-[400px] bg-[#141413]">
            <img
              src={HERO_IMAGE_URL}
              alt={settings.restaurantName}
              referrerPolicy="no-referrer"
              className="menue-media-zoom w-full h-[340px] sm:h-[420px] object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />

            <div className="absolute inset-0 p-6 sm:p-10 lg:p-12 flex flex-col justify-end">
              <p className="text-xs sm:text-sm text-[#D4A85C] font-medium tracking-wide">
                {settings.openingHours} · Mesa {String(tableNumber).padStart(2, '0')} conectada
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-white mt-2 max-w-3xl leading-[1.06] [text-wrap:balance]">
                {settings.restaurantName}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#E2DFD5] max-w-2xl leading-relaxed">
                {settings.subtitle}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#cardapio"
                  className="menue-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D4A85C] hover:bg-[#E4BC74] active:bg-[#BE9144] text-[#141413] text-sm font-semibold whitespace-nowrap"
                >
                  <ChefHat className="w-4 h-4" />
                  <span>Explorar Cardápio</span>
                </a>

                <button
                  type="button"
                  onClick={() => setBellOpen(true)}
                  className="menue-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/22 active:bg-white/30 backdrop-blur-md border border-white/25 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Bell className="w-4 h-4 text-[#D4A85C]" />
                  <span>Sino de Chamar Garçom</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerTab('pedidos');
                    setDrawerOpen(true);
                  }}
                  className="menue-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/20 text-[#F4F3EE] text-sm font-medium whitespace-nowrap cursor-pointer"
                >
                  <Receipt className="w-4 h-4" />
                  <span>Acompanhar Pedidos ({myOrders.length})</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Menu Section */}
        <section id="cardapio" className="max-w-7xl mx-auto px-5 sm:px-6 py-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E6E4DD] dark:border-[#242724]">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
                Cardápio Autoral
              </h2>
              <p className="mt-1.5 text-sm text-[#57554E] dark:text-[#A3A198]">
                Escolha em até 3 cliques · Passe o cursor sobre as fotos para detalhes e toque para personalizar.
              </p>
            </div>

            {/* Search + Voice Search */}
            <div className="flex items-center gap-2 w-full lg:w-80">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8C897E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar prato, ingrediente ou vinho..."
                  className="w-full h-11 pl-10 pr-3 rounded-xl border border-[#DCD9CE] dark:border-[#2A2E2A] bg-white dark:bg-[#151715] text-sm text-[#141413] dark:text-[#F4F3EE] placeholder:text-[#9A978C] focus:outline-none focus:border-[#0F4C3A] dark:focus:border-[#D4A85C]"
                />
              </div>
              <button
                type="button"
                onClick={() => triggerVoiceInput((text) => setSearchQuery(text))}
                title="Buscar por comando de voz"
                className={`menue-btn h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer ${
                  listeningVoice
                    ? 'border-[#0F4C3A] bg-[#0F4C3A] text-white dark:border-[#D4A85C] dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                    : 'border-[#DCD9CE] dark:border-[#2A2E2A] bg-white dark:bg-[#151715] text-[#57554E] dark:text-[#A3A198] hover:border-[#0F4C3A] dark:hover:border-[#D4A85C]'
                }`}
              >
                {listeningVoice ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Interactive Segmented Category Tabs */}
          <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2">
            {(['Todos', ...MENU_CATEGORIES] as const).map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`menue-btn px-4 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#0F4C3A] text-white dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                      : 'bg-[#F3F2EE] dark:bg-[#181B18] text-[#57554E] dark:text-[#A3A198] hover:bg-[#E7E4DC] dark:hover:bg-[#232723] hover:text-[#141413] dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Flagship Photographic Menu Grid */}
          {filteredItems.length === 0 ? (
            <div className="mt-10 py-16 text-center border border-[#E6E4DD] dark:border-[#242724] rounded-2xl bg-white dark:bg-[#151715]">
              <p className="font-display text-2xl text-[#141413] dark:text-[#F4F3EE]">
                Nenhum prato encontrado para este filtro
              </p>
              <p className="text-sm text-[#57554E] dark:text-[#A3A198] mt-1">
                Limpe a busca ou explore todas as categorias do chef.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('Todos');
                  setSearchQuery('');
                }}
                className="menue-btn mt-5 px-5 py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-medium cursor-pointer"
              >
                Ver Cardápio Completo
              </button>
            </div>
          ) : (
            <>
              {photoItems.length > 0 && (
                <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {photoItems.map((item) => (
                    <article
                      key={item.id}
                      className="group flex flex-col bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] rounded-2xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => openDishModal(item)}
                        className="relative aspect-[4/3] w-full overflow-hidden bg-[#1D201D] text-left cursor-pointer"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="menue-media-zoom w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end p-4">
                          <span className="text-xs font-medium text-white tracking-wide">
                            Toque para personalizar ou ditar observação
                          </span>
                        </div>
                      </button>

                      <div className="p-6 flex-1 flex flex-col">
                        <div className="flex items-center gap-2 text-xs text-[#78756B] dark:text-[#9A978C]">
                          <span className="font-medium text-[#0F4C3A] dark:text-[#D4A85C]">
                            {item.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{item.prepTimeMinutes} min</span>
                          {item.dietaryNote && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.dietaryNote}</span>
                            </>
                          )}
                        </div>

                        <h3 className="font-display text-2xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-2 leading-snug">
                          {item.name}
                        </h3>

                        <p className="mt-2 text-sm text-[#57554E] dark:text-[#A3A198] leading-relaxed flex-1">
                          {item.description}
                        </p>

                        {item.pairing && (
                          <p className="mt-3 text-xs text-[#78756B] dark:text-[#9A978C] flex items-center gap-1.5">
                            <Wine className="w-3.5 h-3.5 text-[#B88A44] dark:text-[#D4A85C] shrink-0" />
                            <span className="truncate">Harmonização: {item.pairing}</span>
                          </p>
                        )}

                        <div className="mt-5 pt-4 border-t border-[#EFECE4] dark:border-[#242724] flex items-center justify-between gap-3">
                          <span className="font-mono tabular-nums text-lg font-semibold text-[#141413] dark:text-[#F4F3EE]">
                            {formatBRL(item.price)}
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openDishModal(item)}
                              className="menue-btn px-3 py-2 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] text-xs font-medium text-[#57554E] dark:text-[#C7C4B8] hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:hover:border-[#D4A85C] dark:hover:text-[#D4A85C] whitespace-nowrap cursor-pointer"
                            >
                              Detalhes
                            </button>
                            <button
                              type="button"
                              onClick={() => quickAddToCart(item, 1, '')}
                              className="menue-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] active:bg-[#07291F] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] dark:active:bg-[#BD9043] text-white dark:text-[#0C0D0C] text-xs font-semibold whitespace-nowrap cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Pedir</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {/* Curated Sommelier & Chef Editorial List (Typographic luxury menu rows) */}
              {curatedListItems.length > 0 && (
                <div className="mt-14">
                  <div className="pb-4 border-b border-[#E6E4DD] dark:border-[#242724] flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
                      Seleção da Cozinha &amp; Adega
                    </h3>
                    <span className="text-xs text-[#78756B] dark:text-[#9A978C] tabular-nums">
                      {curatedListItems.length} opções disponíveis
                    </span>
                  </div>

                  <div className="divide-y divide-[#ECEAE2] dark:divide-[#222522]">
                    {curatedListItems.map((item) => (
                      <div
                        key={item.id}
                        className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/60 dark:hover:bg-[#151715]/80 px-3 -mx-3 rounded-xl transition-colors"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#78756B] dark:text-[#9A978C]">
                            <span className="font-medium text-[#0F4C3A] dark:text-[#D4A85C]">
                              {item.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{item.prepTimeMinutes} min</span>
                            {item.dietaryNote && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.dietaryNote}</span>
                              </>
                            )}
                          </div>
                          <h4 className="font-display text-xl sm:text-2xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-1">
                            {item.name}
                          </h4>
                          <p className="text-sm text-[#57554E] dark:text-[#A3A198] mt-1 max-w-2xl leading-relaxed">
                            {item.description}
                          </p>
                          {item.pairing && (
                            <p className="text-xs text-[#78756B] dark:text-[#9A978C] mt-1.5">
                              Harmonização sugerida: {item.pairing}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                          <span className="font-mono tabular-nums text-base sm:text-lg font-semibold text-[#141413] dark:text-[#F4F3EE]">
                            {formatBRL(item.price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => openDishModal(item)}
                            className="menue-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#0F4C3A] dark:border-[#D4A85C] text-[#0F4C3A] dark:text-[#D4A85C] hover:bg-[#0F4C3A] hover:text-white dark:hover:bg-[#D4A85C] dark:hover:text-[#0C0D0C] text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Adicionar</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Table QR Code & Quick Reservations Split Section */}
        <section className="max-w-7xl mx-auto px-5 sm:px-6 pt-12 pb-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* QR Code da Mesa */}
            <div
              id="qr-mesa"
              className="lg:col-span-6 bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] rounded-2xl p-7 sm:p-8 flex flex-col justify-between"
            >
              <div>
                <p className="text-xs font-semibold text-[#0F4C3A] dark:text-[#D4A85C]">
                  Identificação Inteligente por Mesa
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-1">
                  QR Code da Mesa {String(tableNumber).padStart(2, '0')}
                </h2>
                <p className="mt-2 text-sm text-[#57554E] dark:text-[#A3A198] leading-relaxed">
                  Escaneie com a câmera de qualquer iPhone ou Android para abrir o Menuê já vinculado a esta mesa, sem baixar aplicativos de lojas.
                </p>
              </div>

              <div className="mt-6 flex flex-col sm:flex-row items-center gap-6">
                <div className="p-4 rounded-xl bg-white border border-[#E6E4DD] shrink-0">
                  <QRCodeSVG
                    value={tableUrl}
                    size={148}
                    bgColor="#FFFFFF"
                    fgColor="#141413"
                    level="M"
                  />
                </div>
                <div className="space-y-3 flex-1 w-full">
                  <p className="text-xs text-[#78756B] dark:text-[#9A978C]">
                    Troque o número da mesa para simular a leitura em diferentes lugares do salão:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 2, 4, 8, 12].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => onChangeTable(num)}
                        className={`menue-btn px-3 py-1.5 rounded-lg font-mono tabular-nums text-xs font-semibold cursor-pointer ${
                          tableNumber === num
                            ? 'bg-[#0F4C3A] text-white dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                            : 'bg-[#F3F2EE] dark:bg-[#1D201D] text-[#57554E] dark:text-[#A3A198] hover:text-[#141413] dark:hover:text-white'
                        }`}
                      >
                        M{String(num).padStart(2, '0')}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={copyTableQrLink}
                    className="menue-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] text-xs font-semibold text-[#141413] dark:text-[#F4F3EE] hover:border-[#0F4C3A] dark:hover:border-[#D4A85C] cursor-pointer"
                  >
                    {copiedTableLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#0F4C3A] dark:text-[#D4A85C]" />
                        <span>Link da mesa copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar link da Mesa {String(tableNumber).padStart(2, '0')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Reservas & Confirmação WhatsApp */}
            <div
              id="reservas"
              className="lg:col-span-6 bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] rounded-2xl p-7 sm:p-8 flex flex-col justify-between"
            >
              <div>
                <p className="text-xs font-semibold text-[#0F4C3A] dark:text-[#D4A85C]">
                  Agenda de Mesas
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-1">
                  Reservar Próxima Experiência
                </h2>
                <p className="mt-2 text-sm text-[#57554E] dark:text-[#A3A198]">
                  Garanta sua mesa preferida em poucos cliques com opção de confirmação instantânea.
                </p>
              </div>

              <form onSubmit={handleCreateReservation} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#57554E] dark:text-[#A3A198] mb-1">
                      Data
                    </label>
                    <input
                      type="date"
                      required
                      value={resDate}
                      onChange={(e) => setResDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-xs font-mono tabular-nums text-[#141413] dark:text-[#F4F3EE]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#57554E] dark:text-[#A3A198] mb-1">
                      Horário
                    </label>
                    <select
                      value={resTime}
                      onChange={(e) => setResTime(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-xs font-mono tabular-nums text-[#141413] dark:text-[#F4F3EE]"
                    >
                      {['12:30', '13:30', '19:00', '20:00', '21:00', '22:00'].map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#57554E] dark:text-[#A3A198] mb-1">
                      Pessoas
                    </label>
                    <select
                      value={resGuests}
                      onChange={(e) => setResGuests(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-xs font-mono tabular-nums text-[#141413] dark:text-[#F4F3EE]"
                    >
                      {[1, 2, 3, 4, 6, 8, 10].map((g) => (
                        <option key={g} value={g}>
                          {g} {g === 1 ? 'pessoa' : 'pessoas'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {['Salão Principal', 'Varanda Jardim', 'Mesa do Chef', 'Adega Privativa'].map(
                    (pref) => (
                      <button
                        key={pref}
                        type="button"
                        onClick={() => setResPref(pref)}
                        className={`menue-btn px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          resPref === pref
                            ? 'bg-[#0F4C3A] text-white dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                            : 'bg-[#F3F2EE] dark:bg-[#1D201D] text-[#57554E] dark:text-[#A3A198]'
                        }`}
                      >
                        {pref}
                      </button>
                    )
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={savingRes}
                    className="menue-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3B2D] active:bg-[#082A20] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>{savingRes ? 'Registrando...' : 'Solicitar Reserva'}</span>
                  </button>

                  {myReservations.length > 0 && (
                    <a
                      href={buildWhatsappUrl(
                        settings.whatsappNumber,
                        `Olá! Gostaria de confirmar minha reserva no ${settings.restaurantName} em nome de ${session.fullName} para ${myReservations[0].guests} pessoas em ${myReservations[0].dateStr} às ${myReservations[0].timeStr} (${myReservations[0].tablePreference}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="menue-btn text-xs font-semibold text-[#0F4C3A] dark:text-[#D4A85C] underline underline-offset-4 hover:opacity-80"
                    >
                      Confirmar última reserva ({myReservations[0].dateStr})
                    </a>
                  )}
                </div>
              </form>
            </div>
          </div>
        </section>
      </main>

      <ProboHubSalesFooter />

      {/* Dish Detail & Quick Customize Modal */}
      {selectedDish && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedDish(null)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#2A2E2A] rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedDish.imageUrl && (
              <div className="relative h-52 sm:h-60 bg-[#141413] shrink-0">
                <img
                  src={selectedDish.imageUrl}
                  alt={selectedDish.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedDish(null)}
                  aria-label="Fechar detalhes"
                  className="menue-btn absolute top-4 right-4 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#0F4C3A] dark:text-[#D4A85C] font-medium">
                    {selectedDish.category} · {selectedDish.prepTimeMinutes} min
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-1">
                    {selectedDish.name}
                  </h3>
                </div>
                {!selectedDish.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setSelectedDish(null)}
                    aria-label="Fechar"
                    className="p-2 text-[#78756B] hover:text-[#141413] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>

              <p className="text-sm text-[#57554E] dark:text-[#A3A198] leading-relaxed">
                {selectedDish.description}
              </p>

              {/* Zero-typing quick preference selectors */}
              <div>
                <p className="text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-2">
                  Preferências rápidas (sem precisar digitar)
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PREP_PRESETS.map((preset) => {
                    const active = dishPresets.includes(preset);
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setDishPresets((prev) =>
                            prev.includes(preset)
                              ? prev.filter((p) => p !== preset)
                              : [...prev, preset]
                          )
                        }
                        className={`menue-btn px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-[#0F4C3A] text-white dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                            : 'bg-[#F3F2EE] dark:bg-[#1D201D] text-[#57554E] dark:text-[#A3A198] hover:text-[#141413] dark:hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#57554E] dark:text-[#A3A198]">
                    Observação adicional para a cozinha
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      triggerVoiceInput((text) =>
                        setDishCustomNote((prev) => (prev ? `${prev} ${text}` : text))
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C3A] dark:text-[#D4A85C] hover:underline cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Ditar por voz</span>
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={dishCustomNote}
                  onChange={(e) => setDishCustomNote(e.target.value)}
                  placeholder="Ex.: Alergia a pimenta ou servir como entrada..."
                  className="w-full h-10 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-sm text-[#141413] dark:text-[#F4F3EE]"
                />
              </div>

              <div className="pt-4 border-t border-[#EFECE4] dark:border-[#242724] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 border border-[#DCD9CE] dark:border-[#2E322E] rounded-lg p-1">
                  <button
                    type="button"
                    onClick={() => setDishQty((q) => Math.max(1, q - 1))}
                    className="menue-btn w-8 h-8 rounded-md flex items-center justify-center hover:bg-[#F3F2EE] dark:hover:bg-[#1D201D] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center font-mono tabular-nums text-sm font-semibold">
                    {dishQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDishQty((q) => Math.min(20, q + 1))}
                    className="menue-btn w-8 h-8 rounded-md flex items-center justify-center hover:bg-[#F3F2EE] dark:hover:bg-[#1D201D] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={confirmDishModal}
                  className="menue-btn flex-1 h-11 px-5 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3B2D] active:bg-[#082A20] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-sm font-semibold flex items-center justify-between cursor-pointer"
                >
                  <span>Adicionar à Comanda</span>
                  <span className="font-mono tabular-nums">
                    {formatBRL(selectedDish.price * dishQty)}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Waiter Bell Modal */}
      {bellOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setBellOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#2A2E2A] rounded-2xl p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#B88A44] dark:text-[#D4A85C]">
                  Mesa {String(tableNumber).padStart(2, '0')} · Atendimento Imediato
                </p>
                <h3 className="font-display text-3xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-1">
                  Sino do Garçom
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBellOpen(false)}
                className="p-2 text-[#78756B] hover:text-[#141413] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="mt-2 text-sm text-[#57554E] dark:text-[#A3A198]">
              Selecione o que você precisa na mesa e nossa equipe receberá o alerta instantaneamente.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-2">
              {WAITER_CALL_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setSelectedReason(reason)}
                  className={`menue-btn px-4 py-3 rounded-xl border text-left text-sm font-medium flex items-center justify-between cursor-pointer ${
                    selectedReason === reason
                      ? 'border-[#0F4C3A] bg-[#0F4C3A]/8 text-[#0F4C3A] dark:border-[#D4A85C] dark:bg-[#D4A85C]/12 dark:text-[#F4F3EE]'
                      : 'border-[#E6E4DD] dark:border-[#2A2E2A] text-[#57554E] dark:text-[#C7C4B8] hover:border-[#B88A44]'
                  }`}
                >
                  <span>{reason}</span>
                  {selectedReason === reason && <Check className="w-4 h-4" />}
                </button>
              ))}
            </div>

            <div className="mt-4">
              <input
                type="text"
                maxLength={200}
                value={bellNote}
                onChange={(e) => setBellNote(e.target.value)}
                placeholder="Detalhe opcional (ex.: 2 taças extras ou água com gás)"
                className="w-full h-10 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-sm text-[#141413] dark:text-[#F4F3EE]"
              />
            </div>

            <button
              type="button"
              disabled={sendingBell}
              onClick={handleSendWaiterCall}
              className="menue-btn mt-5 w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3B2D] active:bg-[#082A20] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Bell className="w-4 h-4" />
              <span>{sendingBell ? 'Acionando equipe...' : 'Tocar Sino Agora'}</span>
            </button>

            {activeTableCalls.length > 0 && (
              <div className="mt-5 pt-4 border-t border-[#EFECE4] dark:border-[#242724]">
                <p className="text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-2">
                  Chamados em andamento nesta mesa
                </p>
                <div className="space-y-1.5">
                  {activeTableCalls.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between text-xs text-[#141413] dark:text-[#F4F3EE]"
                    >
                      <span>{c.reason}</span>
                      <span className="text-[#B88A44] dark:text-[#D4A85C] tabular-nums">
                        {formatRelativeTime(c.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Slide-Over Comanda & Orders Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="w-full max-w-md bg-white dark:bg-[#141614] border-l border-[#E6E4DD] dark:border-[#242724] h-full flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-[#EFECE4] dark:border-[#242724] flex items-center justify-between">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
                  Mesa {String(tableNumber).padStart(2, '0')}
                </h3>
                <p className="text-xs text-[#78756B] dark:text-[#9A978C]">
                  {session.fullName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 text-[#78756B] hover:text-[#141413] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 pt-4">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F3F2EE] dark:bg-[#1D201D]">
                <button
                  type="button"
                  onClick={() => setDrawerTab('sacola')}
                  className={`menue-btn py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    drawerTab === 'sacola'
                      ? 'bg-[#0F4C3A] text-white dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                      : 'text-[#57554E] dark:text-[#A3A198]'
                  }`}
                >
                  Novo Pedido ({cartCount})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('pedidos')}
                  className={`menue-btn py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    drawerTab === 'pedidos'
                      ? 'bg-[#0F4C3A] text-white dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                      : 'text-[#57554E] dark:text-[#A3A198]'
                  }`}
                >
                  Acompanhar ({myOrders.length})
                </button>
              </div>
            </div>

            {drawerTab === 'sacola' ? (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                  {cart.length === 0 ? (
                    <div className="py-16 text-center">
                      <ShoppingBag className="w-8 h-8 mx-auto text-[#B5B2A8]" />
                      <p className="mt-3 text-sm font-medium text-[#141413] dark:text-[#F4F3EE]">
                        Sua comanda está vazia
                      </p>
                      <p className="mt-1 text-xs text-[#78756B] dark:text-[#9A978C]">
                        Selecione pratos ou bebidas no cardápio para enviar à cozinha.
                      </p>
                    </div>
                  ) : (
                    <>
                      {cart.map((entry, idx) => (
                        <div
                          key={`${entry.menuItem.id}-${idx}`}
                          className="pb-4 border-b border-[#EFECE4] dark:border-[#242724] flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#141413] dark:text-[#F4F3EE]">
                              {entry.menuItem.name}
                            </p>
                            {entry.note && (
                              <p className="text-xs text-[#78756B] dark:text-[#9A978C] mt-0.5">
                                {entry.note}
                              </p>
                            )}
                            <p className="font-mono tabular-nums text-xs text-[#0F4C3A] dark:text-[#D4A85C] mt-1">
                              {formatBRL(entry.menuItem.price * entry.quantity)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 border border-[#DCD9CE] dark:border-[#2E322E] rounded-lg p-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCartQty(idx, -1)}
                              className="w-7 h-7 flex items-center justify-center hover:bg-[#F3F2EE] dark:hover:bg-[#1D201D] rounded cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center font-mono tabular-nums text-xs font-semibold">
                              {entry.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(idx, 1)}
                              className="w-7 h-7 flex items-center justify-center hover:bg-[#F3F2EE] dark:hover:bg-[#1D201D] rounded cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}

                      <div>
                        <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5">
                          Observação geral do pedido
                        </label>
                        <textarea
                          rows={2}
                          maxLength={300}
                          value={orderNote}
                          onChange={(e) => setOrderNote(e.target.value)}
                          placeholder="Ex.: Trazer entradas primeiro, depois principais..."
                          className="w-full p-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-xs text-[#141413] dark:text-[#F4F3EE]"
                        />
                      </div>
                    </>
                  )}
                </div>

                {cart.length > 0 && (
                  <div className="p-6 border-t border-[#EFECE4] dark:border-[#242724] bg-[#FAF9F6] dark:bg-[#101210] space-y-3">
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-[#57554E] dark:text-[#A3A198]">
                        <span>Subtotal</span>
                        <span className="font-mono tabular-nums">{formatBRL(cartSubtotal)}</span>
                      </div>
                      <div className="flex justify-between text-[#57554E] dark:text-[#A3A198]">
                        <span>Serviço ({settings.serviceFeePercent}%)</span>
                        <span className="font-mono tabular-nums">{formatBRL(cartServiceFee)}</span>
                      </div>
                      <div className="flex justify-between text-base font-semibold text-[#141413] dark:text-[#F4F3EE] pt-2 border-t border-[#E6E4DD] dark:border-[#242724]">
                        <span>Total</span>
                        <span className="font-mono tabular-nums">{formatBRL(cartTotal)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={submittingOrder}
                      onClick={handleSubmitOrder}
                      className="menue-btn w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3B2D] active:bg-[#082A20] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-sm font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {submittingOrder ? 'Enviando à cozinha...' : 'Enviar Pedido Agora'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                {myOrders.length === 0 ? (
                  <div className="py-16 text-center">
                    <Clock className="w-8 h-8 mx-auto text-[#B5B2A8]" />
                    <p className="mt-3 text-sm font-medium text-[#141413] dark:text-[#F4F3EE]">
                      Nenhum pedido enviado ainda
                    </p>
                    <p className="mt-1 text-xs text-[#78756B] dark:text-[#9A978C]">
                      Seus pedidos da Mesa {String(tableNumber).padStart(2, '0')} aparecerão aqui em tempo real.
                    </p>
                  </div>
                ) : (
                  myOrders.map((order) => {
                    const meta = ORDER_STATUS_META[order.status];
                    return (
                      <div
                        key={order.id}
                        className="p-4 rounded-xl border border-[#E6E4DD] dark:border-[#242724] bg-[#FAF9F6] dark:bg-[#101210] space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono tabular-nums text-xs font-semibold text-[#141413] dark:text-[#F4F3EE]">
                            {order.orderCode} · Mesa {String(order.tableNumber).padStart(2, '0')}
                          </span>
                          <span className="text-xs text-[#78756B] dark:text-[#9A978C] tabular-nums">
                            {formatTimeClock(order.createdAt)}
                          </span>
                        </div>

                        <p className={`text-xs font-semibold ${meta.textClass}`}>
                          Status: {meta.label}
                        </p>

                        <ul className="space-y-1 text-xs text-[#57554E] dark:text-[#C7C4B8]">
                          {order.items.map((it, idx) => (
                            <li key={idx} className="flex justify-between gap-2">
                              <span className="truncate">
                                {it.quantity}× {it.name}
                              </span>
                              <span className="font-mono tabular-nums shrink-0">
                                {formatBRL(it.price * it.quantity)}
                              </span>
                            </li>
                          ))}
                        </ul>

                        <div className="pt-2.5 border-t border-[#E6E4DD] dark:border-[#242724] flex items-center justify-between gap-3">
                          <span className="font-mono tabular-nums text-sm font-semibold text-[#141413] dark:text-[#F4F3EE]">
                            Total: {formatBRL(order.total)}
                          </span>

                          {order.status !== 'pago' && order.status !== 'cancelado' ? (
                            <button
                              type="button"
                              onClick={() => setCheckoutOrder(order)}
                              className="menue-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-xs font-semibold whitespace-nowrap cursor-pointer"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>Fechar Conta</span>
                            </button>
                          ) : (
                            <span className="text-xs text-[#78756B] dark:text-[#9A978C]">
                              {order.status === 'pago'
                                ? `Pago (${order.paymentMethod.replace('_', ' ')})`
                                : 'Cancelado'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Digital Checkout & Pix QR Modal */}
      {checkoutOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCheckoutOrder(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#2A2E2A] rounded-2xl p-6 sm:p-7 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-[#0F4C3A] dark:text-[#D4A85C]">
                  Recibo &amp; Pagamento Digital
                </p>
                <h3 className="font-display text-3xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-1">
                  Pedido {checkoutOrder.orderCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOrder(null)}
                className="p-2 text-[#78756B] hover:text-[#141413] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#0F110F] border border-[#E6E4DD] dark:border-[#242724] space-y-1.5 text-xs">
              <div className="flex justify-between text-[#57554E] dark:text-[#A3A198]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatBRL(checkoutOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#57554E] dark:text-[#A3A198]">
                <span>Serviço ({settings.serviceFeePercent}%)</span>
                <span className="font-mono tabular-nums">{formatBRL(checkoutOrder.serviceFee)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#141413] dark:text-[#F4F3EE] pt-2 border-t border-[#E6E4DD] dark:border-[#242724]">
                <span>Total a pagar</span>
                <span className="font-mono tabular-nums">{formatBRL(checkoutOrder.total)}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['pix', 'Pix Instantâneo'],
                  ['cartao_credito', 'Crédito'],
                  ['cartao_debito', 'Débito'],
                ] as const
              ).map(([method, label]) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setSelectedPayMethod(method)}
                  className={`menue-btn py-2.5 px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    selectedPayMethod === method
                      ? 'border-[#0F4C3A] bg-[#0F4C3A] text-white dark:border-[#D4A85C] dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                      : 'border-[#E6E4DD] dark:border-[#2A2E2A] text-[#57554E] dark:text-[#A3A198]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {selectedPayMethod === 'pix' && (
              <div className="flex items-center gap-4 p-4 rounded-xl border border-[#E6E4DD] dark:border-[#242724]">
                <div className="p-2 bg-white rounded-lg border border-[#E6E4DD] shrink-0">
                  <QRCodeSVG
                    value={`PIX|${settings.pixKey}|${checkoutOrder.total.toFixed(2)}|${checkoutOrder.orderCode}`}
                    size={88}
                    bgColor="#FFFFFF"
                    fgColor="#141413"
                  />
                </div>
                <div className="text-xs space-y-1 min-w-0">
                  <p className="font-semibold text-[#141413] dark:text-[#F4F3EE]">
                    Chave Pix do Estabelecimento
                  </p>
                  <p className="font-mono text-[11px] text-[#57554E] dark:text-[#A3A198] break-all">
                    {settings.pixKey}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={payingOrder}
              onClick={handleConfirmPayment}
              className="menue-btn w-full h-12 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3B2D] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {payingOrder
                ? 'Confirmando pagamento...'
                : `Confirmar Pagamento · ${formatBRL(checkoutOrder.total)}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
