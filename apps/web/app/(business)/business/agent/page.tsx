'use client';

import * as React from 'react';
import {
  Save,
  Send,
  RotateCcw,
  Plus,
  Trash2,
  FileText,
  Sparkles,
  Wrench,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { StatusPill } from '@/components/ui/status-pill';
import {
  getAgentConfigAction,
  saveAgentConfigAction,
  type AgentConfigPayload,
} from '@/lib/actions/agent.actions';
import {
  getKnowledgeDocumentsAction,
  saveKnowledgeDocumentAction,
  toggleKnowledgeDocumentAction,
  deleteKnowledgeDocumentAction,
  type KnowledgeDocumentSummary,
  type KnowledgeSourceType,
} from '@/lib/actions/knowledge.actions';
import {
  INDUSTRY_DICTIONARY,
  getIndustryProfile,
} from '@/lib/industry-dictionary';
import type { IndustryType } from '@platform/core';

type StudioTab = 'identity' | 'knowledge' | 'tools';

interface SimulatorTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  model?: string;
  latencyMs?: number;
  tokens?: number;
  blockedByGuard?: boolean;
  toolsExecuted?: Array<{
    name: string;
    args: Record<string, unknown>;
    durationMs: number;
    isError?: boolean;
  }>;
}

const TOOL_CATALOG: Array<{
  id: string;
  label: string;
  description: string;
}> = [
  {
    id: 'search_products',
    label: 'Buscar catálogo en vivo',
    description: 'Consulta precios oficiales y disponibilidad (86) en Supabase.',
  },
  {
    id: 'get_product_details',
    label: 'Ficha detallada de ítem',
    description: 'Obtiene ingredientes, especificaciones y SKU de un producto.',
  },
  {
    id: 'calculate_order',
    label: 'Cotizar pedido',
    description: 'Valida precios en DB y calcula subtotal, envío y total exacto.',
  },
  {
    id: 'create_order',
    label: 'Registrar pedido real',
    description: 'Crea el pedido verificado en el tablero de operaciones.',
  },
  {
    id: 'check_availability',
    label: 'Consultar agenda / mesas',
    description: 'Verifica horarios y cupos libres según horario del negocio.',
  },
  {
    id: 'book_appointment',
    label: 'Confirmar cita o reserva',
    description: 'Registra reservas de mesa o citas en la tabla appointments.',
  },
  {
    id: 'search_knowledge',
    label: 'Búsqueda híbrida RAG',
    description: 'Consulta documentos vectorizados (pgvector) y texto en español.',
  },
  {
    id: 'get_business_information',
    label: 'Información oficial del negocio',
    description: 'Retorna dirección, horarios y políticas activas.',
  },
  {
    id: 'transfer_to_human',
    label: 'Transferir a asesor humano',
    description: 'Pausa la IA y escala el chat a la Bandeja en Vivo.',
  },
];

