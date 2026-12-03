/**
 * Meta WhatsApp Cloud API v21.0 Webhook, Multimodal Media, and Coexistence Type Definitions
 */

export interface WhatsAppMetadata {
  display_phone_number: string;
  phone_number_id: string;
}

export interface WhatsAppProfile {
  name: string;
}

export interface WhatsAppContact {
  profile: WhatsAppProfile;
  wa_id: string; // Customer's phone number without + or special chars
}

export interface WhatsAppTextMessage {
  body: string;
}

export interface WhatsAppMediaObject {
  id: string;
  mime_type?: string;
  sha256?: string;
  caption?: string;
  filename?: string;
  voice?: boolean;
}

export interface WhatsAppInteractiveReply {
  id: string;
  title: string;
  description?: string;
}

export interface WhatsAppInteractiveResponse {
  type: 'button_reply' | 'list_reply';
  button_reply?: WhatsAppInteractiveReply;
  list_reply?: WhatsAppInteractiveReply;
}

export interface WhatsAppIncomingMessage {
  from: string; // Customer phone number
  id: string; // e.g. "wamid.HBgM..."
  timestamp: string;
  type: 'text' | 'interactive' | 'button' | 'image' | 'audio' | 'document' | 'unsupported';
  text?: WhatsAppTextMessage;
  interactive?: WhatsAppInteractiveResponse;
  button?: { text?: string; payload?: string };
  image?: WhatsAppMediaObject;
  audio?: WhatsAppMediaObject;
  document?: WhatsAppMediaObject;
  errors?: Array<{
    code: number;
    title: string;
    message: string;
  }>;
}

/**
 * Outbound message sent directly from the WhatsApp Business mobile app
 * when Meta Cloud API Coexistence (`smb_message_echoes`) is enabled.
 */
export interface WhatsAppMessageEcho {
  from: string; // Business phone number
  to: string; // Customer phone number
  id: string; // wamid
  timestamp: string;
  type: string;
  text?: WhatsAppTextMessage;
  image?: WhatsAppMediaObject;
  audio?: WhatsAppMediaObject;
  document?: WhatsAppMediaObject;
}

export interface WhatsAppStatus {
  id: string; // message id
  status: 'sent' | 'delivered' | 'read' | 'failed';
  timestamp: string;
  recipient_id: string;
  conversation?: {
    id: string;
    expiration_timestamp?: string;
    origin?: {
      type: string;
    };
  };
}

export interface WhatsAppValue {
  messaging_product: 'whatsapp';
  metadata: WhatsAppMetadata;
  contacts?: WhatsAppContact[];
  messages?: WhatsAppIncomingMessage[];
  message_echoes?: WhatsAppMessageEcho[];
  statuses?: WhatsAppStatus[];
}

export interface WhatsAppChange {
  value: WhatsAppValue;
  field: 'messages' | 'smb_message_echoes' | (string & {});
}

export interface WhatsAppEntry {
  id: string; // WABA ID
  changes: WhatsAppChange[];
}

export interface WhatsAppWebhookPayload {
  object: 'whatsapp_business_account' | string;
  entry: WhatsAppEntry[];
}

export interface WhatsAppSendResult {
  messaging_product: 'whatsapp';
  contacts: Array<{
    input: string;
    wa_id: string;
  }>;
  messages: Array<{
    id: string;
  }>;
}

export interface WhatsAppInteractiveButton {
  type: 'reply';
  reply: {
    id: string;
    title: string;
  };
}

export interface WhatsAppPhoneProfile {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
}
