'use client';

import * as React from 'react';
import { Star, Sparkles, Send, Plus, X, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/ui/status-pill';
import {
  getGoogleReviewsAction,
  createReviewAction,
  generateAiReviewReplyAction,
  publishReviewReplyAction,
  type GoogleReview,
  type ReviewMetrics,
} from '@/lib/actions/review.actions';

export default function BusinessReviewsPage() {
  const [businessName, setBusinessName] = React.useState('');
  const [reviews, setReviews] = React.useState<GoogleReview[]>([]);
  const [metrics, setMetrics] = React.useState<ReviewMetrics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [draftEdits, setDraftEdits] = React.useState<Record<string, string>>({});
  const [generatingId, setGeneratingId] = React.useState<string | null>(null);
  const [publishingId, setPublishingId] = React.useState<string | null>(null);

  // Add manual review form
  const [showAddForm, setShowAddForm] = React.useState(false);
  const [authorName, setAuthorName] = React.useState('');
  const [rating, setRating] = React.useState('5');
  const [reviewText, setReviewText] = React.useState('');
  const [creating, setCreating] = React.useState(false);

  const loadReviews = React.useCallback(async () => {
    setLoading(true);
    const res = await getGoogleReviewsAction();
    if (res.success) {
      setBusinessName(res.businessName || '');
      setMetrics(res.metrics);
      setReviews(res.reviews);
      const map: Record<string, string> = {};
      for (const r of res.reviews) {
        map[r.id] = r.publishedReply || r.aiReply || '';
      }
      setDraftEdits(map);
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const handleCreateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    const res = await createReviewAction({
      authorName,
      rating: Number(rating),
      reviewText,
    });
    if (res.success) {
      setAuthorName('');
      setRating('5');
      setReviewText('');
      setShowAddForm(false);
      await loadReviews();
    }
    setCreating(false);
  };

  const handleGenerateReply = async (review: GoogleReview) => {
    setGeneratingId(review.id);
    const res = await generateAiReviewReplyAction({
      reviewId: review.id,
      authorName: review.authorName,
      rating: review.rating,
      reviewText: review.reviewText,
    });
    if (res.success && res.aiReply) {
      setDraftEdits(prev => ({ ...prev, [review.id]: res.aiReply }));
      setReviews(prev =>
        prev.map(r =>
          r.id === review.id ? { ...r, aiReply: res.aiReply, status: 'draft' } : r
        )
      );
    }
    setGeneratingId(null);
  };

  const handlePublish = async (review: GoogleReview) => {
    const text = (draftEdits[review.id] || '').trim();
    if (!text) return;
    setPublishingId(review.id);
    const res = await publishReviewReplyAction(review.id, text);
    if (res.success) {
      await loadReviews();
    }
    setPublishingId(null);
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
            Reseñas y Reputación
          </h1>
          <p className="text-xs text-[#575653] mt-0.5">
            Gestiona reseñas de clientes de {businessName || 'tu negocio'} y redacta respuestas asistidas con Gemini 4 Hydrogen.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="w-3.5 h-3.5" />}
          onClick={() => setShowAddForm(v => !v)}
        >
          Registrar reseña
        </Button>
      </div>

      {/* Metrics Strip */}
      {metrics && (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
            <span className="text-xs text-[#575653]">Calificación promedio</span>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-2xl font-semibold metric-mono text-[#141413]">
                {metrics.totalReviews > 0 ? metrics.averageRating.toFixed(1) : '—'}
              </span>
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            </div>
          </div>

          <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
            <span className="text-xs text-[#575653]">Total de reseñas</span>
            <p className="mt-1.5 text-2xl font-semibold metric-mono text-[#141413]">
              {metrics.totalReviews}
            </p>
          </div>

          <div className="rounded-xl border border-[#E8E6DF] bg-white p-4">
            <span className="text-xs text-[#575653]">Tasa de respuesta</span>
            <p className="mt-1.5 text-2xl font-semibold metric-mono text-[#065F46]">
              {metrics.totalReviews > 0 ? `${metrics.responseRate}%` : '—'}
            </p>
          </div>
        </section>
      )}

      {/* Add Manual Review Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateReview}
          className="rounded-xl border border-[#D5D2C8] bg-white p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#141413]">
              Registrar reseña recibida (Google Maps / encuesta)
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-[#8A8884] hover:text-[#141413] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
            <input
              type="text"
              required
              value={authorName}
              onChange={e => setAuthorName(e.target.value)}
              placeholder="Nombre del cliente"
              className="h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
            />
            <select
              value={rating}
              onChange={e => setRating(e.target.value)}
              className="h-9 px-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
            >
              <option value="5">5 estrellas</option>
              <option value="4">4 estrellas</option>
              <option value="3">3 estrellas</option>
              <option value="2">2 estrellas</option>
              <option value="1">1 estrella</option>
            </select>
          </div>

          <textarea
            rows={3}
            required
            value={reviewText}
            onChange={e => setReviewText(e.target.value)}
            placeholder="Copia aquí el comentario del cliente..."
            className="w-full p-3 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md"
          />

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAddForm(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={creating}>
              Guardar reseña
            </Button>
          </div>
        </form>
      )}

      {/* Reviews List */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2].map(i => (
            <div key={i} className="h-36 rounded-xl bg-white border border-[#E8E6DF]" />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-xl border border-[#E8E6DF] bg-white py-14 px-6 text-center space-y-3">
          <Star className="w-8 h-8 text-[#8A8884] mx-auto" />
          <div>
            <h2 className="text-sm font-semibold text-[#141413]">
              Sin reseñas registradas en este negocio
            </h2>
            <p className="text-xs text-[#575653] mt-1 max-w-md mx-auto">
              Registra una reseña de Google Maps o de tus clientes para generar borradores empáticos con Gemini 4 Hydrogen y llevar historial real en Supabase.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowAddForm(true)}>
            Registrar primera reseña
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map(review => (
            <article
              key={review.id}
              className="rounded-xl border border-[#E8E6DF] bg-white p-5 space-y-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#141413]">
                      {review.authorName}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={[
                            'w-3.5 h-3.5',
                            i < review.rating
                              ? 'text-amber-500 fill-amber-500'
                              : 'text-[#E8E6DF]',
                          ].join(' ')}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-[11px] text-[#8A8884] mt-0.5">
                    {new Date(review.createdAt).toLocaleDateString('es-CO', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>

                <StatusPill
                  status={
                    review.status === 'published'
                      ? 'ai_active'
                      : review.status === 'draft'
                        ? 'neutral'
                        : 'human_handoff'
                  }
                  label={
                    review.status === 'published'
                      ? 'Respondida'
                      : review.status === 'draft'
                        ? 'Borrador IA'
                        : 'Pendiente'
                  }
                />
              </div>

              <p className="text-xs text-[#141413] leading-relaxed">
                {review.reviewText}
              </p>

              <div className="pt-3 border-t border-[#E8E6DF] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#575653]">
                    Respuesta oficial
                  </span>
                  <Button
                    variant="outline"
                    size="xs"
                    isLoading={generatingId === review.id}
                    leftIcon={<Sparkles className="w-3 h-3" />}
                    onClick={() => handleGenerateReply(review)}
                  >
                    Generar borrador con IA
                  </Button>
                </div>

                <textarea
                  rows={3}
                  value={draftEdits[review.id] || ''}
                  onChange={e =>
                    setDraftEdits(prev => ({
                      ...prev,
                      [review.id]: e.target.value,
                    }))
                  }
                  placeholder="Genera una propuesta con IA o redacta tu respuesta..."
                  className="w-full p-2.5 text-xs bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413] focus:bg-white focus:border-[#0F291E] focus:outline-none"
                />

                <div className="flex items-center justify-between">
                  {review.status === 'published' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#065F46]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Guardada como publicada
                    </span>
                  ) : (
                    <span />
                  )}
                  <Button
                    variant="primary"
                    size="xs"
                    isLoading={publishingId === review.id}
                    disabled={!(draftEdits[review.id] || '').trim()}
                    leftIcon={<Send className="w-3 h-3" />}
                    onClick={() => handlePublish(review)}
                  >
                    Guardar respuesta final
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
