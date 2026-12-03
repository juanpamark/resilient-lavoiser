import { z } from 'zod';
import type { ToolDefinition } from '../types/tool.interface.js';
import { asDbClient } from './_db-helpers.js';

export const SearchKnowledgeSchema = z.object({
  query: z
    .string()
    .min(2)
    .describe('Pregunta o concepto específico a buscar en manuales, políticas, cobertura, garantías o preguntas frecuentes del negocio'),
  max_results: z
    .number()
    .int()
    .min(1)
    .max(8)
    .default(5)
    .describe('Cantidad máxima de fragmentos relevantes a recuperar'),
});

export type SearchKnowledgeArgs = z.infer<typeof SearchKnowledgeSchema>;

export const searchKnowledgeTool: ToolDefinition<SearchKnowledgeArgs> = {
  name: 'search_knowledge',
  description:
    'Realiza búsqueda híbrida (semántica vectorial + texto completo en español) sobre los documentos de conocimiento, políticas detalladas, zonas de cobertura y manuales del negocio.',
  schema: SearchKnowledgeSchema,
  category: 'knowledge',
  async execute(args, context) {
    const db = asDbClient(context.dbClient);
    if (!db) {
      return {
        query: args.query,
        matches: [],
        note: 'Base de conocimiento no conectada en este entorno.',
      };
    }

    let vectorLiteral: string | null = null;
    if (typeof context.embedQuery === 'function') {
      try {
        const embedding = await context.embedQuery(args.query);
        if (Array.isArray(embedding) && embedding.length === 768) {
          vectorLiteral = `[${embedding.join(',')}]`;
        }
      } catch {
        // Degrade gracefully to Spanish full-text search when embedding API is unavailable
        vectorLiteral = null;
      }
    }

    const { data, error } = await db.rpc('match_knowledge_hybrid', {
      p_business_id: context.businessId,
      p_query_text: args.query,
      p_query_embedding: vectorLiteral,
      p_match_count: args.max_results,
    });

    if (error) {
      throw new Error(`Error consultando base de conocimiento: ${error.message}`);
    }

    const rows = Array.isArray(data) ? data : [];
    return {
      query: args.query,
      mode: vectorLiteral ? 'hybrid_vector_fts' : 'lexical_fts',
      total_matches: rows.length,
      matches: rows.map((row: any) => ({
        chunk_id: row.chunk_id,
        document_title: row.document_title,
        source_type: row.source_type,
        content: row.content,
        score: Number(Number(row.score || 0).toFixed(4)),
      })),
    };
  },
};
