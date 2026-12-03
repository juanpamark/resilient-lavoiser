import type { IndustryType } from '@platform/core';

export interface IndustryProfile {
  id: IndustryType;
  label: string;
  shortLabel: string;
  operationsNavLabel: string;
  catalogNavLabel: string;
  publicCatalogLabel: string;
  ordersTabLabel: string;
  appointmentsTabLabel: string;
  itemSingular: string;
  itemPlural: string;
  customerLabel: string;
  defaultCategories: string[];
  defaultTone: string;
  defaultSystemInstructions: (businessName: string) => string;
  simulatorPrompts: Array<{ label: string; text: string }>;
}

export const INDUSTRY_DICTIONARY: Record<IndustryType, IndustryProfile> = {
  food_and_beverage: {
    id: 'food_and_beverage',
    label: 'Gastronomía y Restaurantes',
    shortLabel: 'Restaurante',
    operationsNavLabel: 'Pedidos y Reservas',
    catalogNavLabel: 'Menú y Disponibilidad',
    publicCatalogLabel: 'Menú Digital',
    ordersTabLabel: 'Pedidos / Domicilios',
    appointmentsTabLabel: 'Reservas de Mesa',
    itemSingular: 'Plato',
    itemPlural: 'Platos',
    customerLabel: 'Comensal',
    defaultCategories: [
      'Platos Fuertes',
      'Entradas',
      'Bebidas',
      'Postres',
      'Combos y Para Compartir',
    ],
    defaultTone: 'Cálido, ágil, hospitalario y enfocado en cerrar pedidos o reservas',
    defaultSystemInstructions: (name: string) =>
      `Eres el anfitrión oficial de "${name}" en WhatsApp. Consulta siempre el menú en vivo con search_products antes de confirmar disponibilidad o precios, respeta los platos marcados como agotados sugiriendo alternativas reales, valida dirección y medio de pago antes de crear pedidos a domicilio con create_order, y gestiona reservas de mesa con check_availability y book_appointment.`,
    simulatorPrompts: [
      { label: 'Consultar carta hoy', text: 'Hola, ¿qué platos y bebidas tienen disponibles hoy?' },
      { label: 'Cotizar domicilio', text: 'Quiero pedir para domicilio, ¿cuánto cuesta y qué medios de pago reciben?' },
      { label: 'Reservar mesa', text: 'Hola, ¿tienen mesa disponible para 4 personas mañana a las 7:00 PM?' },
      { label: 'Hablar con asesor', text: 'Necesito hablar con una persona del restaurante por un evento especial.' },
    ],
  },
  health_and_wellness: {
    id: 'health_and_wellness',
    label: 'Salud, Clínicas y Bienestar',
    shortLabel: 'Salud y Bienestar',
    operationsNavLabel: 'Agenda y Solicitudes',
    catalogNavLabel: 'Servicios y Tarifas',
    publicCatalogLabel: 'Directorio de Servicios',
    ordersTabLabel: 'Órdenes / Paquetes',
    appointmentsTabLabel: 'Citas Agendadas',
    itemSingular: 'Servicio',
    itemPlural: 'Servicios',
    customerLabel: 'Paciente',
    defaultCategories: [
      'Valoraciones',
      'Consultas Especializadas',
      'Procedimientos',
      'Controles',
      'Paquetes',
    ],
    defaultTone: 'Empático, claro, respetuoso y confidencial',
    defaultSystemInstructions: (name: string) =>
      `Eres el asistente de atención al paciente de "${name}". Orienta con empatía sobre los servicios y tarifas usando search_products y search_knowledge, verifica disponibilidad real en agenda con check_availability y confirma citas con book_appointment. Nunca emitas diagnósticos clínicos; ante urgencias médicas indica acudir a urgencias y ejecuta transfer_to_human.`,
    simulatorPrompts: [
      { label: 'Consultar valoración', text: 'Hola, ¿qué costo tiene la consulta de valoración inicial?' },
      { label: 'Disponibilidad cita', text: '¿Tienen disponibilidad para cita mañana en la mañana?' },
      { label: 'Preparación previa', text: '¿Qué recomendaciones o preparación debo tener antes de asistir?' },
      { label: 'Derivar a recepción', text: 'Necesito comunicarme con recepción para reprogramar mi procedimiento.' },
    ],
  },
  retail_and_ecommerce: {
    id: 'retail_and_ecommerce',
    label: 'Retail y Comercio Electrónico',
    shortLabel: 'Retail / Tienda',
    operationsNavLabel: 'Pedidos y Despachos',
    catalogNavLabel: 'Catálogo e Inventario',
    publicCatalogLabel: 'Catálogo en Línea',
    ordersTabLabel: 'Pedidos de Clientes',
    appointmentsTabLabel: 'Citas en Tienda',
    itemSingular: 'Producto',
    itemPlural: 'Productos',
    customerLabel: 'Comprador',
    defaultCategories: [
      'Destacados',
      'Nuevos Ingresos',
      'Línea Principal',
      'Accesorios',
      'Ofertas',
    ],
    defaultTone: 'Asesor comercial ágil, transparente y resolutivo',
    defaultSystemInstructions: (name: string) =>
      `Eres el asesor comercial oficial de "${name}" en WhatsApp. Verifica siempre productos, precios y existencias reales con search_products y get_product_details, responde sobre envíos y garantías con search_knowledge, calcula totales exactos con calculate_order y registra compras confirmadas con create_order.`,
    simulatorPrompts: [
      { label: 'Buscar productos', text: 'Hola, ¿qué productos tienen disponibles en este momento?' },
      { label: 'Tiempos de envío', text: '¿Cuánto demora el envío y qué métodos de pago manejan?' },
      { label: 'Política de cambios', text: '¿Cuál es su política de cambios y garantías?' },
      { label: 'Asesor humano', text: 'Quiero hablar con un asesor para una compra al por mayor.' },
    ],
  },
  professional_services: {
    id: 'professional_services',
    label: 'Servicios Profesionales y Consultoría',
    shortLabel: 'Servicios',
    operationsNavLabel: 'Citas y Solicitudes',
    catalogNavLabel: 'Portafolio y Planes',
    publicCatalogLabel: 'Portafolio Público',
    ordersTabLabel: 'Órdenes de Servicio',
    appointmentsTabLabel: 'Sesiones y Reuniones',
    itemSingular: 'Plan / Servicio',
    itemPlural: 'Servicios',
    customerLabel: 'Cliente',
    defaultCategories: [
      'Diagnósticos',
      'Asesorías',
      'Planes Mensuales',
      'Trámites y Gestión',
    ],
    defaultTone: 'Ejecutivo, preciso, consultivo y confiable',
    defaultSystemInstructions: (name: string) =>
      `Eres el consultor digital de "${name}". Identifica la necesidad del prospecto, consulta alcances y planes en search_products y search_knowledge, y guía la conversación hacia el agendamiento de una sesión diagnóstica mediante check_availability y book_appointment.`,
    simulatorPrompts: [
      { label: 'Conocer servicios', text: 'Hola, ¿me cuentas qué planes o servicios ofrecen?' },
      { label: 'Agendar diagnóstico', text: 'Me gustaría agendar una reunión exploratoria esta semana.' },
      { label: 'Horarios y ubicación', text: '¿Cuáles son sus horarios de atención y ubicación?' },
      { label: 'Hablar con consultor', text: 'Requiero hablar directamente con un especialista del equipo.' },
    ],
  },
  general: {
    id: 'general',
    label: 'Comercio y Servicios Generales',
    shortLabel: 'General',
    operationsNavLabel: 'Pedidos y Reservas',
    catalogNavLabel: 'Catálogo y Precios',
    publicCatalogLabel: 'Catálogo Digital',
    ordersTabLabel: 'Pedidos',
    appointmentsTabLabel: 'Reservas y Citas',
    itemSingular: 'Ítem',
    itemPlural: 'Ítems',
    customerLabel: 'Cliente',
    defaultCategories: ['Productos', 'Servicios', 'Paquetes', 'Otros'],
    defaultTone: 'Amable, claro y resolutivo',
    defaultSystemInstructions: (name: string) =>
      `Eres el asistente oficial de "${name}" en WhatsApp. Utiliza siempre las herramientas del sistema para consultar el catálogo, responder preguntas frecuentes o políticas, y registrar pedidos o citas confirmadas.`,
    simulatorPrompts: [
      { label: 'Ver catálogo', text: 'Hola, ¿qué productos o servicios tienen disponibles?' },
      { label: 'Horarios de atención', text: '¿En qué horarios atienden y dónde están ubicados?' },
      { label: 'Agendar espacio', text: '¿Tienen disponibilidad para agendar mañana?' },
      { label: 'Atención humana', text: 'Por favor comunícame con un asesor.' },
    ],
  },
};

export function getIndustryProfile(industry?: string | null): IndustryProfile {
  if (industry && industry in INDUSTRY_DICTIONARY) {
    return INDUSTRY_DICTIONARY[industry as IndustryType];
  }
  return INDUSTRY_DICTIONARY.food_and_beverage;
}
