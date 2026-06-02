import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ComplaintStatus, PriorityLevel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateComplaintDto } from './dto/create-complaint.dto';
import { UpdateComplaintDto } from './dto/update-complaint.dto';
import { AssignComplaintDto } from './dto/assign-complaint.dto';
import { ChangeComplaintStatusDto } from './dto/change-status.dto';
import { UpdatePriorityDto } from './dto/update-priority.dto';
import { UpdateDueDateDto } from './dto/update-due-date.dto';
import { ReopenComplaintDto } from './dto/reopen-complaint.dto';
import { QueryComplaintDto } from './dto/query-complaint.dto';
import { paginate, buildPaginationMeta } from '../common/utils/pagination.util';
import { generateTicketNumber } from '../common/utils/ticket.util';

// Valid status transitions
const STATUS_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  submitted:   ['assigned', 'rejected'],
  assigned:    ['in_progress', 'rejected'],
  in_progress: ['resolved'],
  resolved:    ['reopened'],
  reopened:    ['assigned', 'rejected'],
  rejected:    [],
};

@Injectable()
export class ComplaintsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Create ─────────────────────────────────────────────────────────────────

  async create(dto: CreateComplaintDto, residentId: string) {
    const count = await this.prisma.complaint.count();
    const ticket_number = generateTicketNumber(count + 1);

    const complaint = await this.prisma.complaint.create({
      data: {
        ticket_number,
        title: dto.title,
        description: dto.description,
        is_anonymous: dto.is_anonymous ?? false,
        resident_id: residentId,
        department_id: dto.department_id,
        latitude: dto.latitude,
        longitude: dto.longitude,
        landmark_address: dto.landmark_address,
        status: ComplaintStatus.submitted,
        priority: PriorityLevel.medium,
      },
      include: this.defaultInclude(),
    });

    await this.createLog({
      complaint_id: complaint.id,
      actor_id: residentId,
      action_type: 'CREATED',
      to_status: ComplaintStatus.submitted,
    });

    return complaint;
  }

  // ── Find All ───────────────────────────────────────────────────────────────

  async findAll(query: QueryComplaintDto) {
    const { skip, take } = paginate(query);
    const where = this.buildWhere(query);

    const [complaints, total] = await Promise.all([
      this.prisma.complaint.findMany({
        where,
        skip,
        take,
        include: this.defaultInclude(),
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.complaint.count({ where }),
    ]);

    return { data: complaints, meta: buildPaginationMeta(total, query) };
  }

  // ── Find One ───────────────────────────────────────────────────────────────

  async findOne(id: string) {
    const complaint = await this.prisma.complaint.findFirst({
      where: { id, deleted_at: null },
      include: {
        ...this.defaultInclude(),
        attachments: true,
        logs: {
          include: {
            actor: { select: { id: true, username: true } },
            assigned_to_user: { select: { id: true, username: true } },
          },
          orderBy: { created_at: 'desc' },
        },
        feedback: true,
      },
    });
    if (!complaint) throw new NotFoundException('Complaint not found');
    return complaint;
  }

  // ── My Complaints (resident) ───────────────────────────────────────────────

  async findMyComplaints(residentId: string, query: QueryComplaintDto) {
    const { skip, take } = paginate(query);
    const where = { ...this.buildWhere(query), resident_id: residentId, deleted_at: null };

    const [complaints, total] = await Promise.all([
      this.prisma.complaint.findMany({
        where, skip, take,
        include: this.defaultInclude(),
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.complaint.count({ where }),
    ]);

    return { data: complaints, meta: buildPaginationMeta(total, query) };
  }

  // ── By Department ──────────────────────────────────────────────────────────

  async findByDepartment(departmentId: string, query: QueryComplaintDto) {
    const { skip, take } = paginate(query);
    const where = { ...this.buildWhere(query), department_id: departmentId, deleted_at: null };

    const [complaints, total] = await Promise.all([
      this.prisma.complaint.findMany({
        where, skip, take,
        include: this.defaultInclude(),
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.complaint.count({ where }),
    ]);

    return { data: complaints, meta: buildPaginationMeta(total, query) };
  }

  // ── By Employee ────────────────────────────────────────────────────────────

  async findByEmployee(employeeId: string, query: QueryComplaintDto) {
    const { skip, take } = paginate(query);
    const where = { ...this.buildWhere(query), employee_id: employeeId, deleted_at: null };

    const [complaints, total] = await Promise.all([
      this.prisma.complaint.findMany({
        where, skip, take,
        include: this.defaultInclude(),
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.complaint.count({ where }),
    ]);

    return { data: complaints, meta: buildPaginationMeta(total, query) };
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  async update(id: string, dto: UpdateComplaintDto, userId: string, roles: string[]) {
    const complaint = await this.findOne(id);

    if (!roles.includes('SUPER_ADMIN') && complaint.resident_id !== userId) {
      throw new ForbiddenException('You can only edit your own complaints');
    }
    if (complaint.status !== ComplaintStatus.submitted) {
      throw new BadRequestException('Only submitted complaints can be edited');
    }

    return this.prisma.complaint.update({
      where: { id },
      data: dto,
      include: this.defaultInclude(),
    });
  }

  // ── Soft Delete ────────────────────────────────────────────────────────────

  async remove(id: string, userId: string, roles: string[]) {
    const complaint = await this.findOne(id);

    if (!roles.includes('SUPER_ADMIN') && complaint.resident_id !== userId) {
      throw new ForbiddenException('Access denied');
    }

    await this.prisma.complaint.update({
      where: { id },
      data: { deleted_at: new Date() },
    });
    return { message: 'Complaint deleted' };
  }

  // ── Assign ─────────────────────────────────────────────────────────────────

  async assign(id: string, dto: AssignComplaintDto, actorId: string) {
    const complaint = await this.findOne(id);

    if (!['submitted', 'reopened'].includes(complaint.status)) {
      throw new BadRequestException('Only submitted or reopened complaints can be assigned');
    }

    // Verify employee belongs to the department
    const staffRecord = await this.prisma.departmentStaff.findUnique({
      where: {
        user_id_department_id: {
          user_id: dto.employee_id,
          department_id: dto.department_id,
        },
      },
    });
    if (!staffRecord) {
      throw new BadRequestException('Employee does not belong to the specified department');
    }

    const updated = await this.prisma.complaint.update({
      where: { id },
      data: {
        status: ComplaintStatus.assigned,
        employee_id: dto.employee_id,
        department_id: dto.department_id,
      },
      include: this.defaultInclude(),
    });

    await this.createLog({
      complaint_id: id,
      actor_id: actorId,
      action_type: 'ASSIGNED',
      from_status: complaint.status as ComplaintStatus,
      to_status: ComplaintStatus.assigned,
      assigned_to_user_id: dto.employee_id,
      remarks: dto.remarks,
    });

    return updated;
  }

  // ── Change Status ──────────────────────────────────────────────────────────

  async changeStatus(id: string, dto: ChangeComplaintStatusDto, actorId: string, roles: string[]) {
    const complaint = await this.findOne(id);
    const currentStatus = complaint.status as ComplaintStatus;
    const allowed = STATUS_TRANSITIONS[currentStatus];

    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot transition from '${currentStatus}' to '${dto.status}'`,
      );
    }

    // Employees cannot reject
    if (dto.status === ComplaintStatus.rejected && roles.includes('EMPLOYEE') && !roles.includes('DEPARTMENT_ADMIN')) {
      throw new ForbiddenException('Employees cannot reject complaints');
    }

    const data: any = { status: dto.status };
    if (dto.status === ComplaintStatus.resolved) {
      data.resolved_at = new Date();
    }

    const updated = await this.prisma.complaint.update({
      where: { id },
      data,
      include: this.defaultInclude(),
    });

    await this.createLog({
      complaint_id: id,
      actor_id: actorId,
      action_type: 'STATUS_CHANGED',
      from_status: currentStatus,
      to_status: dto.status,
      remarks: dto.remarks,
    });

    return updated;
  }

  // ── Update Priority ────────────────────────────────────────────────────────

  async updatePriority(id: string, dto: UpdatePriorityDto, actorId: string) {
    const complaint = await this.findOne(id);

    const updated = await this.prisma.complaint.update({
      where: { id },
      data: { priority: dto.priority },
      include: this.defaultInclude(),
    });

    await this.createLog({
      complaint_id: id,
      actor_id: actorId,
      action_type: 'PRIORITY_CHANGED',
      remarks: `Priority changed from ${complaint.priority} to ${dto.priority}. ${dto.remarks ?? ''}`,
    });

    return updated;
  }

  // ── Update Due Date ────────────────────────────────────────────────────────

  async updateDueDate(id: string, dto: UpdateDueDateDto, actorId: string) {
    await this.findOne(id);

    const updated = await this.prisma.complaint.update({
      where: { id },
      data: { due_at: new Date(dto.due_at) },
      include: this.defaultInclude(),
    });

    await this.createLog({
      complaint_id: id,
      actor_id: actorId,
      action_type: 'DUE_DATE_CHANGED',
      remarks: dto.remarks ?? `Due date set to ${dto.due_at}`,
    });

    return updated;
  }

  // ── Reopen ─────────────────────────────────────────────────────────────────

  async reopen(id: string, dto: ReopenComplaintDto, residentId: string) {
    const complaint = await this.findOne(id);

    if (complaint.resident_id !== residentId) {
      throw new ForbiddenException('Only the complaint owner can reopen it');
    }
    if (complaint.status !== ComplaintStatus.resolved) {
      throw new BadRequestException('Only resolved complaints can be reopened');
    }

    const updated = await this.prisma.complaint.update({
      where: { id },
      data: { status: ComplaintStatus.reopened },
      include: this.defaultInclude(),
    });

    await this.createLog({
      complaint_id: id,
      actor_id: residentId,
      action_type: 'REOPENED',
      from_status: ComplaintStatus.resolved,
      to_status: ComplaintStatus.reopened,
      remarks: dto.remarks,
    });

    return updated;
  }

  // ── Logs ───────────────────────────────────────────────────────────────────

  async getLogs(complaintId: string) {
    await this.findOne(complaintId);
    return this.prisma.complaintLog.findMany({
      where: { complaint_id: complaintId },
      include: {
        actor: { select: { id: true, username: true } },
        assigned_to_user: { select: { id: true, username: true } },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private buildWhere(query: QueryComplaintDto) {
    const where: any = { deleted_at: null };

    if (query.status)        where.status = query.status;
    if (query.priority)      where.priority = query.priority;
    if (query.department_id) where.department_id = query.department_id;
    if (query.employee_id)   where.employee_id = query.employee_id;
    if (query.ticket_number) where.ticket_number = { contains: query.ticket_number, mode: 'insensitive' };

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { ticket_number: { contains: query.search, mode: 'insensitive' } },
        { landmark_address: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.date_from || query.date_to) {
      where.created_at = {};
      if (query.date_from) where.created_at.gte = new Date(query.date_from);
      if (query.date_to)   where.created_at.lte = new Date(query.date_to);
    }

    return where;
  }

  private defaultInclude() {
    return {
      resident: { select: { id: true, username: true, email: true } },
      department: { select: { id: true, name: true, code: true } },
      employee: { select: { id: true, username: true, email: true } },
    };
  }

  private async createLog(data: {
    complaint_id: string;
    actor_id: string;
    action_type: string;
    from_status?: ComplaintStatus;
    to_status?: ComplaintStatus;
    assigned_to_user_id?: string;
    remarks?: string;
  }) {
    await this.prisma.complaintLog.create({ data });
  }
}
