import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  Check,
  ChefHat,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  LayoutGrid,
  LogOut,
  Moon,
  Plus,
  QrCode,
  Settings,
  Sun,
  Trash2,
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
import { downloadMenueManualPdf, getMenueManualBlobUrl } from '../lib/pdfManual';
import { DISH_IMAGES } from '../lib/seedData';
import {
  AccountSession,
  MENU_CATEGORIES,
  MenuCategory,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
  RevenueRecord,
  WaiterCall,
} from '../types/menue';
import { AdminRevenueChart } from './AdminRevenueChart';
import { ProboHubSalesFooter, ProboHubTopBanner } from './ProboHubChrome';
import { PWAInstallButton } from './PWAInstallButton';

type AdminTab =
  | 'salao'
  | 'faturamento'
  | 'cardapio'
  | 'mesas'
  | 'reservas'
  | 'manual'
  | 'configuracoes';

interface AdminDashboardProps {
  session: AccountSession;
  menuItems: MenuItem[];
  orders: Order[];
  waiterCalls: WaiterCall[];
  reservations: Reservation[];
  revenueRecords: RevenueRecord[];
  settings: RestaurantSettings;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  isOffline: boolean;
  onLogout: () => void;
  onPreviewCustomer: () => void;
  onUpdateOrderStatus: (
    order: Order,
    nextStatus: OrderStatus,
    paymentMethod?: Exclude<PaymentMethod, 'pendente'>
  ) => Promise<void>;
  onResolveWaiterCall: (callId: string) => Promise<void>;
  onUpdateReservationStatus: (
    reservationId: string,
    status: ReservationStatus
  ) => Promise<void>;
  onSaveMenuItem: (
    item: Omit<MenuItem, 'id' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteMenuItem: (itemId: string) => Promise<void>;
  onSaveSettings: (next: RestaurantSettings) => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'Sem foto (Lista Editorial)', url: '' },
  { label: 'Tartare de Atum', url: DISH_IMAGES.tartare },
  { label: 'Wagyu na Brasa', url: DISH_IMAGES.wagyu },
  { label: 'Risoto de Trufas', url: DISH_IMAGES.risoto },
  { label: 'Esfera de Cacau', url: DISH_IMAGES.cacau },
  { label: 'Negroni Defumado', url: DISH_IMAGES.negroni },
];

const NEXT_ORDER_STEP: Record<
  OrderStatus,
  { next: OrderStatus; label: string } | null
> = {
  recebido: { next: 'preparo', label: 'Iniciar Preparo' },
  preparo: { next: 'pronto', label: 'Marcar Pronto' },
  pronto: { next: 'entregue', label: 'Marcar Entregue' },
  entregue: { next: 'pago', label: 'Registrar Pago' },
  pago: null,
  cancelado: null,
};

