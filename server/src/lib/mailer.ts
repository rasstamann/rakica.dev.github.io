import { Resend } from 'resend';

if (!process.env.RESEND_API_KEY) {
  console.warn(
    'RESEND_API_KEY is not set — contact form email delivery will fail until it is configured.',
  );
}

/** The narrow slice of the Resend client this module uses. */
export type EmailClient = {
  emails: {
    send: (opts: {
      from: string;
      to: string[];
      replyTo: string;
      subject: string;
      text: string;
    }) => Promise<{ error: { message: string } | null }>;
  };
};

/** Supplies the client at send time, so nothing is built at import time. */
export type EmailClientFactory = () => EmailClient;

let client: Resend | null = null;

/** Built on first send, not at import time, so the server boots without an email key. */
export function getClient(): Resend {
  if (!client) {
    const key = process.env.RESEND_API_KEY;
    if (!key) {
      throw new Error('RESEND_API_KEY is not set — cannot send contact email.');
    }
    client = new Resend(key);
  }
  return client;
}

const FROM_EMAIL = process.env.CONTACT_FROM_EMAIL ?? 'noreply@rakica.dev';
const TO_EMAIL = process.env.CONTACT_TO_EMAIL ?? 'rakica@rakica.dev';

export type ContactEmailInput = {
  senderEmail: string;
  subject: string;
  message: string;
};

/**
 * The client is supplied by a factory rather than reached for directly, so a test can
 * pass a stub without a `mock.module('resend')` override — those are global to the test
 * process and outlive the file that registers them (see #16, #17, #23). It is a factory
 * rather than a client so the production path stays lazy: no Resend instance is built,
 * and no missing key is reported, until the first send.
 */
export function createSendContactEmail(
  clientFactory: EmailClientFactory,
): (input: ContactEmailInput) => Promise<void> {
  /** From is always the fixed verified sender; senderEmail is only ever used as Reply-To. */
  return async function sendContactEmail(input: ContactEmailInput): Promise<void> {
    const { error } = await clientFactory().emails.send({
      from: FROM_EMAIL,
      to: [TO_EMAIL],
      replyTo: input.senderEmail,
      subject: `[Contact form] ${input.subject}`,
      text: input.message,
    });

    if (error) {
      throw new Error(`Failed to send contact email: ${error.message}`);
    }
  };
}

export const sendContactEmail = createSendContactEmail(getClient);
