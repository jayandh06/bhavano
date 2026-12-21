import { createVerify } from 'crypto';

/**
 * Amazon SNS messages delivered over HTTPS: reading and authenticating them. SES reports bounces and complaints this
 * way (docs/plans/transactional-email-provider.md). The endpoint is public, so nothing in a message is used before
 * `isSignedBySns` has passed.
 */
export interface SnsMessage {
  Type: 'Notification' | 'SubscriptionConfirmation' | 'UnsubscribeConfirmation';
  MessageId: string;
  TopicArn: string;
  Message: string;
  Timestamp: string;
  SignatureVersion: string;
  Signature: string;
  SigningCertURL: string;
  Subject?: string;
  Token?: string;
  SubscribeURL?: string;
}

const TYPES = [
  'Notification',
  'SubscriptionConfirmation',
  'UnsubscribeConfirmation',
];
const REQUIRED = [
  'MessageId',
  'TopicArn',
  'Message',
  'Timestamp',
  'SignatureVersion',
  'Signature',
  'SigningCertURL',
] as const;
const OPTIONAL = ['Subject', 'Token', 'SubscribeURL'] as const;

/** Null for anything that is not a complete SNS message. */
export function parseSnsMessage(raw: unknown): SnsMessage | null {
  if (typeof raw !== 'string') return null;
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!body || typeof body !== 'object') return null;
  const m = body as Record<string, unknown>;
  if (!TYPES.includes(m.Type as string)) return null;
  if (REQUIRED.some((key) => typeof m[key] !== 'string')) return null;
  if (OPTIONAL.some((key) => m[key] != null && typeof m[key] !== 'string'))
    return null;
  return body as SnsMessage;
}

/** Only a regional SNS host over HTTPS. Both the signing certificate and the confirmation link are fetched, so any other
 * address would let a caller vouch for itself, or make this server request a URL of their choosing. */
export function isSnsUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.port === '' &&
      url.username === '' &&
      /^sns\.[a-z0-9-]{3,}\.amazonaws\.com$/.test(url.hostname)
    );
  } catch {
    return false;
  }
}

/** The text SNS signs: these fields in this order, each as a key line and a value line. An absent Subject is left out. */
export function snsStringToSign(m: SnsMessage): string {
  const keys: (keyof SnsMessage)[] =
    m.Type === 'Notification'
      ? ['Message', 'MessageId', 'Subject', 'Timestamp', 'TopicArn', 'Type']
      : [
          'Message',
          'MessageId',
          'SubscribeURL',
          'Timestamp',
          'Token',
          'TopicArn',
          'Type',
        ];
  return keys
    .filter((key) => m[key] != null)
    .map((key) => `${key}\n${m[key]}\n`)
    .join('');
}

/** Whether SNS itself signed the message. `loadCert` gets the PEM certificate at a URL already checked to be SNS's; an
 * error from it is passed on, so the caller answers 5xx and SNS tries again. */
export async function isSignedBySns(
  m: SnsMessage,
  loadCert: (url: string) => Promise<string>,
): Promise<boolean> {
  const algorithm = { '1': 'RSA-SHA1', '2': 'RSA-SHA256' }[m.SignatureVersion];
  if (
    !algorithm ||
    !isSnsUrl(m.SigningCertURL) ||
    !new URL(m.SigningCertURL).pathname.endsWith('.pem')
  )
    return false;
  const cert = await loadCert(m.SigningCertURL);
  try {
    return createVerify(algorithm)
      .update(snsStringToSign(m), 'utf8')
      .verify(cert, m.Signature, 'base64');
  } catch {
    return false;
  }
}
