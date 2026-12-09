import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHmac } from 'crypto';
import { AuthService } from './auth.service';
import { base32Encode, verifyTotp } from './two-factor.service';
import { TwoFactorService } from './two-factor.service';

const NOW = new Date('2026-12-09T10:00:00Z');
function currentCode(secret: string, now = NOW) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, current = 0; const bytes: number[] = [];
  for (const symbol of secret) { current = (current << 5) | alphabet.indexOf(symbol); bits += 5; if (bits >= 8) bytes.push((current >>> (bits -= 8)) & 255); }
  const step = Math.floor(now.getTime() / 30000), buffer = Buffer.alloc(8); buffer.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(buffer).digest(), offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

describe('Two-factor authentication', () => {
  afterEach(() => jest.useRealTimers());

  it('uses RFC-compatible six-digit TOTP with a one-step clock tolerance', () => {
    const secret = base32Encode(Buffer.from('synthetic-two-factor'));
    const code = currentCode(secret);
    expect(verifyTotp(secret, code, NOW.getTime())).toBe(Math.floor(NOW.getTime() / 30000));
    expect(verifyTotp(secret, code, NOW.getTime() + 30000)).toBe(Math.floor(NOW.getTime() / 30000));
    expect(verifyTotp(secret, '000000', NOW.getTime())).toBeNull();
    expect(verifyTotp(secret, code.slice(0, 5), NOW.getTime())).toBeNull();
  });

  it('runs setup, login, replay protection, recovery and disable without storing raw secrets', async () => {
    const state: any = {
      id:'employee', email:'employee@example.test', password:await bcrypt.hash('CurrentPass123', 4), role:'ADMIN', isActive:true,
      twoFactorEnabled:false, twoFactorSecret:null, twoFactorPendingSecret:null, twoFactorRecoveryCodes:[], twoFactorLastStep:null, twoFactorEnabledAt:null,
    };
    jest.useFakeTimers({ doNotFake:['setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'nextTick'] }).setSystemTime(NOW);
    const sessions: any[] = [], audit: any[] = [];
    const apply = (data: any) => { Object.assign(state, data); return { ...state }; };
    const prisma: any = {
      user: {
        findUnique: jest.fn(async () => ({ ...state })),
        update: jest.fn(async ({ data }) => apply(data)),
        updateMany: jest.fn(async ({ where, data }) => {
          if (where.twoFactorRecoveryCodes?.has && !state.twoFactorRecoveryCodes.includes(where.twoFactorRecoveryCodes.has)) return { count:0 };
          if (where.OR && !(state.twoFactorLastStep === null || state.twoFactorLastStep < where.OR[1].twoFactorLastStep.lt)) return { count:0 };
          apply(data); return { count:1 };
        }),
      },
      session: {
        create: jest.fn(async ({ data }) => { sessions.push(data); return data; }),
        deleteMany: jest.fn(async () => { const count = sessions.length; sessions.length = 0; return { count }; }),
      },
      auditLog: { create: jest.fn(async ({ data }) => { audit.push(data); return data; }) },
      $transaction: jest.fn(async (operations: any[]) => Promise.all(operations)),
    };
    const jwt = new JwtService({});
    const config: any = {
      get: (key: string, fallback?: unknown) => ({ JWT_SECRET:'synthetic-jwt-secret', JWT_REFRESH_SECRET:'synthetic-refresh-secret', INTEGRATION_ENCRYPTION_KEY:'synthetic-encryption-key' })[key] ?? fallback,
      getOrThrow: (key: string) => config.get(key),
    };
    const twoFactor = new TwoFactorService(prisma, jwt, config);
    const auth = new AuthService(prisma, jwt, config, twoFactor);

    const setup = await twoFactor.setup(state.id);
    expect(setup.secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(setup.otpauthUrl).toContain('otpauth://totp/');
    expect(state.twoFactorPendingSecret).not.toBe(setup.secret);
    expect(state.twoFactorPendingSecret).not.toContain(setup.secret);
    await expect(twoFactor.enable(state.id, '000000')).rejects.toThrow(UnauthorizedException);
    const enabled = await twoFactor.enable(state.id, currentCode(setup.secret));
    expect(enabled.recoveryCodes).toHaveLength(8);
    expect(state.twoFactorSecret).not.toContain(setup.secret);
    expect(state.twoFactorRecoveryCodes).toHaveLength(8);
    expect(JSON.stringify(state.twoFactorRecoveryCodes)).not.toContain(enabled.recoveryCodes[0]);

    const login = await auth.login({ email:state.email, password:'CurrentPass123' });
    expect(login).toMatchObject({ requiresTwoFactor:true });
    expect(login).not.toHaveProperty('accessToken');
    expect(sessions).toHaveLength(0);
    const challenge = (login as any).challengeToken;
    const completed = await auth.completeTwoFactor({ challengeToken:challenge, code:currentCode(setup.secret) });
    expect(completed.user.twoFactorEnabled).toBe(true);
    expect(completed.accessToken).toBeTruthy(); expect(completed.refreshToken).toBeTruthy();
    expect(sessions).toHaveLength(1);
    await expect(auth.completeTwoFactor({ challengeToken:challenge, code:currentCode(setup.secret) })).rejects.toThrow('уже использован');
    expect(sessions).toHaveLength(1);

    const recoveryLogin = await auth.login({ email:state.email, password:'CurrentPass123' });
    const recoveryCode = enabled.recoveryCodes[0];
    await auth.completeTwoFactor({ challengeToken:(recoveryLogin as any).challengeToken, recoveryCode });
    expect(state.twoFactorRecoveryCodes).toHaveLength(7);
    await expect(auth.completeTwoFactor({ challengeToken:(recoveryLogin as any).challengeToken, recoveryCode })).rejects.toThrow('уже использован');

    const expired = await auth.login({ email:state.email, password:'CurrentPass123' });
    jest.setSystemTime(NOW.getTime() + 6 * 60000);
    await expect(auth.completeTwoFactor({ challengeToken:(expired as any).challengeToken, code:'123456' })).rejects.toThrow('Срок подтверждения истёк');

    await twoFactor.disable(state.id, 'CurrentPass123', currentCode(setup.secret, new Date()));
    expect(state.twoFactorEnabled).toBe(false); expect(state.twoFactorSecret).toBeNull();
    expect(state.twoFactorRecoveryCodes).toEqual([]); expect(sessions).toHaveLength(0);
    expect(audit.map(item => item.action)).toEqual(['TWO_FACTOR_ENABLED', 'TWO_FACTOR_DISABLED']);
  });
});
