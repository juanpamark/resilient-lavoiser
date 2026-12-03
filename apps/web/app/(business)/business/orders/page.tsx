'use client';

import * as React from 'react';
import {
  ClipboardList,
  CalendarClock,
  SlidersHorizontal,
  RefreshCw,
  Plus,
  X,
  CheckCircle2,
  Clock,
  MapPin,
  Users,
  Phone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { StatusPill } from '@/components/ui/status-pill';
import {
  getOperationsBoardAction,
  updateOrderStatusAction,
  updateAppointmentStatusAction,
  createManualAppointmentAction,
  type DashboardOrder,
  type DashboardAppointment,
} from '@/lib/actions/order.actions';
import {
  getProductsAction,
  toggleProductAvailabilityAction,
  type CatalogProduct,
} from '@/lib/actions/catalog.actions';
import { getIndustryProfile } from '@/lib/industry-dictionary';
import { createClient } from '@/lib/supabase/client';
import type { IndustryType } from '@platform/core';

type BoardTab = 'orders' | 'appointments';

const ORDER_STATUS_META: Record<
  DashboardOrder['status'],
  { label: string; pill: 'human_handoff' | 'kitchen_alert' | 'ai_active' | 'neutral' }
> = {
  pending: { label: 'Nuevo', pill: 'human_handoff' },
  confirmed: { label: 'Confirmado', pill: 'kitchen_alert' },
  in_preparation: { label: 'En preparación', pill: 'kitchen_alert' },
  delivered: { label: 'Entregado', pill: 'ai_active' },
  cancelled: { label: 'Cancelado', pill: 'neutral' },
};

const APT_STATUS_META: Record<
  DashboardAppointment['status'],
  { label: string; pill: 'human_handoff' | 'ai_active' | 'neutral' }
> = {
  pending: { label: 'Pendiente', pill: 'human_handoff' },
  confirmed: { label: 'Confirmada', pill: 'ai_active' },
  completed: { label: 'Atendida', pill: 'neutral' },
  cancelled: { label: 'Cancelada', pill: 'neutral' },
  no_show: { label: 'No asistió', pill: 'neutral' },
};

export default function BusinessOrdersPage() {
  const [businessId, setBusinessId] = React.useState('');
  const [industry, setIndustry] = React.useState<IndustryType>('food_and_beverage');
  const [activeTab, setActiveTab] = React.useState<BoardTab>('orders');
  const [orders, setOrders] = React.useState<DashboardOrder[]>([]);
  const [appointments, setAppointments] = React.useState<DashboardAppointment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [notifyCustomer, setNotifyCustomer] = React.useState(true);

  // Quick 86 Availability Drawer
  const [showStockDrawer, setShowStockDrawer] = React.useState(false);
  const [products, setProducts] = React.useState<CatalogProduct[]>([]);

  // Manual Appointment inline form
  const [showNewAptForm, setShowNewAptForm] = React.useState(false);
  const [aptService, setAptService] = React.useState('');
  const [aptName, setAptName] = React.useState('');
  const [aptPhone, setAptPhone] = React.useState('');
  const [aptDate, setAptDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [aptTime, setAptTime] = React.useState('19:00');
  const [aptPartySize, setAptPartySize] = React.useState('2');
  const [aptNotes, setAptNotes] = React.useState('');
  const [savingApt, setSavingApt] = React.useState(false);

  const loadBoard = React.useCallback(async () => {
    setLoading(true);
    const res = await getOperationsBoardAction();
    if (res.success) {
      if (res.businessId) setBusinessId(res.businessId);
      if (res.industry) {
        setIndustry(res.industry);
        if (
          res.industry === 'health_and_wellness' ||
          res.industry === 'professional_services'
        ) {
          setActiveTab(prev => (res.orders.length === 0 ? 'appointments' : prev));
        }
      }
      setOrders(res.orders);
      setAppointments(res.appointments);
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  // Realtime subscription on orders & appointments
  React.useEffect(() => {
    if (!businessId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`ops_${businessId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `business_id=eq.${businessId}`,
        },
        () => {
          void loadBoard();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'appointments',
          filter: `business_id=eq.${businessId}`,
        },
        () => {
          void loadBoard();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [businessId, loadBoard]);

  const openStockDrawer = async () => {
    setShowStockDrawer(true);
    const res = await getProductsAction();
    if (res.success && res.data) {
      setProducts(res.data);
    }
  };

  const handleAdvanceOrder = async (
    orderId: string,
    nextStatus: DashboardOrder['status']
  ) => {
    setOrders(prev =>
      prev.map(o => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );
    await updateOrderStatusAction(orderId, nextStatus, notifyCustomer);
  };

  const handleAppointmentStatus = async (
    aptId: string,
    nextStatus: DashboardAppointment['status']
  ) => {
    setAppointments(prev =>
      prev.map(a => (a.id === aptId ? { ...a, status: nextStatus } : a))
    );
    await updateAppointmentStatusAction(aptId, nextStatus);
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingApt(true);
    const res = await createManualAppointmentAction({
      serviceOrReason: aptService,
      customerName: aptName,
      customerPhone: aptPhone,
      date: aptDate,
      time: aptTime,
      partySize: Number(aptPartySize) || 1,
      notes: aptNotes,
    });
    if (res.success) {
      setShowNewAptForm(false);
      setAptService('');
      setAptName('');
      setAptPhone('');
      setAptNotes('');
      await loadBoard();
    }
    setSavingApt(false);
  };

  const profile = getIndustryProfile(industry);

  const activeOrders = orders.filter(
    o => o.status === 'pending' || o.status === 'confirmed' || o.status === 'in_preparation'
  );
  const completedOrders = orders.filter(
    o => o.status === 'delivered' || o.status === 'cancelled'
  );

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
            {profile.operationsNavLabel}
          </h1>
          <p className="text-xs text-[#575653] mt-0.5">
            Pedidos confirmados y agenda sincronizados en tiempo real con tu agente de WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
            onClick={openStockDrawer}
          >
            Control rápido de agotados
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={loadBoard}
            title="Actualizar tablero"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Tabs + WhatsApp Notify Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8E6DF] pb-3">
        <div className="inline-flex p-0.5 bg-[#F3F1EC] rounded-lg border border-[#E8E6DF]">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={[
              'px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer',
              activeTab === 'orders'
                ? 'bg-white text-[#141413] shadow-2xs'
                : 'text-[#575653]',
            ].join(' ')}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            {profile.ordersTabLabel} ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('appointments')}
            className={[
              'px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer',
              activeTab === 'appointments'
                ? 'bg-white text-[#141413] shadow-2xs'
                : 'text-[#575653]',
            ].join(' ')}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            {profile.appointmentsTabLabel} ({appointments.length})
          </button>
        </div>

        {activeTab === 'orders' ? (
          <Switch
            size="sm"
            checked={notifyCustomer}
            onCheckedChange={setNotifyCustomer}
            label="Avisar cambios de estado por WhatsApp"
          />
        ) : (
          <Button
            variant="primary"
            size="xs"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setShowNewAptForm(v => !v)}
          >
            Registrar manualmente
          </Button>
        )}
      </div>

      {/* Tab 1: Orders */}
      {activeTab === 'orders' && (
        <>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
              {[1, 2, 3].map(i => (
                <div
                  key={i}
                  className="h-44 rounded-xl bg-white border border-[#E8E6DF]"
                />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-xl border border-[#E8E6DF] bg-white py-14 px-6 text-center space-y-2">
              <ClipboardList className="w-8 h-8 text-[#8A8884] mx-auto" />
              <h2 className="text-sm font-semibold text-[#141413]">
                Sin pedidos registrados todavía
              </h2>
              <p className="text-xs text-[#575653] max-w-md mx-auto">
                Cuando un cliente confirme un pedido por WhatsApp usando la herramienta `create_order`, aparecerá automáticamente en esta cola en tiempo real.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {activeOrders.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-xs font-semibold text-[#575653]">
                    En curso ({activeOrders.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {activeOrders.map(ord => {
                      const meta = ORDER_STATUS_META[ord.status];
                      return (
                        <article
                          key={ord.id}
                          className="rounded-xl border border-[#E8E6DF] bg-white p-4 flex flex-col justify-between space-y-3"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono metric-mono text-xs font-semibold text-[#141413]">
                                {ord.code}
                              </span>
                              <StatusPill status={meta.pill} label={meta.label} />
                            </div>

                            <div>
                              <p className="text-sm font-semibold text-[#141413]">
                                {ord.customerName}
                              </p>
                              <p className="text-[11px] font-mono metric-mono text-[#8A8884] flex items-center gap-1 mt-0.5">
                                <Clock className="w-3 h-3" /> {ord.time} · {ord.phone}
                              </p>
                              <p className="text-[11px] text-[#575653] flex items-start gap-1 mt-1">
                                <MapPin className="w-3 h-3 shrink-0 mt-0.5 text-[#8A8884]" />
                                <span>{ord.deliveryAddress}</span>
                              </p>
                            </div>

                            <div className="border-t border-[#E8E6DF] pt-2 space-y-1">
                              {ord.items.map((item, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between text-xs"
                                >
                                  <span className="text-[#141413]">
                                    <span className="font-mono metric-mono font-semibold mr-1">
                                      {item.quantity}x
                                    </span>
                                    {item.name}
                                  </span>
                                  <span className="font-mono metric-mono text-[#575653]">
                                    ${(item.quantity * item.price).toLocaleString('es-CO')}
                                  </span>
                                </div>
                              ))}
                            </div>

                            {ord.notes && (
                              <p className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded px-2 py-1">
                                Nota: {ord.notes}
                              </p>
                            )}
                          </div>

                          <div className="pt-3 border-t border-[#E8E6DF] space-y-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[#575653] capitalize">
                                {ord.paymentMethod.replace(/_/g, ' ')}
                              </span>
                              <span className="font-mono metric-mono font-semibold text-sm text-[#141413]">
                                ${ord.total.toLocaleString('es-CO')}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {ord.status === 'pending' && (
                                <Button
                                  variant="primary"
                                  size="xs"
                                  className="flex-1"
                                  onClick={() =>
                                    handleAdvanceOrder(ord.id, 'in_preparation')
                                  }
                                >
                                  Pasar a preparación
                                </Button>
                              )}
                              {(ord.status === 'confirmed' ||
                                ord.status === 'in_preparation') && (
                                <Button
                                  variant="primary"
                                  size="xs"
                                  className="flex-1"
                                  onClick={() =>
                                    handleAdvanceOrder(ord.id, 'delivered')
                                  }
                                >
                                  Marcar entregado
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() =>
                                  handleAdvanceOrder(ord.id, 'cancelled')
                                }
                              >
                                Cancelar
                              </Button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {completedOrders.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-xs font-semibold text-[#575653]">
                    Historial completado ({completedOrders.length})
                  </h2>
                  <div className="rounded-xl border border-[#E8E6DF] bg-white overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E8E6DF] bg-[#FAF8F5] text-[11px] text-[#575653]">
                          <th className="py-2 px-4">Código</th>
                          <th className="py-2 px-3">Cliente</th>
                          <th className="py-2 px-3">Dirección</th>
                          <th className="py-2 px-3">Estado</th>
                          <th className="py-2 px-4 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E6DF]">
                        {completedOrders.map(ord => {
                          const meta = ORDER_STATUS_META[ord.status];
                          return (
                            <tr key={ord.id}>
                              <td className="py-2.5 px-4 font-mono metric-mono font-medium">
                                {ord.code}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-[#141413]">
                                {ord.customerName}
                              </td>
                              <td className="py-2.5 px-3 text-[#575653]">
                                {ord.deliveryAddress}
                              </td>
                              <td className="py-2.5 px-3">
                                <StatusPill status={meta.pill} label={meta.label} />
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono metric-mono font-semibold">
                                ${ord.total.toLocaleString('es-CO')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}

      {/* Tab 2: Appointments / Table Reservations */}
      {activeTab === 'appointments' && (
        <div className="space-y-4">
          {showNewAptForm && (
            <form
              onSubmit={handleCreateAppointment}
              className="rounded-xl border border-[#D5D2C8] bg-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#141413]">
                  Nueva entrada en {profile.appointmentsTabLabel.toLowerCase()}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowNewAptForm(false)}
                  className="text-[#8A8884] hover:text-[#141413] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={aptName}
                  onChange={e => setAptName(e.target.value)}
                  placeholder="Nombre del cliente"
                  className="h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
                />
                <input
                  type="text"
                  required
                  value={aptPhone}
                  onChange={e => setAptPhone(e.target.value)}
                  placeholder="Teléfono / WhatsApp"
                  className="h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
                />
                <input
                  type="text"
                  required
                  value={aptService}
                  onChange={e => setAptService(e.target.value)}
                  placeholder="Motivo (ej. Reserva mesa salón / Valoración)"
                  className="h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="date"
                  required
                  value={aptDate}
                  onChange={e => setAptDate(e.target.value)}
                  className="h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md font-mono"
                />
                <input
                  type="time"
                  required
                  value={aptTime}
                  onChange={e => setAptTime(e.target.value)}
                  className="h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md font-mono"
                />
                <input
                  type="number"
                  min="1"
                  value={aptPartySize}
                  onChange={e => setAptPartySize(e.target.value)}
                  placeholder="Personas"
                  className="h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md font-mono"
                />
                <input
                  type="text"
                  value={aptNotes}
                  onChange={e => setAptNotes(e.target.value)}
                  placeholder="Notas adicionales"
                  className="h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowNewAptForm(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={savingApt}>
                  Confirmar agenda
                </Button>
              </div>
            </form>
          )}

          {appointments.length === 0 ? (
            <div className="rounded-xl border border-[#E8E6DF] bg-white py-14 px-6 text-center space-y-2">
              <CalendarClock className="w-8 h-8 text-[#8A8884] mx-auto" />
              <h2 className="text-sm font-semibold text-[#141413]">
                Agenda vacía por el momento
              </h2>
              <p className="text-xs text-[#575653] max-w-md mx-auto">
                Las reservas o citas agendadas por tu agente IA (`book_appointment`) y las creadas manualmente aparecerán aquí.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E8E6DF] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E8E6DF] bg-[#FAF8F5] text-[11px] text-[#575653]">
                    <th className="py-2.5 px-4">Fecha y Hora</th>
                    <th className="py-2.5 px-3">Cliente</th>
                    <th className="py-2.5 px-3">Motivo / Servicio</th>
                    <th className="py-2.5 px-3">Personas</th>
                    <th className="py-2.5 px-3">Estado</th>
                    <th className="py-2.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E6DF]">
                  {appointments.map(apt => {
                    const meta = APT_STATUS_META[apt.status];
                    const dateObj = new Date(apt.startsAt);
                    return (
                      <tr key={apt.id} className="hover:bg-[#FAF8F5]/70">
                        <td className="py-3 px-4 font-mono metric-mono">
                          <div className="font-semibold text-[#141413]">
                            {dateObj.toLocaleDateString('es-CO', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </div>
                          <div className="text-[11px] text-[#575653]">
                            {dateObj.toLocaleTimeString('es-CO', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-[#141413]">
                            {apt.customerName}
                          </div>
                          <div className="text-[11px] font-mono metric-mono text-[#8A8884] flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {apt.customerPhone}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-[#141413]">{apt.serviceOrReason}</div>
                          {apt.notes && (
                            <div className="text-[11px] text-[#8A8884]">{apt.notes}</div>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono metric-mono">
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3 h-3 text-[#8A8884]" />
                            {apt.partySize}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <StatusPill status={meta.pill} label={meta.label} />
                        </td>
                        <td className="py-3 px-4 text-right space-x-1">
                          {apt.status === 'confirmed' && (
                            <Button
                              variant="outline"
                              size="xs"
                              leftIcon={<CheckCircle2 className="w-3 h-3" />}
                              onClick={() =>
                                handleAppointmentStatus(apt.id, 'completed')
                              }
                            >
                              Atendida
                            </Button>
                          )}
                          {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() =>
                                handleAppointmentStatus(apt.id, 'cancelled')
                              }
                            >
                              Cancelar
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Quick 86 Availability Drawer */}
      {showStockDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="w-full max-w-md bg-white h-full border-l border-[#E8E6DF] flex flex-col">
            <div className="px-5 py-4 border-b border-[#E8E6DF] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#141413]">
                  Disponibilidad rápida (86)
                </h2>
                <p className="text-[11px] text-[#575653]">
                  Apaga ítems agotados; tu agente dejará de ofrecerlos al instante.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStockDrawer(false)}
                className="p-1 text-[#8A8884] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#E8E6DF] px-5">
              {products.map(p => (
                <div
                  key={p.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p
                      className={[
                        'text-xs font-medium truncate',
                        p.isAvailable
                          ? 'text-[#141413]'
                          : 'text-[#8A8884] line-through',
                      ].join(' ')}
                    >
                      {p.name}
                    </p>
                    <p className="text-[11px] text-[#8A8884]">
                      {p.category} · ${p.price.toLocaleString('es-CO')}
                    </p>
                  </div>
                  <Switch
                    size="sm"
                    checked={p.isAvailable}
                    onCheckedChange={async val => {
                      setProducts(prev =>
                        prev.map(item =>
                          item.id === p.id ? { ...item, isAvailable: val } : item
                        )
                      );
                      await toggleProductAvailabilityAction(p.id, val);
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
