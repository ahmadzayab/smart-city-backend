import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats() {
    const [
      total,
      byStatus,
      byDepartment,
      byMonth,
      avgResolutionTime,
      employeePerformance,
      departmentPerformance,
    ] = await Promise.all([
      this.prisma.complaint.count({ where: { deleted_at: null } }),
      this.getByStatus(),
      this.getByDepartment(),
      this.getByMonth(),
      this.getAvgResolutionTime(),
      this.getEmployeePerformance(),
      this.getDepartmentPerformance(),
    ]);

    return {
      total,
      by_status: byStatus,
      by_department: byDepartment,
      by_month: byMonth,
      avg_resolution_time_hours: avgResolutionTime,
      employee_performance: employeePerformance,
      department_performance: departmentPerformance,
    };
  }

  private async getByStatus() {
    const statuses = ['submitted', 'assigned', 'in_progress', 'resolved', 'reopened', 'rejected'];
    const results = await Promise.all(
      statuses.map(async (status) => ({
        status,
        count: await this.prisma.complaint.count({
          where: { status: status as any, deleted_at: null },
        }),
      })),
    );
    return results;
  }

  private async getByDepartment() {
    const departments = await this.prisma.department.findMany({
      where: { deleted_at: null },
      select: { id: true, name: true },
    });

    return Promise.all(
      departments.map(async (dept) => ({
        department: dept.name,
        count: await this.prisma.complaint.count({
          where: { department_id: dept.id, deleted_at: null },
        }),
      })),
    );
  }

  private async getByMonth() {
    const complaints = await this.prisma.complaint.findMany({
      where: { deleted_at: null },
      select: { created_at: true },
    });

    const monthMap: Record<string, number> = {};
    for (const c of complaints) {
      const key = `${c.created_at.getFullYear()}-${String(c.created_at.getMonth() + 1).padStart(2, '0')}`;
      monthMap[key] = (monthMap[key] ?? 0) + 1;
    }

    return Object.entries(monthMap)
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }

  private async getAvgResolutionTime() {
    const resolved = await this.prisma.complaint.findMany({
      where: { status: 'resolved', resolved_at: { not: null }, deleted_at: null },
      select: { created_at: true, resolved_at: true },
    });

    if (resolved.length === 0) return 0;

    const totalHours = resolved.reduce((sum, c) => {
      const diff = c.resolved_at!.getTime() - c.created_at.getTime();
      return sum + diff / (1000 * 60 * 60);
    }, 0);

    return Math.round(totalHours / resolved.length);
  }

  private async getEmployeePerformance() {
    const employees = await this.prisma.user.findMany({
      where: {
        deleted_at: null,
        user_roles: { some: { role: { name: 'EMPLOYEE' } } },
      },
      select: { id: true, username: true },
    });

    return Promise.all(
      employees.map(async (emp) => {
        const [total, resolved] = await Promise.all([
          this.prisma.complaint.count({ where: { employee_id: emp.id, deleted_at: null } }),
          this.prisma.complaint.count({ where: { employee_id: emp.id, status: 'resolved', deleted_at: null } }),
        ]);
        return { employee: emp.username, total_assigned: total, resolved };
      }),
    );
  }

  private async getDepartmentPerformance() {
    const departments = await this.prisma.department.findMany({
      where: { deleted_at: null },
      select: { id: true, name: true },
    });

    return Promise.all(
      departments.map(async (dept) => {
        const [total, resolved, pending] = await Promise.all([
          this.prisma.complaint.count({ where: { department_id: dept.id, deleted_at: null } }),
          this.prisma.complaint.count({ where: { department_id: dept.id, status: 'resolved', deleted_at: null } }),
          this.prisma.complaint.count({
            where: {
              department_id: dept.id,
              status: { in: ['submitted', 'assigned', 'in_progress'] },
              deleted_at: null,
            },
          }),
        ]);
        return { department: dept.name, total, resolved, pending };
      }),
    );
  }
}
