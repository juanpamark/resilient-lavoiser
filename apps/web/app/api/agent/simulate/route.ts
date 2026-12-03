import { NextRequest, NextResponse } from 'next/server';
import { requireTenantContext } from '../../../../lib/supabase/auth-context';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { executeAgentTurn } from '../../../../lib/ai/execute-agent-turn';
import type { AgentConfig, IndustryType, Message } from '@platform/core';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface SimulateRequestBody {
  message?: string;
  userMessage?: string;
  history?: Array<{
    role: 'user' | 'assistant' | 'customer' | 'agent';
    content?: string;
    text?: string;
  }>;
  agentName?: string;
  systemInstructions?: string;
  agentConfig?: Partial<AgentConfig>;
  selectedIndustry?: IndustryType;
}

export async function POST(req: NextRequest) {
  try {
    // 1. Require authenticated tenant session (protects GEMINI_API_KEY & tenant data)
    let tenantCtx;
    try {
      tenantCtx = await requireTenantContext();
    } catch (authErr: any) {
      return NextResponse.json(
        { error: authErr?.message || 'No autorizado. Inicia sesión para usar el simulador.' },
        { status: 401 }
      );
    }

    let body: SimulateRequestBody = {};
    try {
      body = (await req.json()) as SimulateRequestBody;
    } catch {
      return NextResponse.json(
        { error: 'Cuerpo de solicitud inválido o JSON malformado.' },
        { status: 400 }
      );
    }

    const rawMessage = (body.message || body.userMessage || '').trim();
    if (!rawMessage) {
      return NextResponse.json(
        { error: 'El mensaje no puede estar vacío.' },
        { status: 400 }
      );
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error:
            'GEMINI_API_KEY no está configurada en las variables de entorno del servidor (.env.local). Configúrala para ejecutar el motor real Gemini 4 Hydrogen.',
        },
        { status: 503 }
      );
    }

    // 2. Convert client simulator history into Canonical Message[] rows
    const priorHistory: Message[] = (body.history || [])
      .map((item, index) => {
        const text = (item.content || item.text || '').trim();
        if (!text) return null;
        const role =
          item.role === 'customer' || item.role === 'user' ? 'user' : 'assistant';
        return {
          id: `sim-hist-${index}`,
          conversation_id: `sim-${tenantCtx.businessId}`,
          business_id: tenantCtx.businessId,
          role,
          content_type: 'text',
          content: text,
          created_at: new Date(Date.now() - (20 - index) * 1000).toISOString(),
        } as Message;
      })
      .filter((m): m is Message => Boolean(m));

    // 3. Execute Real AIOrchestrator + Real Supabase Catalog/RAG Reads + Safe DryRun Writes
    const adminDb = createAdminClient();
    const result = await executeAgentTurn({
      db: adminDb,
      businessId: tenantCtx.businessId,
      conversationId: `simulator-${tenantCtx.businessId}`,
      incomingText: rawMessage,
      history: priorHistory,
      dryRun: true,
      persistObservability: false,
      draftOverrides: {
        agentName: body.agentName,
        industry: body.selectedIndustry,
        systemInstructions: body.systemInstructions,
        agentConfig: body.agentConfig,
      },
    });

    const formattedTools = result.toolCallsExecuted.map(tc => {
      const argPreview = Object.keys(tc.args || {}).length > 0
        ? JSON.stringify(tc.args)
        : '';
      return `${tc.name}(${argPreview})`;
    });

    return NextResponse.json({
      reply: result.text,
      text: result.text,
      message: result.text,
      toolsUsed: formattedTools,
      toolCallsExecuted: result.toolCallsExecuted,
      usage: result.usage,
      estimatedCostUsd: result.estimatedCostUsd,
      latencyMs: result.latencyMs,
      isLiveAI: true,
      blockedByGuard: Boolean(result.blockedByGuard),
      model: result.modelUsed,
    });
  } catch (error: any) {
    console.error('[/api/agent/simulate] Error:', error);
    return NextResponse.json(
      {
        error:
          error?.message ||
          'Error ejecutando el simulador de agente con Gemini 4 Hydrogen.',
      },
      { status: 500 }
    );
  }
}
