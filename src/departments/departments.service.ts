import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import { AddStaffDto } from './dto/add-staff.dto';

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateDepartmentDto) {
    const exists = await this.prisma.department.findFirst({
      where: { OR: [{ name: dto.name }, { code: dto.code }] },
    });
    if (exists) throw new ConflictException('Department name or code already exists');
    return this.prisma.department.create({ data: dto });
  }

  async findAll() {
    return this.prisma.department.findMany({
      where: { deleted_at: null },
      include: { _count: { select: { department_staff: true, complaints: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const dept = await this.prisma.department.findFirst({
      where: { id, deleted_at: null },
      include: {
        department_staff: {
          include: { user: { select: { id: true, username: true, email: true } } },
        },
      },
    });
    if (!dept) throw new NotFoundException('Department not found');
    return dept;
  }

  async update(id: string, dto: UpdateDepartmentDto) {
    await this.findOne(id);
    return this.prisma.department.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.department.update({
      where: { id },
      data: { deleted_at: new Date() },
    });
    return { message: 'Department deleted' };
  }

  async addStaff(departmentId: string, dto: AddStaffDto) {
    await this.findOne(departmentId);
    const user = await this.prisma.user.findFirst({
      where: { id: dto.user_id, deleted_at: null },
    });
    if (!user) throw new NotFoundException('User not found');

    const existing = await this.prisma.departmentStaff.findUnique({
      where: { user_id_department_id: { user_id: dto.user_id, department_id: departmentId } },
    });
    if (existing) throw new ConflictException('User already in this department');

    return this.prisma.departmentStaff.create({
      data: { user_id: dto.user_id, department_id: departmentId },
    });
  }

  async removeStaff(departmentId: string, userId: string) {
    const existing = await this.prisma.departmentStaff.findUnique({
      where: { user_id_department_id: { user_id: userId, department_id: departmentId } },
    });
    if (!existing) throw new NotFoundException('Staff member not found in department');
    await this.prisma.departmentStaff.delete({
      where: { user_id_department_id: { user_id: userId, department_id: departmentId } },
    });
    return { message: 'Staff removed from department' };
  }

  async getStaff(departmentId: string) {
    await this.findOne(departmentId);
    return this.prisma.departmentStaff.findMany({
      where: { department_id: departmentId },
      include: {
        user: { select: { id: true, username: true, email: true, phone_number: true } },
      },
    });
  }
}
