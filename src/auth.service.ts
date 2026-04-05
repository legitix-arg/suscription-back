import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class AuthService {
  constructor(private readonly config: ConfigService) {}

  private get secret() {
    return this.config.get<string>('JWT_SECRET') ?? 'legitix-jwt-secret-2026';
  }

  login(email: string, password: string) {
    const adminEmail = this.config.get<string>('ADMIN_EMAIL') ?? 'admin@legitix.app';
    const adminPassword = this.config.get<string>('ADMIN_PASSWORD') ?? 'legitix2026';

    if (email !== adminEmail || password !== adminPassword) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const token = jwt.sign({ email, role: 'admin' }, this.secret, { expiresIn: '30d' });
    return { token, email };
  }

  verify(token: string): { valid: boolean; email?: string } {
    try {
      const payload = jwt.verify(token, this.secret) as any;
      return { valid: true, email: payload.email };
    } catch {
      return { valid: false };
    }
  }
}