export default function BusinessAgentPage() {
  const [activeTab, setActiveTab] = React.useState<StudioTab>('identity');
  const [businessName, setBusinessName] = React.useState('');
  const [configVersion, setConfigVersion] = React.useState(1);
  const [config, setConfig] = React.useState<AgentConfigPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Knowledge RAG state
  const [docs, setDocs] = React.useState<KnowledgeDocumentSummary[]>([]);
  const [docTitle, setDocTitle] = React.useState('');
  const [docType, setDocType] = React.useState<KnowledgeSourceType>('manual');
  const [docContent, setDocContent] = React.useState('');
  const [savingDoc, setSavingDoc] = React.useState(false);

  // Live Simulator state
  const [simTurns, setSimTurns] = React.useState<SimulatorTurn[]>([]);
  const [simInput, setSimInput] = React.useState('');
  const [simLoading, setSimLoading] = React.useState(false);
  const simEndRef = React.useRef<HTMLDivElement>(null);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    const [cfgRes, docsRes] = await Promise.all([
      getAgentConfigAction(),
      getKnowledgeDocumentsAction(),
    ]);
    if (cfgRes.success && cfgRes.data) {
      setBusinessName(cfgRes.data.businessName);
      setConfigVersion(cfgRes.data.version);
      setConfig(cfgRes.data.config);
    }
    if (docsRes.success && docsRes.data) {
      setDocs(docsRes.data);
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  React.useEffect(() => {
    simEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [simTurns.length, simLoading]);

  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);
    setFeedback(null);
    const res = await saveAgentConfigAction(config);
    if (res.success) {
      if (res.data?.version) setConfigVersion(res.data.version);
      setFeedback({
        type: 'success',
        message: `Configuración guardada (v${res.data?.version || configVersion}). El agente ya usa estos cambios.`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'Error guardando configuración.',
      });
    }
    setSaving(false);
  };

  const handleAddKnowledgeDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    setSavingDoc(true);
    setFeedback(null);

    const res = await saveKnowledgeDocumentAction({
      title: docTitle,
      sourceType: docType,
      rawContent: docContent,
    });

    if (res.success) {
      setDocTitle('');
      setDocContent('');
      const refreshed = await getKnowledgeDocumentsAction();
      if (refreshed.success && refreshed.data) setDocs(refreshed.data);
      setFeedback({
        type: 'success',
        message: `Documento indexado en ${res.chunksCreated} fragmentos (${
          res.vectorized ? 'vectores pgvector + FTS' : 'texto completo FTS'
        }).`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'No se pudo indexar el documento.',
      });
    }
    setSavingDoc(false);
  };

  const handleSendSimulation = async (customText?: string) => {
    const text = (customText ?? simInput).trim();
    if (!text || simLoading || !config) return;

    const userTurn: SimulatorTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };

    const nextHistory = [...simTurns, userTurn];
    setSimTurns(nextHistory);
    if (!customText) setSimInput('');
    setSimLoading(true);

    try {
      const response = await fetch('/api/agent/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: simTurns.map(t => ({
            role: t.role,
            content: t.text,
          })),
          agentName: config.agentName,
          selectedIndustry: config.selectedIndustry,
          systemInstructions: config.systemInstructions,
          agentConfig: {
            industry: config.selectedIndustry,
            personality: { tone: config.tone, language: config.language },
            business_context: {
              overview: config.overview,
              faq: config.faqs,
              few_shots: config.fewShots,
            },
            policies: {
              return_policy: config.returnPolicy,
              cancellation_policy: config.cancellationPolicy,
              delivery_window: config.deliveryWindow,
              delivery_fee: config.deliveryFee,
              minimum_order: config.minimumOrder,
            },
            enabled_tools: config.enabledTools,
            model_config: {
              provider: 'gemini',
              model: config.model,
              thinkingLevel: config.thinkingLevel,
              maxOutputTokens: 32768,
            },
            human_handoff_trigger: config.humanHandoffTrigger,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setSimTurns(prev => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: data.error || 'Error ejecutando el simulador.',
          },
        ]);
      } else {
        setSimTurns(prev => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply || '',
            model: data.model,
            latencyMs: data.latencyMs,
            tokens: data.usage?.totalTokens,
            blockedByGuard: Boolean(data.blockedByGuard),
            toolsExecuted: Array.isArray(data.toolCallsExecuted)
              ? data.toolCallsExecuted.map((tc: any) => ({
                  name: tc.name,
                  args: tc.args || {},
                  durationMs: tc.durationMs || 0,
                  isError: Boolean(tc.isError),
                }))
              : [],
          },
        ]);
      }
    } catch {
      setSimTurns(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Error de red contactando /api/agent/simulate.',
        },
      ]);
    }

    setSimLoading(false);
  };

  if (loading || !config) {
    return (
      <div className="h-full p-6 grid grid-cols-1 lg:grid-cols-2 gap-4 animate-pulse">
        <div className="bg-white rounded-xl border border-[#E8E6DF]" />
        <div className="bg-white rounded-xl border border-[#E8E6DF]" />
      </div>
    );
  }

  const industryProfile = getIndustryProfile(config.selectedIndustry);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] xl:grid-cols-[1fr_460px] h-full w-full overflow-hidden bg-[#FAF8F5]">
      {/* Left Pane: Configuration & Knowledge RAG */}
      <section className="flex flex-col h-full min-w-0 overflow-hidden border-r border-[#E8E6DF]">
        {/* Top Bar */}
        <header className="px-5 py-3.5 bg-white border-b border-[#E8E6DF] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h1 className="text-base font-semibold text-[#141413]">
              Agente IA y Conocimiento
            </h1>
            <p className="text-xs text-[#575653]">
              {businessName} · Versión activa{' '}
              <span className="font-mono metric-mono">v{configVersion}</span>
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            isLoading={saving}
            leftIcon={<Save className="w-3.5 h-3.5" />}
            onClick={handleSaveConfig}
          >
            Guardar versión
          </Button>
        </header>

        {/* Tabs */}
        <div className="px-5 pt-2.5 bg-white border-b border-[#E8E6DF] flex items-center gap-4 shrink-0">
          {[
            { id: 'identity', label: 'Identidad y Sector' },
            { id: 'knowledge', label: `Conocimiento y RAG (${docs.length})` },
            { id: 'tools', label: 'Herramientas y Modelo' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as StudioTab)}
              className={[
                'pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer',
                activeTab === tab.id
                  ? 'border-[#0F291E] text-[#141413]'
                  : 'border-transparent text-[#575653] hover:text-[#141413]',
              ].join(' ')}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className={[
              'mx-5 mt-3 rounded-lg border px-3 py-2 text-xs flex items-center gap-2 shrink-0',
              feedback.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-red-50 border-red-200 text-red-800',
            ].join(' ')}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'identity' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#141413]">
                    Nombre público del agente
                  </label>
                  <input
                    type="text"
                    value={config.agentName}
                    onChange={e =>
                      setConfig({ ...config, agentName: e.target.value })
                    }
                    className="w-full h-9 px-3 text-xs bg-white border border-[#D5D2C8] rounded-md text-[#141413] focus:outline-none focus:border-[#0F291E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#141413]">
                    Vertical / Industria del negocio
                  </label>
                  <select
                    value={config.selectedIndustry}
                    onChange={e => {
                      const nextIndustry = e.target.value as IndustryType;
                      setConfig({ ...config, selectedIndustry: nextIndustry });
                    }}
                    className="w-full h-9 px-3 text-xs bg-white border border-[#D5D2C8] rounded-md text-[#141413] focus:outline-none focus:border-[#0F291E]"
                  >
                    {Object.values(INDUSTRY_DICTIONARY).map(ind => (
                      <option key={ind.id} value={ind.id}>
                        {ind.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#141413]">
                    Tono de comunicación
                  </label>
                  <input
                    type="text"
                    value={config.tone}
                    onChange={e => setConfig({ ...config, tone: e.target.value })}
                    className="w-full h-9 px-3 text-xs bg-white border border-[#D5D2C8] rounded-md text-[#141413] focus:outline-none focus:border-[#0F291E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#141413]">
                    Idioma principal
                  </label>
                  <input
                    type="text"
                    value={config.language}
                    onChange={e =>
                      setConfig({ ...config, language: e.target.value })
                    }
                    className="w-full h-9 px-3 text-xs bg-white border border-[#D5D2C8] rounded-md text-[#141413] focus:outline-none focus:border-[#0F291E]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#141413]">
                    Instrucciones principales del agente
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig({
                        ...config,
                        systemInstructions:
                          industryProfile.defaultSystemInstructions(businessName),
                      })
                    }
                    className="text-[11px] font-medium text-[#0F291E] hover:underline cursor-pointer"
                  >
                    Cargar plantilla de {industryProfile.shortLabel}
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={config.systemInstructions}
                  onChange={e =>
                    setConfig({ ...config, systemInstructions: e.target.value })
                  }
                  className="w-full p-3 text-xs bg-white border border-[#D5D2C8] rounded-md text-[#141413] leading-relaxed focus:outline-none focus:border-[#0F291E]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#141413]">
                  Contexto general del negocio (propuesta de valor, zonas, diferenciadores)
                </label>
                <textarea
                  rows={3}
                  value={config.overview}
                  onChange={e =>
                    setConfig({ ...config, overview: e.target.value })
                  }
                  placeholder="Ej: Sede principal, medios de pago aceptados, zonas de domicilio..."
                  className="w-full p-3 text-xs bg-white border border-[#D5D2C8] rounded-md text-[#141413] focus:outline-none focus:border-[#0F291E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E8E6DF]">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#141413]">
                    Política de devoluciones / garantía
                  </label>
                  <textarea
                    rows={2}
                    value={config.returnPolicy}
                    onChange={e =>
                      setConfig({ ...config, returnPolicy: e.target.value })
                    }
                    className="w-full p-2.5 text-xs bg-white border border-[#D5D2C8] rounded-md text-[#141413] focus:outline-none focus:border-[#0F291E]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#141413]">
                    Política de cancelación / reservas
                  </label>
                  <textarea
                    rows={2}
                    value={config.cancellationPolicy}
                    onChange={e =>
                      setConfig({
                        ...config,
                        cancellationPolicy: e.target.value,
                      })
                    }
                    className="w-full p-2.5 text-xs bg-white border border-[#D5D2C8] rounded-md text-[#141413] focus:outline-none focus:border-[#0F291E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#141413]">
                    Tiempo estimado entrega
                  </label>
                  <input
                    type="text"
                    value={config.deliveryWindow || ''}
                    onChange={e =>
                      setConfig({ ...config, deliveryWindow: e.target.value })
                    }
                    placeholder="Ej: 35 - 45 min"
                    className="w-full h-8 px-2.5 text-xs bg-white border border-[#D5D2C8] rounded-md"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#141413]">
                    Costo base domicilio (COP)
                  </label>
                  <input
                    type="number"
                    value={config.deliveryFee ?? ''}
                    onChange={e =>
                      setConfig({
                        ...config,
                        deliveryFee:
                          e.target.value === '' ? undefined : Number(e.target.value),
                      })
                    }
                    placeholder="0"
                    className="w-full h-8 px-2.5 text-xs bg-white border border-[#D5D2C8] rounded-md font-mono metric-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#141413]">
                    Regla de transferencia humana
                  </label>
                  <input
                    type="text"
                    value={config.humanHandoffTrigger}
                    onChange={e =>
                      setConfig({
                        ...config,
                        humanHandoffTrigger: e.target.value,
                      })
                    }
                    className="w-full h-8 px-2.5 text-xs bg-white border border-[#D5D2C8] rounded-md"
                  />
                </div>
              </div>
            </>
          )}

          {activeTab === 'knowledge' && (
            <>
              {/* Hybrid RAG Documents */}
              <div className="rounded-xl border border-[#E8E6DF] bg-white p-4 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#141413]">
                    Base de Conocimiento Vectorial (RAG Híbrido)
                  </h2>
                  <p className="text-xs text-[#575653] mt-0.5">
                    Cada documento se fragmenta e indexa en PostgreSQL con `pgvector` (`gemini-embedding-2`) y búsqueda léxica en español para la herramienta `search_knowledge`.
                  </p>
                </div>

                <form onSubmit={handleAddKnowledgeDoc} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_150px] gap-2.5">
                    <input
                      type="text"
                      value={docTitle}
                      onChange={e => setDocTitle(e.target.value)}
                      placeholder="Título (ej. Cobertura de domicilios y recargos)"
                      className="h-8 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413] focus:outline-none focus:bg-white focus:border-[#0F291E]"
                    />
                    <select
                      value={docType}
                      onChange={e =>
                        setDocType(e.target.value as KnowledgeSourceType)
                      }
                      className="h-8 px-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413]"
                    >
                      <option value="manual">Manual</option>
                      <option value="policy">Política</option>
                      <option value="faq">FAQ extendida</option>
                    </select>
                  </div>
                  <textarea
                    rows={4}
                    value={docContent}
                    onChange={e => setDocContent(e.target.value)}
                    placeholder="Pega aquí protocolos, zonas de cobertura, preparación previa de citas, alérgenos o garantías..."
                    className="w-full p-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413] focus:outline-none focus:bg-white focus:border-[#0F291E]"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="xs"
                    isLoading={savingDoc}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                  >
                    Indexar documento en RAG
                  </Button>
                </form>

                {docs.length > 0 ? (
                  <div className="divide-y divide-[#E8E6DF] border-t border-[#E8E6DF] pt-2">
                    {docs.map(doc => (
                      <div
                        key={doc.id}
                        className="py-2.5 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <FileText className="w-3.5 h-3.5 text-[#0F291E] shrink-0" />
                            <span className="text-xs font-medium text-[#141413] truncate">
                              {doc.title}
                            </span>
                            <span className="text-[10px] font-mono metric-mono px-1.5 py-0.5 rounded bg-[#F3F1EC] text-[#575653]">
                              {doc.chunkCount} chunks ·{' '}
                              {doc.hasVectorEmbeddings ? 'Vector+FTS' : 'FTS'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#8A8884] line-clamp-2 pl-5">
                            {doc.rawContent}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Switch
                            size="sm"
                            checked={doc.isActive}
                            onCheckedChange={async val => {
                              await toggleKnowledgeDocumentAction(doc.id, val);
                              setDocs(prev =>
                                prev.map(d =>
                                  d.id === doc.id ? { ...d, isActive: val } : d
                                )
                              );
                            }}
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteKnowledgeDocumentAction(doc.id);
                              setDocs(prev => prev.filter(d => d.id !== doc.id));
                            }}
                            className="p-1 text-[#8A8884] hover:text-red-700 cursor-pointer"
                            title="Eliminar documento"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#8A8884] pt-2 border-t border-[#E8E6DF]">
                    No has indexado documentos todavía. Agrega tu primera política o guía arriba.
                  </p>
                )}
              </div>

              {/* Quick FAQs */}
              <div className="rounded-xl border border-[#E8E6DF] bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#141413]">
                    Preguntas frecuentes directas ({config.faqs.length})
                  </h2>
                  <Button
                    variant="outline"
                    size="xs"
                    leftIcon={<Plus className="w-3 h-3" />}
                    onClick={() =>
                      setConfig({
                        ...config,
                        faqs: [...config.faqs, { question: '', answer: '' }],
                      })
                    }
                  >
                    Agregar FAQ
                  </Button>
                </div>

                {config.faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#E8E6DF] bg-[#FAF8F5] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={faq.question}
                        onChange={e => {
                          const next = [...config.faqs];
                          next[idx] = { ...faq, question: e.target.value };
                          setConfig({ ...config, faqs: next });
                        }}
                        placeholder="Pregunta del cliente"
                        className="flex-1 h-7 px-2.5 text-xs bg-white border border-[#D5D2C8] rounded"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConfig({
                            ...config,
                            faqs: config.faqs.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1 text-[#8A8884] hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={e => {
                        const next = [...config.faqs];
                        next[idx] = { ...faq, answer: e.target.value };
                        setConfig({ ...config, faqs: next });
                      }}
                      placeholder="Respuesta oficial del negocio"
                      className="w-full p-2 text-xs bg-white border border-[#D5D2C8] rounded"
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {activeTab === 'tools' && (
            <>
              <div className="rounded-xl border border-[#E8E6DF] bg-white p-4 space-y-4">
                <h2 className="text-sm font-semibold text-[#141413]">
                  Motor de Inteligencia Artificial
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#141413]">
                      Modelo Gemini
                    </label>
                    <select
                      value={config.model}
                      onChange={e =>
                        setConfig({ ...config, model: e.target.value })
                      }
                      className="w-full h-9 px-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md font-mono"
                    >
                      <option value="gemini-4-hydrogen">
                        gemini-4-hydrogen (Recomendado)
                      </option>
                      <option value="gemini-3.5-flash-lite">
                        gemini-3.5-flash-lite (Ultra económico)
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#141413]">
                      Nivel de razonamiento
                    </label>
                    <select
                      value={config.thinkingLevel}
                      onChange={e =>
                        setConfig({
                          ...config,
                          thinkingLevel: e.target.value as 'low' | 'medium' | 'high',
                        })
                      }
                      className="w-full h-9 px-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
                    >
                      <option value="low">Bajo (más rápido)</option>
                      <option value="medium">Medio (equilibrado)</option>
                      <option value="high">Alto (casos complejos)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#141413]">
                      Fuera de horario
                    </label>
                    <select
                      value={config.outOfHoursBehavior}
                      onChange={e =>
                        setConfig({
                          ...config,
                          outOfHoursBehavior: e.target.value as
                            | 'bot_responds'
                            | 'collect_info'
                            | 'silent',
                        })
                      }
                      className="w-full h-9 px-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
                    >
                      <option value="bot_responds">Responder 24/7</option>
                      <option value="collect_info">Tomar datos y avisar</option>
                      <option value="silent">Silenciar fuera de horario</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E8E6DF] bg-white p-4 space-y-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#141413]">
                    Herramientas operativas habilitadas
                  </h2>
                  <p className="text-xs text-[#575653] mt-0.5">
                    Controla qué funciones puede invocar el agente contra tu base de datos.
                  </p>
                </div>

                <div className="divide-y divide-[#E8E6DF]">
                  {TOOL_CATALOG.map(tool => {
                    const enabled = config.enabledTools.includes(tool.id);
                    return (
                      <div
                        key={tool.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-medium text-[#141413]">
                            {tool.label}{' '}
                            <span className="font-mono text-[10px] text-[#8A8884]">
                              {tool.id}
                            </span>
                          </p>
                          <p className="text-[11px] text-[#575653]">
                            {tool.description}
                          </p>
                        </div>
                        <Switch
                          size="sm"
                          checked={enabled}
                          onCheckedChange={checked => {
                            const next = checked
                              ? Array.from(new Set([...config.enabledTools, tool.id]))
                              : config.enabledTools.filter(id => id !== tool.id);
                            setConfig({ ...config, enabledTools: next });
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Right Pane: Real AIOrchestrator Simulator */}
      <aside className="flex flex-col h-full bg-white overflow-hidden">
        <header className="px-4 py-3 border-b border-[#E8E6DF] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#0F291E]" />
            <div>
              <h2 className="text-xs font-semibold text-[#141413]">
                Simulador en vivo
              </h2>
              <p className="text-[10px] font-mono metric-mono text-[#8A8884]">
                {config.model} · dryRun seguro
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="xs"
            leftIcon={<RotateCcw className="w-3 h-3" />}
            onClick={() => setSimTurns([])}
          >
            Reiniciar
          </Button>
        </header>

        {/* Quick Prompts for Selected Industry */}
        <div className="px-3.5 py-2.5 bg-[#FAF8F5] border-b border-[#E8E6DF] flex flex-wrap gap-1.5 shrink-0">
          {industryProfile.simulatorPrompts.map(prompt => (
            <button
              key={prompt.label}
              type="button"
              disabled={simLoading}
              onClick={() => handleSendSimulation(prompt.text)}
              className="px-2 py-1 rounded-md bg-white border border-[#E8E6DF] hover:border-[#0F291E] text-[11px] text-[#141413] transition-colors cursor-pointer disabled:opacity-50"
            >
              {prompt.label}
            </button>
          ))}
        </div>

        {/* Chat Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF8F5]/60">
          {simTurns.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-xs font-medium text-[#141413]">
                Prueba tu agente con el catálogo y documentos reales
              </p>
              <p className="text-[11px] text-[#575653] max-w-xs mx-auto">
                Los cambios que edites a la izquierda se prueban al instante. Los pedidos y citas en el simulador se validan sin afectar la operación en vivo.
              </p>
            </div>
          ) : (
            simTurns.map(turn => (
              <div
                key={turn.id}
                className={[
                  'flex flex-col max-w-[90%]',
                  turn.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start',
                ].join(' ')}
              >
                {turn.blockedByGuard && (
                  <span className="mb-1 inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                    <ShieldAlert className="w-3 h-3" /> Bloqueado por PromptInjectionGuard
                  </span>
                )}

                {turn.toolsExecuted && turn.toolsExecuted.length > 0 && (
                  <div className="mb-1 flex flex-wrap gap-1">
                    {turn.toolsExecuted.map((tool, i) => (
                      <span
                        key={`${tool.name}-${i}`}
                        className="inline-flex items-center gap-1 text-[10px] font-mono metric-mono px-1.5 py-0.5 rounded bg-[#EEF5F1] text-[#0F291E] border border-[#CDE2D6]"
                        title={JSON.stringify(tool.args)}
                      >
                        <Wrench className="w-2.5 h-2.5" />
                        {tool.name} ({tool.durationMs}ms)
                      </span>
                    ))}
                  </div>
                )}

                <div
                  className={[
                    'px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap',
                    turn.role === 'user'
                      ? 'bg-[#0F291E] text-white rounded-xl rounded-tr-xs'
                      : 'bg-white border border-[#E8E6DF] text-[#141413] rounded-xl rounded-tl-xs',
                  ].join(' ')}
                >
                  {turn.text}
                </div>

                {turn.role === 'assistant' && (turn.model || turn.latencyMs) && (
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono metric-mono text-[#8A8884]">
                    {turn.model && <span>{turn.model}</span>}
                    {turn.latencyMs !== undefined && (
                      <>
                        <span>·</span>
                        <span>{(turn.latencyMs / 1000).toFixed(2)}s</span>
                      </>
                    )}
                    {turn.tokens !== undefined && turn.tokens > 0 && (
                      <>
                        <span>·</span>
                        <span>{turn.tokens} tok</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {simLoading && (
            <div className="mr-auto">
              <StatusPill
                status="ai_active"
                label="Ejecutando agente y herramientas..."
                pulse
              />
            </div>
          )}
          <div ref={simEndRef} />
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            void handleSendSimulation();
          }}
          className="p-3 bg-white border-t border-[#E8E6DF] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={simInput}
            onChange={e => setSimInput(e.target.value)}
            placeholder="Escribe como un cliente real de WhatsApp..."
            className="flex-1 h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413] focus:outline-none focus:bg-white focus:border-[#0F291E]"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={simLoading}
            disabled={!simInput.trim()}
            rightIcon={<Send className="w-3.5 h-3.5" />}
          >
            Probar
          </Button>
        </form>
      </aside>
    </div>
  );
}