export function AdminDashboard({
  session,
  menuItems,
  orders,
  waiterCalls,
  reservations,
  revenueRecords,
  settings,
  darkMode,
  onToggleDarkMode,
  isOffline,
  onLogout,
  onPreviewCustomer,
  onUpdateOrderStatus,
  onResolveWaiterCall,
  onUpdateReservationStatus,
  onSaveMenuItem,
  onDeleteMenuItem,
  onSaveSettings,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('salao');
  const [toast, setToast] = useState<string | null>(null);

  // Dish editor modal state
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [isNewItemModal, setIsNewItemModal] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<MenuCategory>('Pratos Principais');
  const [formDesc, setFormDesc] = useState('');
  const [formPrice, setFormPrice] = useState('98');
  const [formPrep, setFormPrep] = useState('20');
  const [formImage, setFormImage] = useState('');
  const [formPairing, setFormPairing] = useState('');
  const [formDietary, setFormDietary] = useState('');
  const [formFeatured, setFormFeatured] = useState(false);
  const [formAvailable, setFormAvailable] = useState(true);
  const [savingDish, setSavingDish] = useState(false);

  // Settings local draft
  const [settingsDraft, setSettingsDraft] = useState<RestaurantSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // PDF preview blob URL
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);

  // Copied QR feedback
  const [copiedTable, setCopiedTable] = useState<number | null>(null);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (activeTab === 'manual') {
      const url = getMenueManualBlobUrl(settings);
      setPdfPreviewUrl(url);
      return () => {
        URL.revokeObjectURL(url);
      };
    }
    return undefined;
  }, [activeTab, settings]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const pendingCalls = useMemo(
    () => waiterCalls.filter((c) => c.status === 'pendente'),
    [waiterCalls]
  );

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'pago' && o.status !== 'cancelado'),
    [orders]
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayRevenue = useMemo(
    () =>
      revenueRecords
        .filter((r) => r.dateIso === todayIso)
        .reduce((sum, r) => sum + r.amount, 0),
    [revenueRecords, todayIso]
  );

  const openCreateDish = () => {
    setEditingItem(null);
    setFormName('');
    setFormCategory('Pratos Principais');
    setFormDesc('');
    setFormPrice('120');
    setFormPrep('20');
    setFormImage(DISH_IMAGES.wagyu);
    setFormPairing('');
    setFormDietary('');
    setFormFeatured(false);
    setFormAvailable(true);
    setIsNewItemModal(true);
  };

  const openEditDish = (item: MenuItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormCategory(item.category);
    setFormDesc(item.description);
    setFormPrice(String(item.price));
    setFormPrep(String(item.prepTimeMinutes));
    setFormImage(item.imageUrl);
    setFormPairing(item.pairing);
    setFormDietary(item.dietaryNote);
    setFormFeatured(item.featured);
    setFormAvailable(item.available);
    setIsNewItemModal(true);
  };

  const handleSaveDishForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingDish) return;
    setSavingDish(true);
    try {
      await onSaveMenuItem(
        {
          name: formName,
          category: formCategory,
          description: formDesc,
          price: Number(formPrice) || 10,
          prepTimeMinutes: Number(formPrep) || 15,
          imageUrl: formImage,
          pairing: formPairing,
          dietaryNote: formDietary,
          featured: formFeatured,
          available: formAvailable,
          sortOrder: editingItem ? editingItem.sortOrder : menuItems.length + 1,
        },
        editingItem?.id
      );
      setIsNewItemModal(false);
      showToast(editingItem ? 'Prato atualizado no cardápio.' : 'Novo prato adicionado ao cardápio.');
    } catch {
      showToast('Não foi possível salvar o prato. Verifique os campos e tente novamente.');
    } finally {
      setSavingDish(false);
    }
  };

  const handleSaveSettingsForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      await onSaveSettings(settingsDraft);
      showToast('Configurações do estabelecimento salvas no banco de dados.');
    } catch {
      showToast('Não foi possível salvar as configurações agora. Tente novamente.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopyTableLink = async (tableNum: number) => {
    try {
      await navigator.clipboard.writeText(buildTableUrl(tableNum));
      setCopiedTable(tableNum);
      setTimeout(() => setCopiedTable(null), 1800);
    } catch {
      showToast(`Mesa ${String(tableNum).padStart(2, '0')} pronta para leitura.`);
    }
  };

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      id: 'salao',
      label: 'Salão & Pedidos',
      icon: LayoutGrid,
      badge: pendingCalls.length + activeOrders.length,
    },
    { id: 'faturamento', label: 'Faturamento', icon: BarChart3 },
    { id: 'cardapio', label: 'Cardápio', icon: ChefHat },
    { id: 'mesas', label: 'Mesas & QR Code', icon: QrCode },
    { id: 'reservas', label: 'Reservas', icon: Calendar },
    { id: 'manual', label: 'Manual em PDF', icon: BookOpen },
    { id: 'configuracoes', label: 'Configurações', icon: Settings },
  ];

  const tablesArray = Array.from(
    { length: Math.max(4, Math.min(30, settings.totalTables)) },
    (_, i) => i + 1
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#0C0D0C] text-[#141413] dark:text-[#F4F3EE]">
      <ProboHubTopBanner />

      {/* Admin Top Workspace Header */}
      <header className="sticky top-0 z-30 border-b border-[#E6E4DD] dark:border-[#242724] bg-white/95 dark:bg-[#121412]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] dark:text-[#F4F3EE] whitespace-nowrap">
              Menuê
            </span>
            <span aria-hidden="true" className="text-[#C7C4B8] dark:text-[#3A3E3A]">
              /
            </span>
            <span className="text-xs sm:text-sm font-medium text-[#57554E] dark:text-[#A3A198] truncate">
              Painel Administrativo · {session.fullName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isOffline && (
              <span className="hidden lg:inline text-xs font-medium text-[#B88A44] dark:text-[#D4A85C] mr-2">
                Modo Offline
              </span>
            )}
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={onPreviewCustomer}
              className="menue-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] text-xs font-semibold text-[#141413] dark:text-[#F4F3EE] hover:border-[#0F4C3A] dark:hover:border-[#D4A85C] whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Ver Cardápio</span>
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label="Alternar tema claro e escuro"
              className="menue-btn p-2 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] text-[#57554E] dark:text-[#C7C4B8] hover:text-[#0F4C3A] dark:hover:text-[#D4A85C] cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="menue-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] text-xs font-medium text-[#57554E] dark:text-[#A3A198] hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:text-[#F87171] whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-[#141413] dark:bg-[#F4F3EE] text-[#F4F3EE] dark:text-[#141413] text-sm font-medium shadow-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-[#D4A85C] dark:text-[#0F4C3A]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Sidebar + Content Canvas */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex flex-col lg:flex-row">
        {/* Sidebar Navigation */}
        <aside className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[#E6E4DD] dark:border-[#242724] bg-white dark:bg-[#121412] p-4 lg:p-5">
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`menue-btn flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#0F4C3A] text-white dark:bg-[#D4A85C] dark:text-[#0C0D0C]'
                      : 'text-[#57554E] dark:text-[#A3A198] hover:bg-[#F3F2EE] dark:hover:bg-[#1A1D1A] hover:text-[#141413] dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`font-mono tabular-nums text-xs font-semibold ${
                        isActive
                          ? 'text-white/90 dark:text-[#0C0D0C]'
                          : 'text-[#0F4C3A] dark:text-[#D4A85C]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Direct PDF Manual Quick Action in Sidebar */}
          <div className="hidden lg:block mt-8 pt-6 border-t border-[#EFECE4] dark:border-[#242724]">
            <p className="text-xs font-semibold text-[#141413] dark:text-[#F4F3EE]">
              Documentação Rápida
            </p>
            <p className="text-xs text-[#78756B] dark:text-[#9A978C] mt-1 leading-relaxed">
              Baixe o manual completo em PDF para treinar garçons e gerentes em minutos.
            </p>
            <button
              type="button"
              onClick={() => downloadMenueManualPdf(settings)}
              className="menue-btn mt-3 w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#0F4C3A] dark:border-[#D4A85C] text-[#0F4C3A] dark:text-[#D4A85C] hover:bg-[#0F4C3A] hover:text-white dark:hover:bg-[#D4A85C] dark:hover:text-[#0C0D0C] text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar Manual PDF</span>
            </button>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 p-5 sm:p-8 min-w-0">
          {/* TAB 1: SALÃO & PEDIDOS */}
          {activeTab === 'salao' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
                  Operação do Salão em Tempo Real
                </h1>
                <p className="text-sm text-[#57554E] dark:text-[#A3A198] mt-1">
                  Acompanhe pedidos da cozinha, chamados do sino de garçom e fechamentos do dia.
                </p>
              </div>

              {/* 4 Live Operational KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="p-5 rounded-xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724]">
                  <p className="text-xs text-[#78756B] dark:text-[#9A978C]">
                    Faturamento Hoje
                  </p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F4C3A] dark:text-[#D4A85C] mt-2">
                    {formatBRL(todayRevenue)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('faturamento')}
                    className="mt-2 text-xs font-medium text-[#57554E] dark:text-[#A3A198] hover:underline cursor-pointer"
                  >
                    Abrir gráfico completo
                  </button>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724]">
                  <p className="text-xs text-[#78756B] dark:text-[#9A978C]">
                    Pedidos em Andamento
                  </p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-2">
                    {activeOrders.length}
                  </p>
                  <p className="mt-2 text-xs text-[#78756B] dark:text-[#9A978C]">
                    {orders.length} pedidos registrados no total
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724]">
                  <p className="text-xs text-[#78756B] dark:text-[#9A978C]">
                    Chamados do Sino Pendentes
                  </p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#B88A44] dark:text-[#D4A85C] mt-2">
                    {pendingCalls.length}
                  </p>
                  <p className="mt-2 text-xs text-[#78756B] dark:text-[#9A978C]">
                    Atendimento imediato por mesa
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724]">
                  <p className="text-xs text-[#78756B] dark:text-[#9A978C]">
                    Itens Ativos no Cardápio
                  </p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-2">
                    {menuItems.filter((i) => i.available).length} / {menuItems.length}
                  </p>
                  <p className="mt-2 text-xs text-[#78756B] dark:text-[#9A978C]">
                    {settings.totalTables} mesas configuradas
                  </p>
                </div>
              </div>

              {/* Two-column Operational Board: Waiter Bell Alerts + Live Orders */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Sino de Chamar Garçom Queue */}
                <section className="xl:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724]">
                  <div className="flex items-center justify-between pb-4 border-b border-[#EFECE4] dark:border-[#242724]">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#B88A44] dark:text-[#D4A85C]" />
                      <h2 className="text-base font-semibold text-[#141413] dark:text-[#F4F3EE]">
                        Central do Sino de Garçom
                      </h2>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-[#78756B] dark:text-[#9A978C]">
                      {pendingCalls.length} pendentes
                    </span>
                  </div>

                  {pendingCalls.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="text-sm font-medium text-[#141413] dark:text-[#F4F3EE]">
                        Nenhum chamado pendente no momento
                      </p>
                      <p className="text-xs text-[#78756B] dark:text-[#9A978C] mt-1">
                        Quando um cliente tocar o sino em uma mesa, o alerta aparecerá aqui instantaneamente.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {pendingCalls.map((call) => (
                        <div
                          key={call.id}
                          className="p-4 rounded-xl border border-[#D4A85C]/50 bg-[#D4A85C]/8 dark:bg-[#D4A85C]/10 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-mono tabular-nums text-xs font-semibold text-[#7D5B1F] dark:text-[#E5BE76]">
                              Mesa {String(call.tableNumber).padStart(2, '0')} · {formatRelativeTime(call.createdAt)}
                            </p>
                            <p className="text-sm font-semibold text-[#141413] dark:text-[#F4F3EE] mt-0.5">
                              {call.reason}
                            </p>
                            <p className="text-xs text-[#57554E] dark:text-[#A3A198] mt-0.5">
                              Cliente: {call.customerName}
                              {call.note ? ` · ${call.note}` : ''}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onResolveWaiterCall(call.id);
                                showToast(
                                  `Chamado da Mesa ${String(call.tableNumber).padStart(2, '0')} atendido.`
                                );
                              } catch {
                                showToast('Erro ao atualizar chamado. Tente novamente.');
                              }
                            }}
                            className="menue-btn px-3.5 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Atender
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Live Kitchen & Table Orders */}
                <section className="xl:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724]">
                  <div className="flex items-center justify-between pb-4 border-b border-[#EFECE4] dark:border-[#242724]">
                    <h2 className="text-base font-semibold text-[#141413] dark:text-[#F4F3EE]">
                      Fila de Pedidos das Mesas
                    </h2>
                    <span className="font-mono tabular-nums text-xs text-[#78756B] dark:text-[#9A978C]">
                      {orders.length} registros
                    </span>
                  </div>

                  {orders.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="text-sm font-medium text-[#141413] dark:text-[#F4F3EE]">
                        Nenhum pedido recebido ainda
                      </p>
                      <p className="text-xs text-[#78756B] dark:text-[#9A978C] mt-1">
                        Clique em &quot;Ver Cardápio&quot; no topo para testar um pedido como cliente e vê-lo surgir aqui em tempo real.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3 max-h-[540px] overflow-y-auto pr-1">
                      {orders.map((order) => {
                        const action = NEXT_ORDER_STEP[order.status];
                        return (
                          <div
                            key={order.id}
                            className="p-4 rounded-xl border border-[#E6E4DD] dark:border-[#242724] bg-[#FAF9F6] dark:bg-[#101210] space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-mono tabular-nums font-semibold text-[#141413] dark:text-[#F4F3EE]">
                                  {order.orderCode}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums font-semibold text-[#0F4C3A] dark:text-[#D4A85C]">
                                  Mesa {String(order.tableNumber).padStart(2, '0')}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#57554E] dark:text-[#A3A198]">
                                  {order.customerName}
                                </span>
                              </div>
                              <span className="font-mono tabular-nums text-xs text-[#78756B] dark:text-[#9A978C]">
                                {formatTimeClock(order.createdAt)} · {order.status.toUpperCase()}
                              </span>
                            </div>

                            <ul className="space-y-1 text-xs text-[#57554E] dark:text-[#C7C4B8]">
                              {order.items.map((it, idx) => (
                                <li key={idx} className="flex justify-between gap-2">
                                  <span>
                                    {it.quantity}× {it.name}
                                    {it.note ? ` (${it.note})` : ''}
                                  </span>
                                  <span className="font-mono tabular-nums shrink-0">
                                    {formatBRL(it.price * it.quantity)}
                                  </span>
                                </li>
                              ))}
                            </ul>

                            {order.notes && (
                              <p className="text-xs text-[#B88A44] dark:text-[#D4A85C]">
                                Obs.: {order.notes}
                              </p>
                            )}

                            <div className="pt-2.5 border-t border-[#E6E4DD] dark:border-[#242724] flex flex-wrap items-center justify-between gap-3">
                              <span className="font-mono tabular-nums text-sm font-semibold text-[#141413] dark:text-[#F4F3EE]">
                                {formatBRL(order.total)}
                              </span>

                              <div className="flex items-center gap-2">
                                {order.status !== 'pago' && order.status !== 'cancelado' && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await onUpdateOrderStatus(order, 'cancelado');
                                        showToast(`Pedido ${order.orderCode} cancelado.`);
                                      } catch {
                                        showToast('Não foi possível cancelar o pedido.');
                                      }
                                    }}
                                    className="menue-btn px-3 py-1.5 rounded-lg border border-[#E6E4DD] dark:border-[#2E322E] text-xs font-medium text-[#78756B] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                )}

                                {action && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await onUpdateOrderStatus(
                                          order,
                                          action.next,
                                          action.next === 'pago' ? 'pix' : undefined
                                        );
                                        showToast(
                                          `Pedido ${order.orderCode} atualizado para "${action.next}".`
                                        );
                                      } catch {
                                        showToast('Não foi possível atualizar o status do pedido.');
                                      }
                                    }}
                                    className="menue-btn px-4 py-1.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-xs font-semibold cursor-pointer"
                                  >
                                    {action.label}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* TAB 2: FATURAMENTO (ADMIN EXCLUSIVE) */}
          {activeTab === 'faturamento' && (
            <AdminRevenueChart
              records={revenueRecords}
              darkMode={darkMode}
              serviceFeePercent={settings.serviceFeePercent}
            />
          )}

          {/* TAB 3: GESTÃO DO CARDÁPIO */}
          {activeTab === 'cardapio' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
                    Gestão do Cardápio Digital
                  </h1>
                  <p className="text-sm text-[#57554E] dark:text-[#A3A198] mt-1">
                    Alterações de preço, disponibilidade e novos pratos refletem instantaneamente nas mesas.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openCreateDish}
                  className="menue-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3B2D] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Novo Prato ou Bebida</span>
                </button>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EFECE4] dark:border-[#242724] text-xs text-[#78756B] dark:text-[#9A978C]">
                      <th className="py-3.5 px-5 font-medium">Item</th>
                      <th className="py-3.5 px-4 font-medium">Categoria</th>
                      <th className="py-3.5 px-4 font-medium text-right">Preço</th>
                      <th className="py-3.5 px-4 font-medium text-right">Preparo</th>
                      <th className="py-3.5 px-4 font-medium">Status</th>
                      <th className="py-3.5 px-5 font-medium text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4] dark:divide-[#222522] text-sm">
                    {menuItems.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-[#FAF9F6] dark:hover:bg-[#1A1D1A] transition-colors"
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-11 h-9 rounded-lg object-cover shrink-0 border border-[#E6E4DD] dark:border-[#2A2E2A]"
                              />
                            ) : (
                              <div className="w-11 h-9 rounded-lg bg-[#F3F2EE] dark:bg-[#1D201D] flex items-center justify-center text-xs font-serif text-[#78756B] shrink-0">
                                M
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[#141413] dark:text-[#F4F3EE] truncate max-w-[260px]">
                                {item.name}
                              </p>
                              <p className="text-xs text-[#78756B] dark:text-[#9A978C] truncate max-w-[260px]">
                                {item.dietaryNote || item.pairing || 'Prato autoral'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#57554E] dark:text-[#A3A198] whitespace-nowrap">
                          {item.category}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-right text-[#141413] dark:text-[#F4F3EE] whitespace-nowrap">
                          {formatBRL(item.price)}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-right text-[#57554E] dark:text-[#A3A198] whitespace-nowrap">
                          {item.prepTimeMinutes} min
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onSaveMenuItem(
                                  {
                                    name: item.name,
                                    category: item.category,
                                    description: item.description,
                                    price: item.price,
                                    prepTimeMinutes: item.prepTimeMinutes,
                                    imageUrl: item.imageUrl,
                                    pairing: item.pairing,
                                    dietaryNote: item.dietaryNote,
                                    featured: item.featured,
                                    available: !item.available,
                                    sortOrder: item.sortOrder,
                                  },
                                  item.id
                                );
                                showToast(
                                  `${item.name} marcado como ${!item.available ? 'disponível' : 'esgotado'}.`
                                );
                              } catch {
                                showToast('Não foi possível alterar a disponibilidade.');
                              }
                            }}
                            className={`text-xs font-semibold underline underline-offset-4 cursor-pointer ${
                              item.available
                                ? 'text-[#0F4C3A] dark:text-[#34D399]'
                                : 'text-[#B91C1C] dark:text-[#F87171]'
                            }`}
                          >
                            {item.available ? 'Disponível' : 'Esgotado'}
                          </button>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditDish(item)}
                              aria-label={`Editar ${item.name}`}
                              className="menue-btn p-2 rounded-lg border border-[#E6E4DD] dark:border-[#2A2E2A] text-[#57554E] dark:text-[#A3A198] hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:hover:border-[#D4A85C] dark:hover:text-[#D4A85C] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await onDeleteMenuItem(item.id);
                                  showToast(`${item.name} removido do cardápio.`);
                                } catch {
                                  showToast('Não foi possível remover o item.');
                                }
                              }}
                              aria-label={`Excluir ${item.name}`}
                              className="menue-btn p-2 rounded-lg border border-[#E6E4DD] dark:border-[#2A2E2A] text-[#57554E] dark:text-[#A3A198] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: MESAS & QR CODES */}
          {activeTab === 'mesas' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
                  Mesas &amp; QR Codes Individuais
                </h1>
                <p className="text-sm text-[#57554E] dark:text-[#A3A198] mt-1">
                  Cada mesa gera seu QR Code exclusivo (?mesa=XX). Imprima para displays de acrílico ou copie o link direto.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {tablesArray.map((num) => {
                  const tableOrders = activeOrders.filter((o) => o.tableNumber === num);
                  const tableBells = pendingCalls.filter((c) => c.tableNumber === num);
                  const url = buildTableUrl(num);
                  return (
                    <div
                      key={num}
                      className="p-5 rounded-2xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] flex flex-col items-center text-center"
                    >
                      <div className="w-full flex items-center justify-between text-xs mb-3">
                        <span className="font-mono tabular-nums font-semibold text-[#141413] dark:text-[#F4F3EE]">
                          Mesa {String(num).padStart(2, '0')}
                        </span>
                        <span
                          className={`font-medium ${
                            tableBells.length > 0
                              ? 'text-[#B88A44] dark:text-[#D4A85C]'
                              : tableOrders.length > 0
                                ? 'text-[#0F4C3A] dark:text-[#34D399]'
                                : 'text-[#8C897E]'
                          }`}
                        >
                          {tableBells.length > 0
                            ? 'Chamando garçom'
                            : tableOrders.length > 0
                              ? `${tableOrders.length} pedido(s)`
                              : 'Livre'}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-[#E6E4DD]">
                        <QRCodeSVG
                          value={url}
                          size={128}
                          bgColor="#FFFFFF"
                          fgColor="#141413"
                          level="M"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyTableLink(num)}
                        className="menue-btn mt-4 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] text-xs font-semibold text-[#141413] dark:text-[#F4F3EE] hover:border-[#0F4C3A] dark:hover:border-[#D4A85C] cursor-pointer"
                      >
                        {copiedTable === num ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#0F4C3A] dark:text-[#D4A85C]" />
                            <span>Link copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar link QR</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: RESERVAS */}
          {activeTab === 'reservas' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
                  Agenda de Reservas
                </h1>
                <p className="text-sm text-[#57554E] dark:text-[#A3A198] mt-1">
                  Confirme solicitações de clientes em um clique e reduza faltas com envio rápido de confirmação.
                </p>
              </div>

              {reservations.length === 0 ? (
                <div className="p-12 rounded-2xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] text-center">
                  <p className="text-sm font-medium text-[#141413] dark:text-[#F4F3EE]">
                    Nenhuma reserva registrada ainda
                  </p>
                  <p className="text-xs text-[#78756B] dark:text-[#9A978C] mt-1">
                    As reservas feitas pelos clientes na página inicial aparecem aqui em tempo real.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {reservations.map((res) => (
                    <div
                      key={res.id}
                      className="p-5 rounded-2xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-semibold text-[#141413] dark:text-[#F4F3EE]">
                          {res.customerName}
                        </p>
                        <p className="text-xs text-[#57554E] dark:text-[#A3A198] mt-1 font-mono tabular-nums">
                          {res.dateStr} às {res.timeStr} · {res.guests} pessoas · {res.tablePreference}
                        </p>
                        <p className="text-xs font-semibold mt-1 text-[#0F4C3A] dark:text-[#D4A85C] capitalize">
                          Status: {res.status}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={buildWhatsappUrl(
                            settings.whatsappNumber,
                            `Olá ${res.customerName}! Sua reserva no ${settings.restaurantName} para ${res.guests} pessoas em ${res.dateStr} às ${res.timeStr} está confirmada.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="menue-btn px-3.5 py-2 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] text-xs font-semibold text-[#141413] dark:text-[#F4F3EE] hover:border-[#0F4C3A] dark:hover:border-[#D4A85C]"
                        >
                          Enviar Lembrete WhatsApp
                        </a>
                        {res.status === 'pendente' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onUpdateReservationStatus(res.id, 'confirmada');
                                showToast(`Reserva de ${res.customerName} confirmada.`);
                              } catch {
                                showToast('Não foi possível confirmar a reserva agora.');
                              }
                            }}
                            className="menue-btn px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-xs font-semibold cursor-pointer"
                          >
                            Confirmar
                          </button>
                        )}
                        {res.status !== 'cancelada' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onUpdateReservationStatus(res.id, 'cancelada');
                                showToast(`Reserva de ${res.customerName} cancelada.`);
                              } catch {
                                showToast('Não foi possível cancelar a reserva agora.');
                              }
                            }}
                            className="menue-btn px-3 py-2 rounded-lg border border-[#E6E4DD] dark:border-[#2E322E] text-xs text-[#78756B] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: MANUAL EXPLICATIVO EM PDF */}
          {activeTab === 'manual' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#0F4C3A] dark:text-[#D4A85C]">
                    Documentação Oficial Integrada
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] dark:text-[#F4F3EE] mt-1">
                    Manual Explicativo em PDF
                  </h1>
                  <p className="text-sm text-[#57554E] dark:text-[#A3A198] mt-1">
                    Manual completo de operação do Menuê, gerado dinamicamente com as configurações atuais do seu estabelecimento.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    downloadMenueManualPdf(settings);
                    showToast('Download do Manual Administrativo em PDF iniciado.');
                  }}
                  className="menue-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3B2D] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-sm font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar Manual Completo (.PDF)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] space-y-4">
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-5 h-5 text-[#0F4C3A] dark:text-[#D4A85C]" />
                    <h2 className="text-base font-semibold text-[#141413] dark:text-[#F4F3EE]">
                      Conteúdo do Documento PDF
                    </h2>
                  </div>

                  <ol className="space-y-3 text-sm text-[#57554E] dark:text-[#A3A198]">
                    <li>
                      <strong className="text-[#141413] dark:text-[#F4F3EE]">
                        01. Acesso Rápido e Perfis:
                      </strong>{' '}
                      Cadastro simplificado por primeiro nome, último nome e senha de 4 dígitos (Cliente e Administrador).
                    </li>
                    <li>
                      <strong className="text-[#141413] dark:text-[#F4F3EE]">
                        02. Jornada do Cliente na Mesa:
                      </strong>{' '}
                      Leitura de QR Code por mesa, Sino de Chamar Garçom, Regra dos 3 Cliques, comando de voz e pagamento Pix/Cartão.
                    </li>
                    <li>
                      <strong className="text-[#141413] dark:text-[#F4F3EE]">
                        03. Operação no Painel Administrativo:
                      </strong>{' '}
                      Fila de pedidos em tempo real, gestão instantânea de cardápio e geração de QR Codes por mesa.
                    </li>
                    <li>
                      <strong className="text-[#141413] dark:text-[#F4F3EE]">
                        04. Área de Faturamento:
                      </strong>{' '}
                      Leitura dos gráficos Diário, Semanal, Mensal e Anual, ticket médio e exportação CSV.
                    </li>
                    <li>
                      <strong className="text-[#141413] dark:text-[#F4F3EE]">
                        05. Modo Escuro, Modo Offline &amp; LGPD:
                      </strong>{' '}
                      Boas práticas para plantões noturnos, cache offline e privacidade de dados.
                    </li>
                  </ol>
                </div>

                <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] overflow-hidden flex flex-col min-h-[480px]">
                  <div className="px-5 py-3.5 border-b border-[#EFECE4] dark:border-[#242724] flex items-center justify-between text-xs text-[#78756B] dark:text-[#9A978C]">
                    <span className="font-mono">Manual-Administrativo-Menue-ProboHub.pdf</span>
                    <button
                      type="button"
                      onClick={() => downloadMenueManualPdf(settings)}
                      className="font-semibold text-[#0F4C3A] dark:text-[#D4A85C] hover:underline cursor-pointer"
                    >
                      Salvar arquivo
                    </button>
                  </div>
                  {pdfPreviewUrl ? (
                    <>
                      <iframe
                        title="Prévia do Manual em PDF do Menuê"
                        src={pdfPreviewUrl}
                        className="hidden md:block w-full flex-1 min-h-[440px] bg-[#FAF9F6]"
                      />
                      <div className="md:hidden p-6 flex-1 flex flex-col items-center justify-center text-center space-y-4">
                        <FileText className="w-10 h-10 text-[#0F4C3A] dark:text-[#D4A85C]" />
                        <p className="text-sm text-[#57554E] dark:text-[#A3A198]">
                          O documento PDF foi gerado com as configurações atuais do estabelecimento e está pronto para leitura no seu smartphone.
                        </p>
                        <button
                          type="button"
                          onClick={() => downloadMenueManualPdf(settings)}
                          className="menue-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F4C3A] dark:bg-[#D4A85C] text-white dark:text-[#0C0D0C] text-xs font-semibold cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>Abrir / Baixar Manual PDF</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#78756B]">
                      Gerando visualização do PDF...
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: CONFIGURAÇÕES */}
          {activeTab === 'configuracoes' && (
            <div className="max-w-3xl space-y-6">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
                  Configurações do Estabelecimento
                </h1>
                <p className="text-sm text-[#57554E] dark:text-[#A3A198] mt-1">
                  Personalize o funcionamento completo do negócio em tempo real.
                </p>
              </div>

              <form
                onSubmit={handleSaveSettingsForm}
                className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#242724] space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5">
                      Nome do Estabelecimento
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={settingsDraft.restaurantName}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, restaurantName: e.target.value })
                      }
                      className="w-full h-11 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5">
                      Descrição Editorial
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={settingsDraft.subtitle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, subtitle: e.target.value })
                      }
                      className="w-full h-11 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5">
                      Taxa de Serviço (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={25}
                      step={1}
                      value={settingsDraft.serviceFeePercent}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          serviceFeePercent: Number(e.target.value),
                        })
                      }
                      className="w-full h-11 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] font-mono tabular-nums text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5">
                      Total de Mesas (QR Codes)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={settingsDraft.totalTables}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          totalTables: Number(e.target.value),
                        })
                      }
                      className="w-full h-11 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] font-mono tabular-nums text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5">
                      Chave Pix (Recebimento)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={settingsDraft.pixKey}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, pixKey: e.target.value })
                      }
                      className="w-full h-11 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] font-mono text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5">
                      WhatsApp para Confirmação de Reservas
                    </label>
                    <input
                      type="text"
                      maxLength={25}
                      value={settingsDraft.whatsappNumber}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          whatsappNumber: e.target.value,
                        })
                      }
                      className="w-full h-11 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] font-mono text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1.5">
                      Horário de Funcionamento
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={settingsDraft.openingHours}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          openingHours: e.target.value,
                        })
                      }
                      className="w-full h-11 px-3.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-sm"
                    />
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-6 text-sm">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.lgpdEnabled}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          lgpdEnabled: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[#0F4C3A]"
                    />
                    <span>Conformidade LGPD e aviso de privacidade ativo</span>
                  </label>
                </div>

                <div className="pt-4 border-t border-[#EFECE4] dark:border-[#242724]">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="menue-btn px-6 py-3 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3B2D] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {savingSettings ? 'Salvando alterações...' : 'Salvar Configurações'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>

      <ProboHubSalesFooter />

      {/* Dish Create/Edit Modal */}
      {isNewItemModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsNewItemModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#151715] border border-[#E6E4DD] dark:border-[#2A2E2A] rounded-2xl p-6 sm:p-7 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#EFECE4] dark:border-[#242724]">
              <h3 className="font-display text-2xl font-semibold text-[#141413] dark:text-[#F4F3EE]">
                {editingItem ? 'Editar Item do Cardápio' : 'Novo Item do Cardápio'}
              </h3>
              <button
                type="button"
                onClick={() => setIsNewItemModal(false)}
                className="p-1.5 text-[#78756B] hover:text-[#141413] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDishForm} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1">
                  Nome do prato ou bebida
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Ex.: Polvo Grelhado na Brasa"
                  className="w-full h-10 px-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1">
                    Categoria
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as MenuCategory)}
                    className="w-full h-10 px-2.5 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-xs"
                  >
                    {MENU_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1">
                    Preço (R$)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={10000}
                    step="0.50"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] font-mono tabular-nums text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1">
                    Preparo (min)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={180}
                    value={formPrep}
                    onChange={(e) => setFormPrep(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] font-mono tabular-nums text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1">
                  Descrição gastronômica
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={4}
                  maxLength={360}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Descreva ingredientes, preparo e acabamento..."
                  className="w-full p-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1">
                  Fotografia do prato
                </label>
                <select
                  value={formImage}
                  onChange={(e) => setFormImage(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-xs"
                >
                  {IMAGE_PRESETS.map((p) => (
                    <option key={p.label} value={p.url}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1">
                    Harmonização sugerida
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={formPairing}
                    onChange={(e) => setFormPairing(e.target.value)}
                    placeholder="Ex.: Pinot Noir Borgonha"
                    className="w-full h-10 px-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57554E] dark:text-[#A3A198] mb-1">
                    Nota dietética / selo textual
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={formDietary}
                    onChange={(e) => setFormDietary(e.target.value)}
                    placeholder="Ex.: Sem glúten · Sugestão do Chef"
                    className="w-full h-10 px-3 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] bg-[#FAF9F6] dark:bg-[#0F110F] text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formAvailable}
                    onChange={(e) => setFormAvailable(e.target.checked)}
                    className="w-4 h-4 accent-[#0F4C3A]"
                  />
                  <span>Disponível no cardápio</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formFeatured}
                    onChange={(e) => setFormFeatured(e.target.checked)}
                    className="w-4 h-4 accent-[#0F4C3A]"
                  />
                  <span>Destaque do Chef</span>
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#EFECE4] dark:border-[#242724]">
                <button
                  type="button"
                  onClick={() => setIsNewItemModal(false)}
                  className="menue-btn px-4 py-2 rounded-lg border border-[#DCD9CE] dark:border-[#2E322E] text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingDish}
                  className="menue-btn px-5 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] dark:bg-[#D4A85C] dark:hover:bg-[#E2BA72] text-white dark:text-[#0C0D0C] text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingDish ? 'Salvando...' : 'Salvar Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
