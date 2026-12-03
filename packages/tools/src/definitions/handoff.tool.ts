import { z } from 'zod';
import type { ToolDefinition } from '../types/tool.interface.js';
import { asDbClient, isValidUuid } from './_db-helpers.js';

export const TransferToHumanSchema = z.object({
  reason: z.string().describe('Motivo claro por el cual se requiere la intervención humana'),
  urgency: z.enum(['low', 'medium', 'high']).default('medium').describe('Nivel de urgencia del caso'),
  summary_for_agent: z
    .string()
    .describe('Resumen breve de la conversación para que el asesor humano entre en contexto de inmediato'),
});

export type TransferToHumanArgs = z.infer<typeof TransferToHumanSchema>;

export const transferToHumanTool: ToolDefinition<TransferToHumanArgs> = {
  name: 'transfer_to_human',
  description:
    'Transfiere la conversación en tiempo real a un asesor humano cuando el cliente lo solicita expresamente, envía un comprobante que requiere validación manual o presenta un reclamo complejo.',
  schema: TransferToHumanSchema,
  category: 'support',
  async execute(args, context) {
    const db = asDbClient(context.dbClient);

    if (db && !context.dryRun && isValidUuid(context.conversationId)) {
      const { data: existingConv } = await db
        .from('conversations')
        .select('metadata')
        .eq('business_id', context.businessId)
        .eq('id', context.conversationId)
        .maybeSingle();

      const currentMetadata =
        existingConv?.metadata && typeof existingConv.metadata === 'object'
          ? existingConv.metadata
          : {};

      const { error } = await db
        .from('conversations')
        .update({
          status: 'waiting_for_human',
          last_message_at: new Date().toISOString(),
          metadata: {
            ...currentMetadata,
            handoff_reason: args.reason,
            handoff_urgency: args.urgency,
            handoff_summary: args.summary_for_agent,
            handoff_requested_at: new Date().toISOString(),
          },
        })
        .eq('business_id', context.businessId)
        .eq('id', context.conversationId);

      if (error) {
        throw new Error(`Error transfiriendo conversación a humano: ${error.message}`);
      }
    }

    return {
      transferred: true,
      simulated: Boolean(context.dryRun),
      status: 'waiting_for_human',
      conversation_id: context.conversationId,
      business_id: context.businessId,
      reason: args.reason,
      urgency: args.urgency,
      handoff_message:
        'He derivado tu conversación a una persona de nuestro equipo. En breve te atenderá por este mismo chat.',
    };
  },
};
