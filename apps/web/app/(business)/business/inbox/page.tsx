'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Search,
  Send,
  UserCheck,
  Bot,
  CheckCircle2,
  MessageSquare,
  Smartphone,
  Tag,
  Save,
  RefreshCw,
  AlertTriangle,
  Plus,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/ui/status-pill';
import {
  getInboxConversationsAction,
  sendHumanMessageAction,
  claimConversationAction,
  releaseToBotAction,
  closeConversationAction,
  updateCustomerProfileAction,
  type InboxConversation,
  type InboxMessage,
} from '@/lib/actions/chat.actions';
import { useRealtimeInbox } from '@/lib/realtime/use-realtime-inbox';

type InboxFilter = 'all' | 'waiting_for_human' | 'human_active' | 'active' | 'closed';

export default function BusinessInboxPage() {
  const [businessId, setBusinessId] = React.useState<string>('');
  const [operatorEmail, setOperatorEmail] = React.useState<string>('operador@agilizio.com');
  const [whatsappConnected, setWhatsappConnected] = React.useState<boolean>(false);
  const [conversations, setConversations] = React.useState<InboxConversation[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [selectedId, setSelectedId] = React.useState<string>('');
  const [filter, setFilter] = React.useState<InboxFilter>('all');
  const [searchQuery, setSearchQuery] = React.useState<string>('');

  const [draftMessage, setDraftMessage] = React.useState<string>('');
  const [sending, setSending] = React.useState<boolean>(false);
  const [statusFeedback, setStatusFeedback] = React.useState<string | null>(null);

  // CRM Sidebar State
  const [crmNotes, setCrmNotes] = React.useState<string>('');
  const [crmTags, setCrmTags] = React.useState<string[]>([]);
  const [newTagInput, setNewTagInput] = React.useState<string>('');
  const [savingCrm, setSavingCrm] = React.useState<boolean>(false);

  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const loadInbox = React.useCallback(async () => {
    setLoading(true);
    const res = await getInboxConversationsAction();
    if (res.success) {
      if (res.businessId) setBusinessId(res.businessId);
      if (res.operatorEmail) setOperatorEmail(res.operatorEmail);
      setWhatsappConnected(Boolean(res.whatsappConnected));
      setConversations(res.data);
      setSelectedId(prev =>
        prev && res.data.some(c => c.id === prev) ? prev : res.data[0]?.id || ''
      );
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const handleRealtimeMessage = React.useCallback((newMsg: any) => {
    if (!newMsg?.conversation_id || newMsg.role === 'tool') return;
    const formatted: InboxMessage = {
      id: newMsg.id,
      role: newMsg.role,
      content: newMsg.content,
      contentType: newMsg.content_type,
      modelUsed: newMsg.model_used,
      createdAt: newMsg.created_at,
      time: newMsg.created_at
        ? new Date(newMsg.created_at).toLocaleTimeString('es-CO', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'Ahora',
    };

    setConversations(prev => {
      const exists = prev.some(c => c.id === newMsg.conversation_id);
      if (!exists) {
        void loadInbox();
        return prev;
      }
      return prev.map(conv => {
        if (conv.id !== newMsg.conversation_id) return conv;
        if (conv.messages.some(m => m.id === formatted.id)) return conv;
        return {
          ...conv,
          lastMessage: formatted.content,
          time: formatted.time,
          messages: [...conv.messages, formatted],
        };
      });
    });
  }, [loadInbox]);

  const handleRealtimeConvUpdate = React.useCallback((updated: any) => {
    if (!updated?.id) return;
    setConversations(prev =>
      prev.map(conv =>
        conv.id === updated.id
          ? {
              ...conv,
              status: updated.status || conv.status,
              handoffReason: updated.metadata?.handoff_reason || conv.handoffReason,
              handoffSummary: updated.metadata?.handoff_summary || conv.handoffSummary,
            }
          : conv
      )
    );
  }, []);

  const { connectionStatus, activeOperators } = useRealtimeInbox({
    businessId: businessId || 'pending',
    operatorEmail,
    activeConversationId: selectedId || undefined,
    onNewMessage: handleRealtimeMessage,
    onConversationUpdate: handleRealtimeConvUpdate,
  });

  const selectedConversation = React.useMemo(
    () => conversations.find(c => c.id === selectedId) ?? null,
    [conversations, selectedId]
  );

  React.useEffect(() => {
    if (selectedConversation) {
      setCrmNotes(selectedConversation.notes || '');
      setCrmTags(selectedConversation.tags || []);
    }
  }, [selectedConversation]);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedConversation?.messages.length]);

  const counts = React.useMemo(
    () => ({
      all: conversations.length,
      handoff: conversations.filter(
        c => c.status === 'waiting_for_human' || c.status === 'human_active'
      ).length,
      active: conversations.filter(c => c.status === 'active').length,
      closed: conversations.filter(c => c.status === 'closed').length,
    }),
    [conversations]
  );

  const filteredConversations = React.useMemo(() => {
    return conversations.filter(c => {
      if (filter === 'waiting_for_human') {
        if (c.status !== 'waiting_for_human' && c.status !== 'human_active') return false;
      } else if (filter !== 'all' && c.status !== filter) {
        return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        c.customerName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [conversations, filter, searchQuery]);

  const handleClaim = async () => {
    if (!selectedConversation) return;
    const res = await claimConversationAction({ conversationId: selectedConversation.id });
    if (res.success) {
      setConversations(prev =>
        prev.map(c =>
          c.id === selectedConversation.id ? { ...c, status: 'human_active' } : c
        )
      );
      setStatusFeedback('IA pausada en este chat. Tienes el control manual.');
    }
  };

  const handleReleaseToBot = async () => {
    if (!selectedConversation) return;
    const res = await releaseToBotAction({ conversationId: selectedConversation.id });
    if (res.success) {
      setConversations(prev =>
        prev.map(c =>
          c.id === selectedConversation.id ? { ...c, status: 'active' } : c
        )
      );
      setStatusFeedback('Agente IA reactivado para responder los próximos mensajes.');
    }
  };

  const handleClose = async () => {
    if (!selectedConversation) return;
    const res = await closeConversationAction({ conversationId: selectedConversation.id });
    if (res.success) {
      setConversations(prev =>
        prev.map(c =>
          c.id === selectedConversation.id ? { ...c, status: 'closed' } : c
        )
      );
      setStatusFeedback('Conversación marcada como resuelta y cerrada.');
    }
  };

  const handleSendHumanReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draftMessage.trim();
    if (!text || !selectedConversation || sending) return;

    setSending(true);
    setStatusFeedback(null);

    const res = await sendHumanMessageAction({
      conversationId: selectedConversation.id,
      content: text,
      customerPhone: selectedConversation.phone,
    });

    if (res.success) {
      const nowTime = new Date().toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const optimisticMsg: InboxMessage = {
        id: res.messageId || `local-${Date.now()}`,
        role: 'human_agent',
        content: text,
        time: nowTime,
      };
      setConversations(prev =>
        prev.map(c =>
          c.id === selectedConversation.id
            ? {
                ...c,
                status: 'human_active',
                lastMessage: text,
                time: nowTime,
                messages: c.messages.some(m => m.id === optimisticMsg.id)
                  ? c.messages
                  : [...c.messages, optimisticMsg],
              }
            : c
        )
      );
      setDraftMessage('');
      if (res.warning) {
        setStatusFeedback(res.warning);
      }
    } else {
      setStatusFeedback(res.error || 'No se pudo enviar el mensaje.');
    }

    setSending(false);
  };

  const handleAddTag = () => {
    const clean = newTagInput.trim();
    if (!clean || crmTags.includes(clean)) return;
    setCrmTags(prev => [...prev, clean]);
    setNewTagInput('');
  };

  const handleSaveCrm = async () => {
    if (!selectedConversation) return;
    setSavingCrm(true);
    const res = await updateCustomerProfileAction({
      customerId: selectedConversation.customerId,
      tags: crmTags,
      notes: crmNotes,
    });
    if (res.success) {
      setConversations(prev =>
        prev.map(c =>
          c.id === selectedConversation.id
            ? { ...c, tags: crmTags, notes: crmNotes }
            : c
        )
      );
      setStatusFeedback('Ficha CRM del cliente actualizada en Supabase.');
    }
    setSavingCrm(false);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-[290px_1fr] xl:grid-cols-[300px_1fr_280px] h-full w-full overflow-hidden bg-[#FAF8F5]">
      {/* Column 1: Conversations List */}
      <section className="h-full border-r border-[#E8E6DF] bg-[#FAF8F5] flex flex-col overflow-hidden">
        <div className="p-3 border-b border-[#E8E6DF] bg-white space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <h1 className="text-sm font-semibold text-[#141413]">Bandeja en Vivo</h1>
            <div className="flex items-center gap-1.5">
              <span
                className={[
                  'h-2 w-2 rounded-full',
                  connectionStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-400',
                ].join(' ')}
                title={`Realtime: ${connectionStatus}`}
              />
              <button
                type="button"
                onClick={loadInbox}
                className="text-[#8A8884] hover:text-[#141413] p-1 rounded cursor-pointer"
                title="Recargar conversaciones"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8A8884] absolute left-2.5 top-2" />
            <input
              type="search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar cliente o teléfono..."
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413] placeholder:text-[#8A8884] focus:outline-none focus:bg-white focus:border-[#0F291E]"
            />
          </div>

          <div className="grid grid-cols-3 p-0.5 bg-[#F3F1EC] rounded-md border border-[#E8E6DF] text-[11px]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={[
                'h-6 rounded font-medium transition-colors cursor-pointer',
                filter === 'all'
                  ? 'bg-white text-[#141413] shadow-2xs'
                  : 'text-[#575653]',
              ].join(' ')}
            >
              Todos ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setFilter('waiting_for_human')}
              className={[
                'h-6 rounded font-medium transition-colors cursor-pointer',
                filter === 'waiting_for_human'
                  ? 'bg-white text-[#92400E] shadow-2xs'
                  : 'text-[#575653]',
              ].join(' ')}
            >
              Humano ({counts.handoff})
            </button>
            <button
              type="button"
              onClick={() => setFilter('active')}
              className={[
                'h-6 rounded font-medium transition-colors cursor-pointer',
                filter === 'active'
                  ? 'bg-white text-[#065F46] shadow-2xs'
                  : 'text-[#575653]',
              ].join(' ')}
            >
              IA ({counts.active})
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E8E6DF]">
          {loading ? (
            <div className="p-4 space-y-3 animate-pulse">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-16 bg-white rounded-lg border border-[#E8E6DF]" />
              ))}
            </div>
          ) : filteredConversations.length > 0 ? (
            filteredConversations.map(conv => {
              const isSelected = conv.id === selectedConversation?.id;
              const needsHuman =
                conv.status === 'waiting_for_human' || conv.status === 'human_active';
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(conv.id);
                    setStatusFeedback(null);
                  }}
                  className={[
                    'w-full text-left px-3 py-2.5 transition-colors flex flex-col gap-1 cursor-pointer',
                    isSelected
                      ? 'bg-white'
                      : needsHuman
                        ? 'bg-[#FFFBEB]/60 hover:bg-white'
                        : 'hover:bg-white/70',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#141413] truncate">
                      {conv.customerName}
                    </span>
                    <span className="text-[10px] font-mono metric-mono text-[#8A8884] shrink-0">
                      {conv.time}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#575653] line-clamp-1">
                    {conv.lastMessage}
                  </p>
                  <div className="flex items-center justify-between pt-0.5">
                    <StatusPill
                      status={
                        conv.status === 'waiting_for_human'
                          ? 'human_handoff'
                          : conv.status === 'human_active'
                            ? 'kitchen_alert'
                            : conv.status === 'active'
                              ? 'ai_active'
                              : 'neutral'
                      }
                      label={
                        conv.status === 'waiting_for_human'
                          ? 'Solicita asesor'
                          : conv.status === 'human_active'
                            ? 'Humano activo'
                            : conv.status === 'closed'
                              ? 'Cerrada'
                              : 'IA respondiendo'
                      }
                    />
                    <span className="text-[10px] font-mono metric-mono text-[#8A8884]">
                      {conv.messages.length} msgs
                    </span>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="p-6 text-center space-y-3">
              <MessageSquare className="w-7 h-7 text-[#8A8884] mx-auto" />
              <div>
                <p className="text-xs font-semibold text-[#141413]">
                  Sin conversaciones todavía
                </p>
                <p className="text-[11px] text-[#575653] mt-1">
                  Cuando los clientes escriban a tu línea de WhatsApp Cloud API, los chats aparecerán aquí en tiempo real.
                </p>
              </div>
              <div className="flex flex-col gap-1.5 pt-1">
                {!whatsappConnected && (
                  <Link href="/business/channels">
                    <Button variant="primary" size="xs" className="w-full">
                      Conectar WhatsApp Cloud API
                    </Button>
                  </Link>
                )}
                <Link href="/business/agent">
                  <Button variant="outline" size="xs" className="w-full">
                    Probar en el Simulador
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Column 2: Active Conversation Canvas */}
      <section className="flex-1 flex flex-col h-full min-w-0 bg-[#FAF8F5] overflow-hidden">
        {selectedConversation ? (
          <>
            <header className="h-14 shrink-0 px-4 bg-white border-b border-[#E8E6DF] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-[#141413] truncate">
                    {selectedConversation.customerName}
                  </h2>
                  <StatusPill
                    status={
                      selectedConversation.status === 'waiting_for_human'
                        ? 'human_handoff'
                        : selectedConversation.status === 'human_active'
                          ? 'kitchen_alert'
                          : selectedConversation.status === 'active'
                            ? 'ai_active'
                            : 'neutral'
                    }
                    label={
                      selectedConversation.status === 'waiting_for_human'
                        ? 'Esperando humano'
                        : selectedConversation.status === 'human_active'
                          ? 'Control humano'
                          : selectedConversation.status === 'closed'
                            ? 'Cerrada'
                            : 'IA activa'
                    }
                  />
                </div>
                <p className="text-[11px] font-mono metric-mono text-[#8A8884] truncate">
                  {selectedConversation.phone || 'Teléfono no registrado'}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {selectedConversation.status === 'active' ? (
                  <Button
                    variant="outline"
                    size="xs"
                    leftIcon={<UserCheck className="w-3.5 h-3.5" />}
                    onClick={handleClaim}
                  >
                    Tomar control
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="xs"
                    leftIcon={<Bot className="w-3.5 h-3.5" />}
                    onClick={handleReleaseToBot}
                  >
                    Devolver a IA
                  </Button>
                )}
                {selectedConversation.status !== 'closed' && (
                  <Button
                    variant="ghost"
                    size="xs"
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    onClick={handleClose}
                  >
                    Cerrar
                  </Button>
                )}
              </div>
            </header>

            {selectedConversation.handoffReason &&
              selectedConversation.status !== 'active' && (
                <div className="px-4 py-2 bg-[#FFFBEB] border-b border-[#FDE68A] text-xs text-[#92400E] flex items-start gap-2 shrink-0">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Motivo de escalamiento: </span>
                    <span>{selectedConversation.handoffReason}</span>
                    {selectedConversation.handoffSummary && (
                      <p className="text-[11px] opacity-90 mt-0.5">
                        {selectedConversation.handoffSummary}
                      </p>
                    )}
                  </div>
                </div>
              )}

            {/* Message Thread */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {selectedConversation.messages.map(msg => {
                if (msg.role === 'system') {
                  return (
                    <div key={msg.id} className="flex justify-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F3F1EC] text-[11px] text-[#575653]">
                        {msg.content}
                      </span>
                    </div>
                  );
                }

                const isUser = msg.role === 'user';
                const isAi = msg.role === 'assistant';

                return (
                  <div
                    key={msg.id}
                    className={[
                      'flex flex-col max-w-[78%]',
                      isUser ? 'mr-auto items-start' : 'ml-auto items-end',
                    ].join(' ')}
                  >
                    <div
                      className={[
                        'px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap',
                        isUser
                          ? 'bg-white border border-[#E8E6DF] text-[#141413] rounded-xl rounded-tl-xs'
                          : isAi
                            ? 'bg-[#EEF5F1] border border-[#CDE2D6] text-[#0F291E] rounded-xl rounded-tr-xs'
                            : 'bg-[#141413] text-[#FAF8F5] rounded-xl rounded-tr-xs',
                      ].join(' ')}
                    >
                      {msg.content}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[#8A8884] font-mono metric-mono">
                      <span>
                        {isUser
                          ? 'Cliente'
                          : isAi
                            ? msg.modelUsed || 'Agente IA'
                            : 'Asesor humano'}
                      </span>
                      <span>·</span>
                      <span>{msg.time}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <footer className="p-3 bg-white border-t border-[#E8E6DF] shrink-0 space-y-2">
              {statusFeedback && (
                <div className="text-[11px] text-[#575653] bg-[#F3F1EC] border border-[#E8E6DF] rounded-md px-2.5 py-1.5 flex items-center justify-between">
                  <span>{statusFeedback}</span>
                  <button
                    type="button"
                    onClick={() => setStatusFeedback(null)}
                    className="text-[#8A8884] hover:text-[#141413] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <form onSubmit={handleSendHumanReply} className="flex items-center gap-2">
                <input
                  type="text"
                  value={draftMessage}
                  onChange={e => setDraftMessage(e.target.value)}
                  placeholder="Responder al cliente como asesor humano (pausa la IA automáticamente)..."
                  className="flex-1 h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413] placeholder:text-[#8A8884] focus:outline-none focus:bg-white focus:border-[#0F291E]"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={sending}
                  disabled={!draftMessage.trim()}
                  rightIcon={<Send className="w-3.5 h-3.5" />}
                >
                  Enviar
                </Button>
              </form>
            </footer>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <Smartphone className="w-8 h-8 text-[#8A8884]" />
            <h2 className="text-sm font-semibold text-[#141413]">
              Selecciona una conversación
            </h2>
            <p className="text-xs text-[#575653] max-w-sm">
              Desde aquí supervisas en tiempo real las respuestas de Gemini 4 Hydrogen e intervienes en 1 clic cuando un cliente necesite atención humana.
            </p>
          </div>
        )}
      </section>

      {/* Column 3: Customer CRM & Presence */}
      <aside className="hidden xl:flex flex-col h-full border-l border-[#E8E6DF] bg-white overflow-y-auto p-4 space-y-5">
        {selectedConversation ? (
          <>
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-[#141413]">Ficha del cliente</h3>
              <p className="text-sm font-semibold text-[#141413]">
                {selectedConversation.customerName}
              </p>
              <p className="text-xs font-mono metric-mono text-[#575653]">
                {selectedConversation.phone || 'Sin teléfono'}
              </p>
            </div>

            <div className="space-y-2 pt-4 border-t border-[#E8E6DF]">
              <label className="text-xs font-medium text-[#141413] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#575653]" />
                Etiquetas
              </label>
              <div className="flex flex-wrap gap-1.5">
                {crmTags.map(tag => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F3F1EC] border border-[#E8E6DF] text-[11px] text-[#141413]"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() =>
                        setCrmTags(prev => prev.filter(item => item !== tag))
                      }
                      className="text-[#8A8884] hover:text-[#141413] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newTagInput}
                  onChange={e => setNewTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="Agregar etiqueta (ej. VIP)"
                  className="flex-1 h-7 px-2 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded text-[#141413] focus:outline-none focus:bg-white focus:border-[#0F291E]"
                />
                <Button variant="outline" size="xs" onClick={handleAddTag}>
                  <Plus className="w-3 h-3" />
                </Button>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-[#E8E6DF]">
              <label
                htmlFor="crm-notes"
                className="text-xs font-medium text-[#141413] block"
              >
                Notas operativas (visibles para el agente)
              </label>
              <textarea
                id="crm-notes"
                rows={4}
                value={crmNotes}
                onChange={e => setCrmNotes(e.target.value)}
                placeholder="Preferencias, alergias, dirección frecuente o acuerdos especiales..."
                className="w-full p-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413] placeholder:text-[#8A8884] focus:outline-none focus:bg-white focus:border-[#0F291E]"
              />
              <Button
                variant="outline"
                size="xs"
                isLoading={savingCrm}
                leftIcon={<Save className="w-3 h-3" />}
                onClick={handleSaveCrm}
                className="w-full"
              >
                Guardar ficha
              </Button>
            </div>
          </>
        ) : (
          <p className="text-xs text-[#8A8884]">
            Selecciona una conversación para ver la ficha del cliente.
          </p>
        )}

        <div className="mt-auto pt-4 border-t border-[#E8E6DF] space-y-2">
          <p className="text-[11px] font-medium text-[#575653]">
            Operadores conectados ({activeOperators.length})
          </p>
          <div className="space-y-1">
            {activeOperators.map(op => (
              <div
                key={op.user}
                className="flex items-center gap-1.5 text-[11px] text-[#575653]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="truncate">{op.user}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
