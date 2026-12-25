import { createHash, createHmac, randomUUID } from 'crypto';
import * as https from 'https';
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

const HOST = 'sts.tencentcloudapi.com';
const SERVICE = 'sts';
const ACTION = 'GetFederationToken';
const VERSION = '2018-08-13';
const REGION = 'ap-guangzhou';
const DURATION_SECONDS = 1800;
const REFRESH_AHEAD_MS = 120_000;

const POLICY = encodeURIComponent(
  JSON.stringify({
    version: '2.0',
    statement: [{ effect: 'allow', action: ['name/asr:*'], resource: '*' }],
  }),
);

export interface AsrCredential {
  appId: number;
  secretId: string;
  secretKey: string;
  token: string;
  expireAt: number;
}

interface StsBody {
  Response?: {
    Error?: { Code?: string; Message?: string };
    ExpiredTime?: number;
    Credentials?: { Token?: string; TmpSecretId?: string; TmpSecretKey?: string };
  };
}

@Injectable()
export class AsrCredentialService {
  private readonly logger = new Logger(AsrCredentialService.name);
  private cached: AsrCredential | null = null;
  private pending: Promise<AsrCredential> | null = null;

  signSocket(): Promise<{ url: string }> {
    return this.credential().then((credential) => ({ url: socketUrl(credential) }));
  }

  private credential(): Promise<AsrCredential> {
    const now = Date.now();
    if (this.cached && this.cached.expireAt - now > REFRESH_AHEAD_MS) return Promise.resolve(this.cached);
    if (this.pending) return this.pending;
    this.pending = this.request()
      .then((credential) => {
        this.cached = credential;
        return credential;
      })
      .finally(() => {
        this.pending = null;
      });
    return this.pending;
  }

  private request(): Promise<AsrCredential> {
    const secretId = process.env.ASR_SECRET_ID || '';
    const secretKey = process.env.ASR_SECRET_KEY || '';
    const appId = Number(process.env.ASR_APP_ID);
    if (!secretId || !secretKey || !Number.isSafeInteger(appId) || appId <= 0) {
      throw new ServiceUnavailableException('语音识别未配置');
    }
    const payload = JSON.stringify({ Name: 'lstasr', Policy: POLICY, DurationSeconds: DURATION_SECONDS });
    const timestamp = Math.floor(Date.now() / 1000);
    return postJson(payload, {
      Authorization: authorization(secretId, secretKey, payload, timestamp),
      'Content-Type': 'application/json',
      Host: HOST,
      'X-TC-Action': ACTION,
      'X-TC-Version': VERSION,
      'X-TC-Timestamp': String(timestamp),
      'X-TC-Region': REGION,
    }).then((raw) => {
      let body: StsBody = {};
      try {
        body = JSON.parse(raw);
      } catch {
        this.logger.warn('STS 响应无法解析');
        throw new ServiceUnavailableException('语音识别暂时不可用');
      }
      const error = body.Response?.Error;
      if (error) {
        this.logger.warn(`STS ${error.Code || 'Error'}`);
        throw new ServiceUnavailableException(publicMessage(error.Code || ''));
      }
      const credentials = body.Response?.Credentials;
      const expireAt = (body.Response?.ExpiredTime || timestamp + DURATION_SECONDS) * 1000;
      if (!credentials?.TmpSecretId || !credentials.TmpSecretKey || !credentials.Token) {
        this.logger.warn('STS 未返回临时凭证');
        throw new ServiceUnavailableException('语音识别暂时不可用');
      }
      return {
        appId,
        secretId: credentials.TmpSecretId,
        secretKey: credentials.TmpSecretKey,
        token: credentials.Token,
        expireAt,
      };
    });
  }
}

function publicMessage(code: string): string {
  if (code.startsWith('AuthFailure')) return '语音识别密钥无效';
  if (code.includes('UnauthorizedOperation')) return '语音识别密钥没有权限';
  return '语音识别暂时不可用';
}

function socketUrl(credential: AsrCredential): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const params: Record<string, string | number> = {
    secretid: credential.secretId,
    timestamp,
    expired: timestamp + 300,
    nonce: Math.floor(Math.random() * 1_000_000_000) + 1,
    engine_model_type: '16k_zh',
    voice_id: randomUUID(),
    voice_format: 1,
    needvad: 1,
    filter_punc: 0,
    convert_num_mode: 1,
    vad_silence_time: 800,
    token: credential.token,
  };
  const keys = Object.keys(params).sort();
  const plain = keys.map((key) => `${key}=${params[key]}`).join('&');
  const source = `asr.cloud.tencent.com/asr/v2/${credential.appId}?${plain}`;
  const signature = encodeURIComponent(createHmac('sha1', credential.secretKey).update(source).digest('base64'));
  const query = keys.map((key) => `${key}=${encodeURIComponent(String(params[key]))}`).join('&');
  return `wss://asr.cloud.tencent.com/asr/v2/${credential.appId}?${query}&signature=${signature}`;
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function hmac(key: string | Buffer, value: string): Buffer {
  return createHmac('sha256', key).update(value).digest();
}

function authorization(secretId: string, secretKey: string, payload: string, timestamp: number): string {
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const canonical = ['POST', '/', '', 'content-type:application/json', `host:${HOST}`, '', 'content-type;host', sha256(payload)].join('\n');
  const scope = `${date}/${SERVICE}/tc3_request`;
  const stringToSign = ['TC3-HMAC-SHA256', String(timestamp), scope, sha256(canonical)].join('\n');
  const signingKey = hmac(hmac(hmac(`TC3${secretKey}`, date), SERVICE), 'tc3_request');
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');
  return `TC3-HMAC-SHA256 Credential=${secretId}/${scope}, SignedHeaders=content-type;host, Signature=${signature}`;
}

function postJson(body: string, headers: Record<string, string>): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: HOST,
        path: '/',
        method: 'POST',
        headers: { ...headers, 'Content-Length': Buffer.byteLength(body) },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      },
    );
    req.setTimeout(15_000, () => req.destroy(new Error('STS 请求超时')));
    req.on('error', () => reject(new ServiceUnavailableException('语音识别暂时不可用')));
    req.write(body);
    req.end();
  });
}
