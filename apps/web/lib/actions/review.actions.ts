'use server';

import { revalidatePath } from 'next/cache';
import { requireTenantContext } from '../supabase/auth-context';
import { GeminiProvider } from '@platform/ai';

export interface GoogleReview {
  id: string;
  authorName: string;
  rating: number;
  reviewText: string;
  source: 'google_maps' | 'manual';
  sentiment: 'positive' | 'neutral' | 'negative';
  aiReply: string;
  status: 'published' | 'draft' | 'pending';
  publishedReply?: string | null;
  createdAt: string;
}

export interface ReviewMetrics {
  averageRating: number;
  totalReviews: number;
  responseRate: number;
  distribution: {
    fiveStars: number;
    fourStars: number;
    threeStars: number;
    twoStars: number;
    oneStar: number;
  };
}

export async function getGoogleReviewsAction(): Promise<{
  success: boolean;
  businessName?: string;
  metrics: ReviewMetrics;
  reviews: GoogleReview[];
  error?: string;
}> {
  const emptyMetrics: ReviewMetrics = {
    averageRating: 0,
    totalReviews: 0,
    responseRate: 0,
    distribution: {
      fiveStars: 0,
      fourStars: 0,
      threeStars: 0,
      twoStars: 0,
      oneStar: 0,
    },
  };

  try {
    const ctx = await requireTenantContext();

    const { data: rows, error } = await ctx.db
      .from('reviews')
      .select('*')
      .eq('business_id', ctx.businessId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      return {
        success: false,
        businessName: ctx.businessName,
        metrics: emptyMetrics,
        reviews: [],
        error: error.message,
      };
    }

    const list = rows || [];
    if (list.length === 0) {
      return {
        success: true,
        businessName: ctx.businessName,
        metrics: emptyMetrics,
        reviews: [],
      };
    }

    const totalReviews = list.length;
    const sumRatings = list.reduce((acc, r) => acc + Number(r.rating || 5), 0);
    const publishedCount = list.filter(r => r.status === 'published').length;

    const metrics: ReviewMetrics = {
      averageRating: Number((sumRatings / totalReviews).toFixed(1)),
      totalReviews,
      responseRate: Number(((publishedCount / totalReviews) * 100).toFixed(1)),
      distribution: {
        fiveStars: list.filter(r => r.rating === 5).length,
        fourStars: list.filter(r => r.rating === 4).length,
        threeStars: list.filter(r => r.rating === 3).length,
        twoStars: list.filter(r => r.rating === 2).length,
        oneStar: list.filter(r => r.rating === 1).length,
      },
    };

    const reviews: GoogleReview[] = list.map(r => ({
      id: r.id,
      authorName: r.author_name,
      rating: r.rating,
      reviewText: r.review_text,
      source: r.source,
      sentiment: r.sentiment,
      aiReply: r.ai_draft_reply || '',
      status: r.status,
      publishedReply: r.published_reply,
      createdAt: r.created_at,
    }));

    return {
      success: true,
      businessName: ctx.businessName,
      metrics,
      reviews,
    };
  } catch (err: unknown) {
    return {
      success: false,
      metrics: emptyMetrics,
      reviews: [],
      error: err instanceof Error ? err.message : 'Error cargando reseñas',
    };
  }
}

export async function createReviewAction(input: {
  authorName: string;
  rating: number;
  reviewText: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5)));
    const sentiment =
      rating >= 4 ? 'positive' : rating === 3 ? 'neutral' : 'negative';

    if (!input.authorName.trim() || !input.reviewText.trim()) {
      return { success: false, error: 'Autor y comentario son obligatorios.' };
    }

    const { error } = await ctx.db.from('reviews').insert({
      business_id: ctx.businessId,
      source: 'manual',
      author_name: input.authorName.trim(),
      rating,
      review_text: input.reviewText.trim(),
      sentiment,
      status: 'pending',
    });

    if (error) return { success: false, error: error.message };

    revalidatePath('/business/reviews');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error registrando reseña',
    };
  }
}

export async function generateAiReviewReplyAction(input: {
  reviewId: string;
  authorName: string;
  rating: number;
  reviewText: string;
}): Promise<{ success: boolean; aiReply: string; error?: string }> {
  try {
    const ctx = await requireTenantContext();

    if (!process.env.GEMINI_API_KEY) {
      return {
        success: false,
        aiReply: '',
        error: 'GEMINI_API_KEY no configurada en el servidor.',
      };
    }

    const provider = new GeminiProvider({
      apiKey: process.env.GEMINI_API_KEY,
      defaultModel: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
    });

    const response = await provider.generate({
      model: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
      systemInstruction: `Eres el responsable de atención al cliente y reputación de "${ctx.businessName}". Redacta respuestas breves (máximo 65 palabras), cálidas, empáticas y profesionales en español para reseñas de clientes. Si la calificación es menor o igual a 3 estrellas, ofrece disculpas sinceras sin confrontar e invita a escribir por nuestro canal oficial de atención para darle seguimiento directo.`,
      messages: [
        {
          role: 'user',
          parts: [
            {
              type: 'text',
              text: `Autor: ${input.authorName}\nCalificación: ${input.rating}/5\nReseña: "${input.reviewText}"\n\nEscribe únicamente el texto de la respuesta pública:`,
            },
          ],
        },
      ],
      config: {
        thinkingLevel: 'low',
        maxOutputTokens: 8192,
      },
    });

    const reply = (response.text || '').trim();
    if (!reply) {
      return { success: false, aiReply: '', error: 'El modelo no generó respuesta.' };
    }

    await ctx.db
      .from('reviews')
      .update({
        ai_draft_reply: reply,
        status: 'draft',
        updated_at: new Date().toISOString(),
      })
      .eq('id', input.reviewId)
      .eq('business_id', ctx.businessId);

    revalidatePath('/business/reviews');
    return { success: true, aiReply: reply };
  } catch (err: unknown) {
    return {
      success: false,
      aiReply: '',
      error: err instanceof Error ? err.message : 'Error generando borrador con IA',
    };
  }
}

export async function publishReviewReplyAction(
  reviewId: string,
  replyText: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const clean = replyText.trim();
    if (!clean) {
      return { success: false, error: 'La respuesta no puede estar vacía.' };
    }

    const { error } = await ctx.db
      .from('reviews')
      .update({
        published_reply: clean,
        ai_draft_reply: clean,
        status: 'published',
        published_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', reviewId)
      .eq('business_id', ctx.businessId);

    if (error) return { success: false, error: error.message };

    revalidatePath('/business/reviews');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error guardando respuesta',
    };
  }
}
