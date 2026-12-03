import { describe, it, expect, vi } from 'vitest';
import { calculateOrderTool, createOrderTool } from '../definitions/order.tools.js';
import { searchProductsTool } from '../definitions/catalog.tools.js';
import { transferToHumanTool } from '../definitions/handoff.tool.js';
import { searchKnowledgeTool } from '../definitions/knowledge.tool.js';
import type { ToolExecutionContext } from '../types/tool.interface.js';

function createMockCatalogDb(products: Array<{ id: string; name: string; price: number; is_available: boolean; category?: string; description?: string }>) {
  return {
    from: vi.fn((table: string) => {
      if (table === 'products') {
        const chain: any = {
          select: () => chain,
          eq: () => chain,
          order: () => chain,
          limit: async () => ({ data: products, error: null }),
          then: (resolve: any) => resolve({ data: products, error: null }),
        };
        return chain;
      }
      if (table === 'customers') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { id: '11111111-1111-4111-8111-111111111111' },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'orders') {
        return {
          insert: (payload: any) => ({
            select: () => ({
              single: async () => ({
                data: {
                  id: '22222222-2222-4222-8222-222222222222',
                  status: payload.status,
                  created_at: new Date().toISOString(),
                },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'order_items') {
        return {
          insert: async () => ({ error: null }),
        };
      }
      return {};
    }),
    rpc: vi.fn(async () => ({
      data: [
        {
          chunk_id: '33333333-3333-4333-8333-333333333333',
          document_title: 'Cobertura Domicilios',
          source_type: 'policy',
          content: 'Entregamos en Chapinero, Usaquén y Zona T en 35 minutos.',
          score: 0.0325,
        },
      ],
      error: null,
    })),
  };
}

describe('Business Logic & Supabase-Backed Tools', () => {
  const context: ToolExecutionContext = {
    businessId: 'bus-rest-01',
    conversationId: 'conv-999',
  };

  it('calculate_order should accurately calculate subtotals, tax and totals in standalone mode', async () => {
    const args = {
      items: [
        { product_name: 'Hamburguesa Doble', quantity: 2, unit_price: 35000 },
        { product_name: 'Papas Rústicas', quantity: 1, unit_price: 10000 },
      ],
      delivery_fee: 5000,
      tax_rate: 0.19,
    };

    const result = await calculateOrderTool.execute(args, context);

    expect(result.success).toBe(true);
    expect(result.subtotal).toBe(80000);
    expect(result.tax).toBe(15200);
    expect(result.delivery_fee).toBe(5000);
    expect(result.total).toBe(100200);
  });

  it('create_order should enforce authoritative DB prices and defeat prompt price tampering', async () => {
    const mockDb = createMockCatalogDb([
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        name: 'Bife de Chorizo 400g',
        price: 68000,
        is_available: true,
        category: 'Cortes',
      },
    ]);

    // Attacker/hallucinating prompt tries to pass unit_price = 100 instead of 68000
    const result: any = await createOrderTool.execute(
      {
        items: [{ product_name: 'Bife de Chorizo 400g', quantity: 2, unit_price: 100 }],
        delivery_address: 'Calle 93 # 12-40 Oficina 502',
        contact_phone: '+573001112233',
        payment_method: 'transferencia',
        delivery_fee: 6000,
      },
      {
        businessId: '00000000-0000-0000-0000-000000000001',
        conversationId: '44444444-4444-4444-8444-444444444444',
        dbClient: mockDb,
      }
    );

    expect(result.success).toBe(true);
    expect(result.items[0].unit_price).toBe(68000);
    expect(result.items[0].price_adjusted).toBe(true);
    expect(result.summary.subtotal).toBe(136000);
    expect(result.summary.total).toBe(142000);
    expect(result.order_id).toBe('22222222-2222-4222-8222-222222222222');
  });

  it('create_order and search_products should reject sold-out (86d) items cleanly', async () => {
    const mockDb = createMockCatalogDb([
      {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        name: 'Salmón al Grill',
        price: 54000,
        is_available: false,
        category: 'Pescados',
      },
    ]);

    const searchRes: any = await searchProductsTool.execute(
      { query: 'salmon', only_available: true },
      { businessId: 'bus-1', conversationId: 'conv-1', dbClient: mockDb }
    );
    expect(searchRes.products).toHaveLength(0);
    expect(searchRes.sold_out_matches).toHaveLength(1);
    expect(searchRes.sold_out_matches[0].name).toBe('Salmón al Grill');

    const orderRes: any = await createOrderTool.execute(
      {
        items: [{ product_name: 'Salmon al Grill', quantity: 1 }],
        delivery_address: 'Carrera 15 # 85-10',
        contact_phone: '+573109998877',
        payment_method: 'efectivo',
        delivery_fee: 0,
      },
      { businessId: 'bus-1', conversationId: 'conv-1', dbClient: mockDb }
    );

    expect(orderRes.success).toBe(false);
    expect(orderRes.error).toBe('PRODUCT_UNAVAILABLE');
  });

  it('search_knowledge should execute hybrid vector + FTS RPC', async () => {
    const mockDb = createMockCatalogDb([]);
    const fakeEmbedder = vi.fn(async () => new Array(768).fill(0.01));

    const res: any = await searchKnowledgeTool.execute(
      { query: 'zonas de cobertura domicilio', max_results: 3 },
      {
        businessId: '00000000-0000-0000-0000-000000000001',
        conversationId: 'conv-1',
        dbClient: mockDb,
        embedQuery: fakeEmbedder,
      }
    );

    expect(fakeEmbedder).toHaveBeenCalledOnce();
    expect(res.mode).toBe('hybrid_vector_fts');
    expect(res.matches).toHaveLength(1);
    expect(res.matches[0].document_title).toBe('Cobertura Domicilios');
  });

  it('transfer_to_human should flag conversation for human intervention', async () => {
    const args = {
      reason: 'El cliente solicita hablar con el encargado.',
      urgency: 'high' as const,
      summary_for_agent: 'Cliente solicita soporte humano directo.',
    };

    const result = await transferToHumanTool.execute(args, context);

    expect(result.transferred).toBe(true);
    expect(result.status).toBe('waiting_for_human');
    expect(result.urgency).toBe('high');
    expect(result.conversation_id).toBe('conv-999');
  });
});
