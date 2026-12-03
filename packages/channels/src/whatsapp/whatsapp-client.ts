import type {
  WhatsAppSendResult,
  WhatsAppInteractiveButton,
  WhatsAppPhoneProfile,
} from './types.js';

export interface WhatsAppClientOptions {
  apiVersion?: string;
  baseUrl?: string;
  fetchFn?: typeof fetch;
}

export interface DownloadedWhatsAppMedia {
  buffer: Buffer;
  base64: string;
  mimeType: string;
  byteLength: number;
}

export class WhatsAppClient {
  private apiVersion: string;
  private baseUrl: string;
  private fetchFn: typeof fetch;

  constructor(options: WhatsAppClientOptions = {}) {
    this.apiVersion = options.apiVersion || 'v21.0';
    this.baseUrl = options.baseUrl || 'https://graph.facebook.com';
    this.fetchFn = options.fetchFn || globalThis.fetch;
  }

  /**
   * Sends a plain text message to a WhatsApp user
   */
  async sendTextMessage(
    phoneNumberId: string,
    to: string,
    text: string,
    accessToken: string
  ): Promise<WhatsAppSendResult> {
    const url = `${this.baseUrl}/${this.apiVersion}/${phoneNumberId}/messages`;

    const body = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: to.replace(/[^0-9]/g, ''),
      type: 'text',
      text: {
        preview_url: false,
        body: text,
      },
    };

    const response = await this.fetchFn(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Meta WhatsApp API error [${response.status}]: ${errorText}`);
    }

    return (await response.json()) as WhatsAppSendResult;
  }

  /**
   * Sends an interactive button message (up to 3 quick-reply buttons)
   */
  async sendInteractiveButtons(
    phoneNumberId: string,
    to: string,
    bodyText: string,
    buttons: Array<{ id: string; title: string }>,
    accessToken: string
  ): Promise<WhatsAppSendResult> {
    const url = `${this.baseUrl}/${this.apiVersion}/${phoneNumberId}/messages`;

    const formattedButtons: WhatsAppInteractiveButton[] = buttons.slice(0, 3).map(b => ({
      type: 'reply',
      reply: {
        id: b.id,
        title: b.title.slice(0, 20), // Meta limit: 20 chars per button title
      },
    }));

    const body = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: to.replace(/[^0-9]/g, ''),
      type: 'interactive',
      interactive: {
        type: 'button',
        body: {
          text: bodyText,
        },
        action: {
          buttons: formattedButtons,
        },
      },
    };

    const response = await this.fetchFn(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Meta WhatsApp API error [${response.status}]: ${errorText}`);
    }

    return (await response.json()) as WhatsAppSendResult;
  }

  /**
   * Marks an incoming customer message as read (blue double check)
   */
  async markAsRead(
    phoneNumberId: string,
    messageId: string,
    accessToken: string
  ): Promise<boolean> {
    const url = `${this.baseUrl}/${this.apiVersion}/${phoneNumberId}/messages`;

    const body = {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    };

    try {
      const response = await this.fetchFn(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Downloads incoming WhatsApp media (voice notes, payment receipt images, PDFs)
   * via Meta's 2-step Graph API media endpoint and normalizes MIME types for Gemini.
   */
  async downloadMedia(
    mediaId: string,
    accessToken: string,
    maxBytes: number = 15 * 1024 * 1024
  ): Promise<DownloadedWhatsAppMedia> {
    const metaUrl = `${this.baseUrl}/${this.apiVersion}/${encodeURIComponent(mediaId)}`;
    const metaResponse = await this.fetchFn(metaUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!metaResponse.ok) {
      const errText = await metaResponse.text();
      throw new Error(`Meta media lookup failed [${metaResponse.status}]: ${errText}`);
    }

    const metaJson = (await metaResponse.json()) as {
      url?: string;
      mime_type?: string;
      file_size?: number;
    };

    if (!metaJson.url) {
      throw new Error('Meta media lookup did not return a download URL');
    }

    if (metaJson.file_size && metaJson.file_size > maxBytes) {
      throw new Error(
        `Media size (${metaJson.file_size} bytes) exceeds maximum allowed (${maxBytes} bytes)`
      );
    }

    const binaryResponse = await this.fetchFn(metaJson.url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!binaryResponse.ok) {
      throw new Error(`Meta media binary download failed [${binaryResponse.status}]`);
    }

    const arrayBuffer = await binaryResponse.arrayBuffer();
    if (arrayBuffer.byteLength > maxBytes) {
      throw new Error(
        `Downloaded media (${arrayBuffer.byteLength} bytes) exceeds limit (${maxBytes} bytes)`
      );
    }

    const buffer = Buffer.from(arrayBuffer);
    const rawMime = (
      metaJson.mime_type ||
      binaryResponse.headers?.get?.('content-type') ||
      'application/octet-stream'
    )
      .split(';')[0]!
      .trim()
      .toLowerCase();

    return {
      buffer,
      base64: buffer.toString('base64'),
      mimeType: rawMime,
      byteLength: buffer.byteLength,
    };
  }

  /**
   * Verifies that a Phone Number ID + Access Token pair is valid in Meta Graph API.
   */
  async verifyPhoneNumberConnection(
    phoneNumberId: string,
    accessToken: string
  ): Promise<WhatsAppPhoneProfile> {
    const url = `${this.baseUrl}/${this.apiVersion}/${encodeURIComponent(
      phoneNumberId
    )}?fields=id,display_phone_number,verified_name,quality_rating`;

    const response = await this.fetchFn(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Meta Graph API [${response.status}]: ${errText}`);
    }

    return (await response.json()) as WhatsAppPhoneProfile;
  }
}
