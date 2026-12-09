import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(value: Buffer) {
  let bits = 0, current = 0, result = '';
  for (const byte of value) {
    current = (current << 8) | byte; bits += 8;
    while (bits >= 5) { result += alphabet[(current >>> (bits -= 5)) & 31]; }
  }
  if (bits) result += alphabet[(current << (5 - bits)) & 31];
  return result;
}
function base32Decode(value: string) {
  let bits = 0, current = 0;
  const bytes: number[] = [];
  for (const symbol of value) {
    const index = alphabet.indexOf(symbol);
    if (index < 0) throw new UnauthorizedException('Неверный код подтверждения');
    current = (current << 5) | index; bits += 5;
    if (bits >= 8) { bytes.push((current >>> (bits -= 8)) & 255); }
  }
  return Buffer.from(bytes);
}
function hotp(secret: string, step: number) {
  const buffer = Buffer.alloc(8); buffer.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', base32Decode(secret)).update(buffer).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
export function verifyTotp(secret: string, code: string, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null;
  const step = Math.floor(now / 30000);
  for (const candidate of [step - 1, step, step + 1]) if (candidate >= 0 && hotp(secret, candidate) === code) return candidate;
  return null;
}
export function recoveryHash(userId: string, code: string) {
  return createHash('sha256').update(`crm-2fa-recovery:v1:${userId}:${code}`).digest('hex');
}

@Injectable()
export class TwoFactorService {
  private readonly encryptionKey: Buffer;
  private readonly jwtSecretKey: string;
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService, config: ConfigService) {
    const source = config.get<string>('TWO_FACTOR_ENCRYPTION_KEY') || config.get<string>('INTEGRATION_ENCRYPTION_KEY') || config.get<string>('JWT_SECRET') || 'local-development-only';
    this.encryptionKey = createHash('sha256').update(`crm-two-factor-encryption:v1:${source}`).digest();
    this.jwtSecretKey = config.get<string>('JWT_SECRET') || 'local-development-only';
  }
  private encrypt(value: string) {
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
  }
  private decrypt(value?: string | null) {
    if (!value) return null;
    try {
      const [version, iv, tag, payload] = value.split('.');
      if (version !== 'v1' || !iv || !tag || !payload) return null;
      const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey, Buffer.from(iv, 'base64url'));
      decipher.setAuthTag(Buffer.from(tag, 'base64url'));
      return Buffer.concat([decipher.update(Buffer.from(payload, 'base64url')), decipher.final()]).toString('utf8');
    } catch { return null; }
  }
  private async user(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user?.isActive) throw new UnauthorizedException('Учётная запись недоступна');
    return user;
  }
  async setup(userId: string) {
    const user = await this.user(userId);
    if (user.twoFactorEnabled) throw new ConflictException('Двухфакторная защита уже включена');
    const secret = base32Encode(randomBytes(20));
    await this.prisma.user.update({ where: { id: userId }, data: { twoFactorPendingSecret: this.encrypt(secret) } });
    const issuer = 'SARKISIAN CRM';
    const otpauthUrl = `otpauth://totp/${encodeURIComponent(`${issuer}:${user.email}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
    return { secret, otpauthUrl, issuer, account: user.email };
  }
  async enable(userId: string, code: string) {
    const user = await this.user(userId);
    if (user.twoFactorEnabled) throw new ConflictException('Двухфакторная защита уже включена');
    const secret = this.decrypt(user.twoFactorPendingSecret);
    if (!secret || verifyTotp(secret, code) === null) throw new UnauthorizedException('Код не подтверждён. Проверьте время на устройстве и повторите.');
    const recoveryCodes = Array.from({ length: 8 }, () => base32Encode(randomBytes(5)));
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: {
        twoFactorEnabled: true, twoFactorSecret: user.twoFactorPendingSecret, twoFactorPendingSecret: null,
        twoFactorRecoveryCodes: recoveryCodes.map(value => recoveryHash(userId, value)), twoFactorLastStep: null, twoFactorEnabledAt: new Date(),
      } }),
      this.prisma.auditLog.create({ data: { actorId: userId, action: 'TWO_FACTOR_ENABLED', resource: 'auth', resourceId: userId } }),
    ]);
    return { enabled: true, recoveryCodes };
  }
  async challenge(userId: string) {
    return this.jwt.signAsync({ sub: userId, purpose: 'crm-two-factor', nonce: randomBytes(16).toString('hex') }, { secret: this.jwtSecret(), expiresIn: 300 });
  }
  private jwtSecret() { return this.jwtSecretKey; }
  private async challengedUser(token: string) {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; purpose?: string }>(token, { secret: this.jwtSecret() });
      if (payload.purpose !== 'crm-two-factor' || !payload.sub) throw new Error();
      const user = await this.user(payload.sub);
      if (!user.twoFactorEnabled) throw new Error();
      return user;
    } catch { throw new UnauthorizedException('Срок подтверждения истёк. Войдите с паролем снова.'); }
  }
  async completeLogin(challengeToken: string, code?: string, recoveryCode?: string) {
    if (Boolean(code) === Boolean(recoveryCode)) throw new BadRequestException('Укажите код из приложения или один резервный код');
    const user = await this.challengedUser(challengeToken);
    if (recoveryCode) {
      const hash = recoveryHash(user.id, recoveryCode.toUpperCase());
      const remaining = user.twoFactorRecoveryCodes.filter(value => value !== hash);
      if (remaining.length === user.twoFactorRecoveryCodes.length) throw new UnauthorizedException('Резервный код недействителен или уже использован');
      const consumed = await this.prisma.user.updateMany({ where: { id: user.id, twoFactorEnabled: true, twoFactorRecoveryCodes: { has: hash } }, data: { twoFactorRecoveryCodes: remaining } });
      if (consumed.count !== 1) throw new UnauthorizedException('Резервный код недействителен или уже использован');
      return user;
    }
    const secret = this.decrypt(user.twoFactorSecret), step = secret ? verifyTotp(secret, code!) : null;
    if (step === null) throw new UnauthorizedException('Неверный код подтверждения');
    const claimed = await this.prisma.user.updateMany({ where: { id: user.id, twoFactorEnabled: true, OR: [{ twoFactorLastStep: null }, { twoFactorLastStep: { lt: step } }] }, data: { twoFactorLastStep: step } });
    if (claimed.count !== 1) throw new UnauthorizedException('Этот код уже использован. Дождитесь следующего кода.');
    return user;
  }
  async disable(userId: string, password: string, code?: string, recoveryCode?: string) {
    const user = await this.user(userId);
    if (!user.twoFactorEnabled) throw new ConflictException('Двухфакторная защита ещё не включена');
    if (!(await bcrypt.compare(password, user.password))) throw new UnauthorizedException('Текущий пароль указан неверно');
    if (Boolean(code) === Boolean(recoveryCode)) throw new BadRequestException('Укажите текущий код из приложения или резервный код');
    if (recoveryCode && !user.twoFactorRecoveryCodes.includes(recoveryHash(userId, recoveryCode.toUpperCase()))) throw new UnauthorizedException('Резервный код недействителен');
    const secret = this.decrypt(user.twoFactorSecret);
    if (code && (!secret || verifyTotp(secret, code) === null)) throw new UnauthorizedException('Неверный код подтверждения');
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { twoFactorEnabled: false, twoFactorSecret: null, twoFactorPendingSecret: null, twoFactorRecoveryCodes: [], twoFactorLastStep: null, twoFactorEnabledAt: null } }),
      this.prisma.session.deleteMany({ where: { userId } }),
      this.prisma.auditLog.create({ data: { actorId: userId, action: 'TWO_FACTOR_DISABLED', resource: 'auth', resourceId: userId } }),
    ]);
    return { disabled: true, sessionsRevoked: true };
  }
}
