import { describe, it, expect, mock, beforeEach, afterEach } from 'bun:test';
import { createSendContactEmail, getClient } from './mailer';
import type { EmailClient } from './mailer';

let mockError: { message: string } | null = null;
const sendSpy = mock((_opts: Record<string, unknown>) =>
  Promise.resolve(mockError ? { data: null, error: mockError } : { data: { id: '123' }, error: null }),
);

// The stub client is passed to the sender rather than registered with
// mock.module('resend'), which would be global to the test process and outlive this
// file (see #16, #17, #23).
const clientStub = { emails: { send: sendSpy } } as unknown as EmailClient;
const sendContactEmail = createSendContactEmail(() => clientStub);

const input = { senderEmail: 'visitor@example.com', subject: 'Hello', message: 'Hi there' };

describe('getClient without RESEND_API_KEY', () => {
  let savedKey: string | undefined;

  beforeEach(() => {
    savedKey = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
  });

  afterEach(() => {
    if (savedKey === undefined) {
      delete process.env.RESEND_API_KEY;
    } else {
      process.env.RESEND_API_KEY = savedKey;
    }
  });

  it('throws rather than returning an unusable client', () => {
    // The real production factory, so the missing-key path stays covered after the
    // client itself became injectable. It throws before memoising, so a later call
    // with a key set still builds a client.
    expect(() => getClient()).toThrow('RESEND_API_KEY is not set');
  });

  it('rejects instead of throwing synchronously when wired into the sender', async () => {
    const sendWithRealFactory = createSendContactEmail(getClient);

    await expect(sendWithRealFactory(input)).rejects.toThrow('RESEND_API_KEY is not set');
    expect(sendSpy).not.toHaveBeenCalled();
  });
});

describe('sendContactEmail', () => {
  beforeEach(() => {
    mockError = null;
    sendSpy.mockClear();
  });

  it('builds the client at send time, not at creation time', () => {
    const factory = mock(() => clientStub);
    createSendContactEmail(factory);

    expect(factory).not.toHaveBeenCalled();
  });

  it('sends with a fixed From address and the sender email as Reply-To only', async () => {
    await sendContactEmail({
      senderEmail: 'visitor@example.com',
      subject: 'Hello',
      message: 'Hi there',
    });

    const call = sendSpy.mock.calls[0][0] as Record<string, unknown>;
    expect(call.from).not.toBe('visitor@example.com');
    expect(call.replyTo).toBe('visitor@example.com');
  });

  it('includes the subject and message in the sent email', async () => {
    await sendContactEmail({
      senderEmail: 'visitor@example.com',
      subject: 'Hello',
      message: 'Hi there',
    });

    const call = sendSpy.mock.calls[0][0] as Record<string, unknown>;
    expect(call.subject).toContain('Hello');
    expect(call.text).toBe('Hi there');
  });

  it('throws when Resend returns an error', async () => {
    mockError = { message: 'invalid API key' };

    await expect(
      sendContactEmail({ senderEmail: 'visitor@example.com', subject: 'Hello', message: 'Hi' }),
    ).rejects.toThrow('invalid API key');
  });
});
