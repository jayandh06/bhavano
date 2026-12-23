import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sign } from 'jsonwebtoken';

const API = 'https://api.appstoreconnect.apple.com';
const TIMEOUT_MS = 20_000;

export interface AscResource {
  type: string;
  id: string;
  attributes?: Record<string, unknown>;
  relationships?: Record<string, { data?: { type: string; id: string } | null }>;
}
interface AscPage {
  data: AscResource | AscResource[];
  included?: AscResource[];
  links?: { next?: string };
}

export class AppStoreConnectError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The App Store Connect API, for prices. Not the App Store Server API that verifies purchases (AppleIapService). */
@Injectable()
export class AppStoreConnectClient {
  constructor(private readonly config: ConfigService) {}

  private credentials() {
    const keyId = this.config.get<string>('APP_STORE_CONNECT_KEY_ID');
    const issuerId = this.config.get<string>('APP_STORE_CONNECT_ISSUER_ID');
    const key = this.config.get<string>('APP_STORE_CONNECT_PRIVATE_KEY_BASE64');
    return keyId && issuerId && key ? { keyId, issuerId, privateKey: Buffer.from(key, 'base64').toString('utf8') } : null;
  }

  isConfigured(): boolean {
    return this.credentials() !== null;
  }

  /** Every page of a list, with what it includes. */
  async list(path: string): Promise<{ data: AscResource[]; included: AscResource[] }> {
    const data: AscResource[] = [];
    const included: AscResource[] = [];
    let next: string | undefined = `${API}${path}`;
    // Apple sends the next page as a full address: follow it only on Apple's own host, since the key goes with it.
    while (next?.startsWith(`${API}/`)) {
      const page: AscPage = await this.request('GET', next);
      data.push(...(Array.isArray(page.data) ? page.data : page.data ? [page.data] : []));
      included.push(...(page.included ?? []));
      next = page.links?.next;
    }
    return { data, included };
  }

  async post(path: string, body: unknown): Promise<void> {
    await this.request('POST', `${API}${path}`, body);
  }

  private async request(method: 'GET' | 'POST', url: string, body?: unknown): Promise<AscPage> {
    const credentials = this.credentials();
    if (!credentials) throw new ServiceUnavailableException('This server has no App Store Connect key');
    let token: string;
    try {
      token = sign({}, credentials.privateKey, {
        algorithm: 'ES256',
        keyid: credentials.keyId,
        issuer: credentials.issuerId,
        audience: 'appstoreconnect-v1',
        expiresIn: '10m',
      });
    } catch {
      // The library's own message can quote the key.
      throw new AppStoreConnectError(0, 'The App Store Connect key on this server cannot be read');
    }
    const res = await fetch(url, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text();
    if (res.ok) return JSON.parse(text) as AscPage;
    let detail = '';
    try {
      const { errors } = JSON.parse(text) as { errors?: { detail?: string; title?: string }[] };
      detail = errors?.[0]?.detail ?? errors?.[0]?.title ?? '';
    } catch {
      // Not Apple's usual error shape.
    }
    throw new AppStoreConnectError(res.status, `Apple answered ${res.status}${detail ? `: ${detail}` : ''}`);
  }
}
