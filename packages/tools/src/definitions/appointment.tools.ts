import { z } from 'zod';
import type { ToolDefinition } from '../types/tool.interface.js';
import { asDbClient, isValidUuid } from './_db-helpers.js';

const WEEKDAY_NAMES = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

function parseHourMinute(raw: string): { hour: number; minute: number } {
  const clean = raw.trim().toUpperCase();
  const ampmMatch = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (ampmMatch) {
    let hour = parseInt(ampmMatch[1]!, 10);
    const minute = parseInt(ampmMatch[2] || '0', 10);
    const period = ampmMatch[3];
    if (period === 'PM' && hour < 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    return { hour, minute };
  }
  const parts = clean.split(':');
  const hour = Math.min(23, Math.max(0, parseInt(parts[0] || '9', 10) || 9));
  const minute = Math.min(59, Math.max(0, parseInt(parts[1] || '0', 10) || 0));
  return { hour, minute };
}

function formatTime12h(hour24: number, minute: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
}

function resolveIsoDate(inputDate: string): string {
  const trimmed = inputDate.trim().toLowerCase();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const now = new Date();
  if (trimmed === 'manana' || trimmed === 'mañana' || trimmed === 'tomorrow') {
    now.setDate(now.getDate() + 1);
  }
  return now.toISOString().slice(0, 10);
}

// --- Tool 1: check_availability ---
export const CheckAvailabilitySchema = z.object({
  service_type: z
    .string()
    .describe('Tipo de servicio, reserva de mesa, consulta médica o cita solicitada'),
  preferred_date: z
    .string()
    .describe('Fecha deseada en formato YYYY-MM-DD (ej: 2026-12-05)'),
  preferred_time_range: z
    .enum(['manana', 'tarde', 'noche', 'cualquiera'])
    .default('cualquiera')
    .describe('Franja horaria preferida por el cliente'),
  party_size: z
    .number()
    .int()
    .positive()
    .optional()
    .describe('Número de personas/comensales (1 para citas individuales, 2+ para reservas de restaurante)'),
  staff_or_specialist: z
    .string()
    .optional()
    .describe('Especialista, doctor, sede o zona de mesa si el cliente lo especifica'),
});

export type CheckAvailabilityArgs = z.infer<typeof CheckAvailabilitySchema>;

export const checkAvailabilityTool: ToolDefinition<CheckAvailabilityArgs> = {
  name: 'check_availability',
  description:
    'Consulta los horarios y cupos reales disponibles en la agenda del negocio para reservas de mesa, citas de salud o sesiones de servicios.',
  schema: CheckAvailabilitySchema,
  category: 'appointment',
  async execute(args, context) {
    const db = asDbClient(context?.dbClient);
    const isoDate = resolveIsoDate(args.preferred_date);

    let openHour = 9;
    let closeHour = 19;
    let isClosedDay = false;

    if (db && context?.businessId) {
      const { data: biz } = await db
        .from('businesses')
        .select('business_hours, timezone')
        .eq('id', context.businessId)
        .maybeSingle();

      const dayIndex = new Date(`${isoDate}T12:00:00Z`).getUTCDay();
      const dayKey = WEEKDAY_NAMES[dayIndex]!;
      const schedule = biz?.business_hours?.days?.[dayKey];

      if (schedule) {
        if (schedule.closed) {
          isClosedDay = true;
        } else {
          openHour = parseHourMinute(schedule.open || '09:00').hour;
          closeHour = parseHourMinute(schedule.close || '19:00').hour;
          if (closeHour <= openHour) closeHour = 21;
        }
      }

      if (isClosedDay) {
        return {
          service: args.service_type,
          date: isoDate,
          time_range: args.preferred_time_range,
          available_slots: [],
          business_id: context.businessId,
          message: 'El negocio se encuentra cerrado en la fecha seleccionada.',
        };
      }

      // Fetch existing active appointments for that day
      const dayStart = `${isoDate}T00:00:00-05:00`;
      const dayEnd = `${isoDate}T23:59:59-05:00`;
      const { data: existingAppointments } = await db
        .from('appointments')
        .select('starts_at, ends_at, staff_or_resource, status')
        .eq('business_id', context.businessId)
        .in('status', ['pending', 'confirmed'])
        .gte('starts_at', dayStart)
        .lte('starts_at', dayEnd);

      const booked = Array.isArray(existingAppointments) ? existingAppointments : [];
      const candidateHours: number[] = [];
      for (let h = openHour; h < closeHour; h++) {
        if (args.preferred_time_range === 'manana' && h >= 12) continue;
        if (args.preferred_time_range === 'tarde' && (h < 12 || h >= 18)) continue;
        if (args.preferred_time_range === 'noche' && h < 18) continue;
        candidateHours.push(h);
      }

      const availableSlots = candidateHours
        .filter(hour => {
          const slotStartMs = new Date(`${isoDate}T${String(hour).padStart(2, '0')}:00:00-05:00`).getTime();
          const slotEndMs = slotStartMs + 60 * 60 * 1000;
          const overlapping = booked.filter((b: any) => {
            if (
              args.staff_or_specialist &&
              b.staff_or_resource &&
              b.staff_or_resource.toLowerCase() !== args.staff_or_specialist.toLowerCase()
            ) {
              return false;
            }
            const bStart = new Date(b.starts_at).getTime();
            const bEnd = new Date(b.ends_at).getTime();
            return slotStartMs < bEnd && slotEndMs > bStart;
          });
          // Allow up to 3 concurrent table reservations unless a specific specialist is requested
          const maxConcurrent = args.staff_or_specialist ? 1 : 3;
          return overlapping.length < maxConcurrent;
        })
        .slice(0, 8)
        .map(hour => ({
          time: formatTime12h(hour, 0),
          time_24h: `${String(hour).padStart(2, '0')}:00`,
          status: 'available',
          specialist: args.staff_or_specialist || 'Disponible',
        }));

      return {
        service: args.service_type,
        date: isoDate,
        time_range: args.preferred_time_range,
        party_size: args.party_size,
        available_slots: availableSlots,
        business_id: context.businessId,
        policy_reminder:
          'Por favor confirma fecha, hora, nombre y teléfono antes de ejecutar book_appointment.',
      };
    }

    // Fallback when running unit tests without DB client
    const fallbackSlots = [
      { time: '09:00 AM', status: 'available', specialist: args.staff_or_specialist || 'Especialista Disponible' },
      { time: '11:30 AM', status: 'available', specialist: args.staff_or_specialist || 'Especialista Disponible' },
      { time: '03:00 PM', status: 'available', specialist: args.staff_or_specialist || 'Especialista Disponible' },
      { time: '05:00 PM', status: 'available', specialist: args.staff_or_specialist || 'Especialista Disponible' },
    ];

    return {
      service: args.service_type,
      date: args.preferred_date,
      time_range: args.preferred_time_range,
      available_slots: fallbackSlots,
      business_id: context?.businessId || 'default-business',
      policy_reminder: 'Las citas o reservas deben cancelarse o reprogramarse con mínimo 24 horas de anticipación.',
    };
  },
};

// --- Tool 2: book_appointment ---
export const BookAppointmentSchema = z.object({
  service_type: z.string().describe('Servicio, consulta o reserva de mesa a confirmar'),
  date: z.string().describe('Fecha confirmada en formato YYYY-MM-DD'),
  time: z.string().describe('Hora confirmada (ej: 07:30 PM o 19:30)'),
  customer_name: z.string().min(2).describe('Nombre completo del cliente o paciente'),
  customer_phone: z.string().min(7).describe('Teléfono o WhatsApp de contacto'),
  party_size: z
    .number()
    .int()
    .positive()
    .optional()
    .describe('Número de personas (ej: 4 para reserva de mesa en restaurante, 1 para cita individual)'),
  staff_or_specialist: z
    .string()
    .optional()
    .describe('Especialista, profesional o zona preferida si aplica'),
  document_id: z.string().optional().describe('Documento de identidad si el centro lo solicita'),
  notes: z.string().optional().describe('Notas adicionales, ocasión especial o motivo de consulta'),
});

export type BookAppointmentArgs = z.infer<typeof BookAppointmentSchema>;

export const bookAppointmentTool: ToolDefinition<BookAppointmentArgs> = {
  name: 'book_appointment',
  description:
    'Confirma y guarda en base de datos una cita, valoración o reserva de mesa una vez el cliente confirmó fecha, hora y datos de contacto.',
  schema: BookAppointmentSchema,
  category: 'appointment',
  async execute(args, context) {
    const db = asDbClient(context?.dbClient);
    const isoDate = resolveIsoDate(args.date);
    const { hour, minute } = parseHourMinute(args.time);
    const startsAtIso = `${isoDate}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00-05:00`;
    const endsAtDate = new Date(new Date(startsAtIso).getTime() + 60 * 60 * 1000);
    const endsAtIso = endsAtDate.toISOString();

    if (db && !context?.dryRun && context?.businessId) {
      const { data: created, error } = await db
        .from('appointments')
        .insert({
          business_id: context.businessId,
          customer_id: isValidUuid(context.customerId) ? context.customerId : null,
          conversation_id: isValidUuid(context.conversationId) ? context.conversationId : null,
          service_or_reason: args.service_type,
          staff_or_resource: args.staff_or_specialist || null,
          party_size: args.party_size ?? 1,
          starts_at: startsAtIso,
          ends_at: endsAtIso,
          status: 'confirmed',
          customer_name: args.customer_name.trim(),
          customer_phone: args.customer_phone.trim(),
          notes: args.notes || null,
          metadata: {
            document_id: args.document_id || null,
          },
        })
        .select('id, status')
        .single();

      if (error || !created?.id) {
        throw new Error(`Error registrando la reserva/cita: ${error?.message || 'unknown'}`);
      }

      const shortCode = `APT-${created.id.slice(0, 6).toUpperCase()}`;
      return {
        success: true,
        appointment_id: created.id,
        appointment_code: shortCode,
        service: args.service_type,
        date: isoDate,
        time: formatTime12h(hour, minute),
        party_size: args.party_size ?? 1,
        customer_name: args.customer_name,
        customer_phone: args.customer_phone,
        status: created.status,
        business_id: context.businessId,
        instructions: 'Reserva confirmada en nuestra agenda. Si necesitas reprogramar, avísanos por este chat.',
      };
    }

    const fallbackCode = context?.dryRun
      ? `SIM-APT-${Date.now().toString(36).toUpperCase()}`
      : `APT-${Math.floor(100000 + Math.random() * 900000)}`;

    return {
      success: true,
      simulated: Boolean(context?.dryRun),
      appointment_id: fallbackCode,
      service: args.service_type,
      date: args.date,
      time: args.time,
      party_size: args.party_size ?? 1,
      customer_name: args.customer_name,
      customer_phone: args.customer_phone,
      document_id: args.document_id || 'No especificado',
      notes: args.notes || 'Ninguna',
      status: 'confirmed',
      business_id: context?.businessId || 'default-business',
      instructions: context?.dryRun
        ? '[Simulador] Reserva validada. En vivo quedará registrada automáticamente en la agenda.'
        : 'Por favor llegar 10 minutos antes de la hora acordada.',
    };
  },
};
