import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { QueryUserDto } from './dto/query-user.dto';
import { paginate, buildPaginationMeta } from '../common/utils/pagination.util';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    const exists = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });
    if (exists) throw new ConflictException('Email or username already in use');

    const roles = await this.prisma.role.findMany({
      where: { name: { in: dto.roles } },
    });
    if (roles.length !== dto.roles.length) {
      throw new BadRequestException('One or more roles are invalid');
    }

    const hashed = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email: dto.email,
        password: hashed,
        phone_number: dto.phone_number,
        user_roles: { create: roles.map((r) => ({ role_id: r.id })) },
      },
      include: { user_roles: { include: { role: true } } },
    });
    return this.sanitize(user);
  }

  async findAll(query: QueryUserDto) {
    const { skip, take } = paginate(query);
    const where: any = { deleted_at: null };

    if (query.search) {
      where.OR = [
        { username: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.role) {
      where.user_roles = { some: { role: { name: query.role } } };
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take,
        include: { user_roles: { include: { role: true } } },
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: users.map((u) => this.sanitize(u)),
      meta: buildPaginationMeta(total, query),
    };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deleted_at: null },
      include: {
        user_roles: { include: { role: true } },
        department_staff: { include: { department: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return this.sanitize(user);
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);
    const user = await this.prisma.user.update({
      where: { id },
      data: dto,
      include: { user_roles: { include: { role: true } } },
    });
    return this.sanitize(user);
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.user.update({
      where: { id },
      data: { deleted_at: new Date() },
    });
    return { message: 'User deleted successfully' };
  }

  async activate(id: string) {
    await this.findOne(id);
    await this.prisma.user.update({ where: { id }, data: { is_active: true } });
    return { message: 'User activated' };
  }

  async deactivate(id: string) {
    await this.findOne(id);
    await this.prisma.user.update({ where: { id }, data: { is_active: false } });
    return { message: 'User deactivated' };
  }

  private sanitize(user: any) {
    const { password, refresh_token, ...safe } = user;
    return safe;
  }
}
