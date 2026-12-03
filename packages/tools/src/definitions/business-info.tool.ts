import { z } from 'zod';
import type { ToolDefinition } from '../types/tool.interface.js';
import { asDbClient } from './_db-helpers.js';

export const GetBusinessInfoSchema = z.object({
  include_hours: z.boolean().default(true).describe('Incluir horarios de atención en la respuesta'),
  include_policies: z.boolean().default(true).describe('Incluir políticas de entrega, cancelación y servicio'),
});

export type GetBusinessInfoArgs = z.infer<typeof GetBusinessInfoSchema>;

export const getBusinessInfoTool: ToolDefinition<GetBusinessInfoArgs> = {
  name: 'get_business_information',
  description:
    'Obtiene la información oficial actualizada del negocio: descripción, dirección, ciudad, horarios de atención y políticas operativas.',
  schema: GetBusinessInfoSchema,
  category: 'business',
  async execute(args, context) {
    const db = asDbClient(context.dbClient);

    if (db) {
      const { data: business, error } = await db
        .from('businesses')
        .select('id, name, slug, industry, description, status, timezone, business_hours, location')
        .eq('id', context.businessId)
        .maybeSingle();

      if (error) {
        throw new Error(`Error consultando datos del negocio: ${error.message}`);
      }

      let policies: Record<string, unknown> | null = null;
      let overview: string | null = null;

      if (args.include_policies) {
        const { data: activeAgent } = await db
          .from('agents')
          .select('id')
          .eq('business_id', context.businessId)
          .eq('status', 'active')
          .limit(1)
          .maybeSingle();

        if (activeAgent?.id) {
          const { data: cfg } = await db
            .from('agent_configs')
            .select('policies, business_context')
            .eq('agent_id', activeAgent.id)
            .eq('is_active', true)
            .maybeSingle();
          policies = cfg?.policies || null;
          overview = cfg?.business_context?.overview || null;
        }
      }

      return {
        business_id: context.businessId,
        name: business?.name || null,
        industry: business?.industry || null,
        description: business?.description || overview || null,
        status: business?.status || 'active',
        timezone: business?.timezone || 'America/Bogota',
        location: business?.location || null,
        ...(args.include_hours ? { business_hours: business?.business_hours || null } : {}),
        ...(args.include_policies ? { policies } : {}),
      };
    }

    return {
      business_id: context.businessId,
      status: 'active',
      details: 'Información general recuperada.',
      include_hours: args.include_hours,
      include_policies: args.include_policies,
    };
  },
};
