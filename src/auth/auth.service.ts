import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const exists = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });
    if (exists) throw new ConflictException('Email or username already in use');

    const residentRole = await this.prisma.role.findUnique({
      where: { name: 'RESIDENT' },
    });
    if (!residentRole) throw new BadRequestException('Default role not found. Run seed first.');

    const hashed = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email: dto.email,
        password: hashed,
        phone_number: dto.phone_number,
        user_roles: { create: { role_id: residentRole.id } },
      },
      include: { user_roles: { include: { role: true } } },
    });

    const tokens = await this.generateTokens(user.id, user.email, ['RESIDENT']);
    await this.saveRefreshToken(user.id, tokens.refresh_token);
    return { user: this.sanitizeUser(user), ...tokens };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { user_roles: { include: { role: true } } },
    });
    if (!user || !user.is_active || user.deleted_at) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const roles = user.user_roles.map((ur) => ur.role.name);
    const tokens = await this.generateTokens(user.id, user.email, roles);
    await this.saveRefreshToken(user.id, tokens.refresh_token);
    return { user: this.sanitizeUser(user), ...tokens };
  }

  async refresh(refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: { user_roles: { include: { role: true } } },
      });
      if (!user || !user.refresh_token) throw new UnauthorizedException();

      const tokenMatch = await bcrypt.compare(refreshToken, user.refresh_token);
      if (!tokenMatch) throw new UnauthorizedException('Refresh token mismatch');

      const roles = user.user_roles.map((ur) => ur.role.name);
      const tokens = await this.generateTokens(user.id, user.email, roles);
      await this.saveRefreshToken(user.id, tokens.refresh_token);
      return tokens;
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async logout(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refresh_token: null },
    });
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        user_roles: { include: { role: true } },
        department_staff: { include: { department: true } },
      },
    });
    if (!user) throw new UnauthorizedException();
    return this.sanitizeUser(user);
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private async generateTokens(userId: string, email: string, roles: string[]) {
    const payload = { sub: userId, email, roles };
    const accessSecret = this.config.get<string>('JWT_ACCESS_SECRET') as string;
    const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET') as string;
    const accessExpiry = this.config.get<string>('JWT_ACCESS_EXPIRES_IN') as string;
    const refreshExpiry = this.config.get<string>('JWT_REFRESH_EXPIRES_IN') as string;

    const [access_token, refresh_token] = await Promise.all([
      this.jwtService.signAsync(payload, { secret: accessSecret, expiresIn: accessExpiry as any }),
      this.jwtService.signAsync(payload, { secret: refreshSecret, expiresIn: refreshExpiry as any }),
    ]);
    return { access_token, refresh_token };
  }

  private async saveRefreshToken(userId: string, token: string) {
    const hashed = await bcrypt.hash(token, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { refresh_token: hashed },
    });
  }

  private sanitizeUser(user: any) {
    const { password, refresh_token, ...safe } = user;
    return safe;
  }
}
