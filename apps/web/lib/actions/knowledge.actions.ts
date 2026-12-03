'use server';

import { revalidatePath } from 'next/cache';
import { requireTenantContext } from '../supabase/auth-context';
import { GeminiProvider } from '@platform/ai';

export type KnowledgeSourceType = 'manual' | 'faq' | 'policy' | 'catalog_sync' | 'file';

export interface KnowledgeDocumentSummary {
  id: string;
  title: string;
  sourceType: KnowledgeSourceType;
  rawContent: string;
  isActive: boolean;
  chunkCount: number;
  hasVectorEmbeddings: boolean;
  updatedAt: string;
}

function splitIntoOverlappingChunks(
  text: string,
  maxChars = 750,
  overlapChars = 120
): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const paragraphs = normalized.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    if ((current + '\n\n' + trimmed).trim().length <= maxChars) {
      current = current ? `${current}\n\n${trimmed}` : trimmed;
    } else {
      if (current) {
        chunks.push(current);
        const tail = current.slice(-overlapChars);
        current = `${tail}\n${trimmed}`.slice(0, maxChars * 2);
      } else {
        current = trimmed;
      }

      while (current.length > maxChars) {
        chunks.push(current.slice(0, maxChars));
        current = current.slice(maxChars - overlapChars);
      }
    }
  }

  if (current.trim().length > 0) {
    chunks.push(current.trim());
  }

  return chunks;
}

export async function getKnowledgeDocumentsAction(): Promise<{
  success: boolean;
  data?: KnowledgeDocumentSummary[];
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();

    const { data: docs, error } = await ctx.db
      .from('knowledge_documents')
      .select('id, title, source_type, raw_content, is_active, metadata, updated_at')
      .eq('business_id', ctx.businessId)
      .order('updated_at', { ascending: false });

    if (error) {
      return { success: false, error: error.message };
    }

    const docIds = (docs || []).map(d => d.id);
    const chunkStats: Record<string, { count: number; embedded: boolean }> = {};

    if (docIds.length > 0) {
      const { data: chunks } = await ctx.db
        .from('knowledge_chunks')
        .select('document_id, embedding')
        .eq('business_id', ctx.businessId)
        .in('document_id', docIds);

      for (const ch of chunks || []) {
        const entry = chunkStats[ch.document_id] || { count: 0, embedded: false };
        entry.count += 1;
        if (ch.embedding) entry.embedded = true;
        chunkStats[ch.document_id] = entry;
      }
    }

    const formatted: KnowledgeDocumentSummary[] = (docs || []).map(d => ({
      id: d.id,
      title: d.title,
      sourceType: (d.source_type as KnowledgeSourceType) || 'manual',
      rawContent: d.raw_content,
      isActive: Boolean(d.is_active),
      chunkCount: chunkStats[d.id]?.count ?? 0,
      hasVectorEmbeddings: chunkStats[d.id]?.embedded ?? false,
      updatedAt: d.updated_at,
    }));

    return { success: true, data: formatted };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error consultando base de conocimiento',
    };
  }
}

export async function saveKnowledgeDocumentAction(input: {
  id?: string;
  title: string;
  sourceType?: KnowledgeSourceType;
  rawContent: string;
}): Promise<{
  success: boolean;
  documentId?: string;
  chunksCreated?: number;
  vectorized?: boolean;
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();
    const title = input.title?.trim();
    const rawContent = input.rawContent?.trim();

    if (!title || title.length < 2) {
      return { success: false, error: 'El título del documento es obligatorio.' };
    }
    if (!rawContent || rawContent.length < 15) {
      return {
        success: false,
        error: 'El contenido debe tener al menos 15 caracteres para ser indexado.',
      };
    }

    let documentId = input.id;
    const sourceType: KnowledgeSourceType = input.sourceType || 'manual';

    if (documentId) {
      const { error: updErr } = await ctx.db
        .from('knowledge_documents')
        .update({
          title,
          source_type: sourceType,
          raw_content: rawContent,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', documentId)
        .eq('business_id', ctx.businessId);

      if (updErr) return { success: false, error: updErr.message };

      await ctx.db
        .from('knowledge_chunks')
        .delete()
        .eq('document_id', documentId)
        .eq('business_id', ctx.businessId);
    } else {
      const { data: created, error: insErr } = await ctx.db
        .from('knowledge_documents')
        .insert({
          business_id: ctx.businessId,
          title,
          source_type: sourceType,
          raw_content: rawContent,
          is_active: true,
        })
        .select('id')
        .single();

      if (insErr || !created?.id) {
        return { success: false, error: insErr?.message || 'Error creando documento.' };
      }
      documentId = created.id;
    }

    const chunks = splitIntoOverlappingChunks(rawContent);
    const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);
    const gemini = hasGeminiKey ? new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY }) : null;
    let vectorized = false;

    const chunkPayloads = [];
    for (let idx = 0; idx < chunks.length; idx++) {
      const chunkText = chunks[idx]!;
      let vectorStr: string | null = null;

      if (gemini) {
        try {
          const emb = await gemini.embedDocument(title, chunkText);
          if (emb.length === 768) {
            vectorStr = `[${emb.join(',')}]`;
            vectorized = true;
          }
        } catch {
          vectorStr = null;
        }
      }

      chunkPayloads.push({
        document_id: documentId,
        business_id: ctx.businessId,
        chunk_index: idx,
        content: chunkText,
        embedding: vectorStr,
        metadata: { title, source_type: sourceType },
      });
    }

    if (chunkPayloads.length > 0) {
      const { error: chunkErr } = await ctx.db.from('knowledge_chunks').insert(chunkPayloads);
      if (chunkErr) {
        return { success: false, error: chunkErr.message };
      }
    }

    revalidatePath('/business/agent');
    revalidatePath('/business/dashboard');
    return {
      success: true,
      documentId,
      chunksCreated: chunkPayloads.length,
      vectorized,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error guardando documento RAG',
    };
  }
}

export async function toggleKnowledgeDocumentAction(
  documentId: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const { error } = await ctx.db
      .from('knowledge_documents')
      .update({ is_active: isActive })
      .eq('id', documentId)
      .eq('business_id', ctx.businessId);

    if (error) return { success: false, error: error.message };
    revalidatePath('/business/agent');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error actualizando estado del documento',
    };
  }
}

export async function deleteKnowledgeDocumentAction(
  documentId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const { error } = await ctx.db
      .from('knowledge_documents')
      .delete()
      .eq('id', documentId)
      .eq('business_id', ctx.businessId);

    if (error) return { success: false, error: error.message };
    revalidatePath('/business/agent');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error eliminando documento',
    };
  }
}
