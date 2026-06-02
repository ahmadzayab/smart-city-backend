import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ComplaintsService } from './complaints.service';
import { CreateComplaintDto } from './dto/create-complaint.dto';
import { UpdateComplaintDto } from './dto/update-complaint.dto';
import { AssignComplaintDto } from './dto/assign-complaint.dto';
import { ChangeComplaintStatusDto } from './dto/change-status.dto';
import { UpdatePriorityDto } from './dto/update-priority.dto';
import { UpdateDueDateDto } from './dto/update-due-date.dto';
import { ReopenComplaintDto } from './dto/reopen-complaint.dto';
import { QueryComplaintDto } from './dto/query-complaint.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Complaints')
@Controller('complaints')
export class ComplaintsController {
  constructor(private readonly complaintsService: ComplaintsService) {}

  @Post()
  @Roles('RESIDENT', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Create a new complaint' })
  create(@Body() dto: CreateComplaintDto, @CurrentUser() user: any) {
    return this.complaintsService.create(dto, user.sub);
  }

  @Get()
  @Roles('SUPER_ADMIN', 'DEPARTMENT_ADMIN')
  @ApiOperation({ summary: 'Get all complaints (admin)' })
  findAll(@Query() query: QueryComplaintDto) {
    return this.complaintsService.findAll(query);
  }

  @Get('my')
  @Roles('RESIDENT')
  @ApiOperation({ summary: 'Get my complaints (resident)' })
  findMy(@CurrentUser() user: any, @Query() query: QueryComplaintDto) {
    return this.complaintsService.findMyComplaints(user.sub, query);
  }

  @Get('department/:departmentId')
  @Roles('SUPER_ADMIN', 'DEPARTMENT_ADMIN')
  @ApiOperation({ summary: 'Get complaints by department' })
  findByDepartment(
    @Param('departmentId') departmentId: string,
    @Query() query: QueryComplaintDto,
  ) {
    return this.complaintsService.findByDepartment(departmentId, query);
  }

  @Get('employee/:employeeId')
  @Roles('SUPER_ADMIN', 'DEPARTMENT_ADMIN', 'EMPLOYEE')
  @ApiOperation({ summary: 'Get complaints assigned to an employee' })
  findByEmployee(
    @Param('employeeId') employeeId: string,
    @Query() query: QueryComplaintDto,
  ) {
    return this.complaintsService.findByEmployee(employeeId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get complaint by ID' })
  findOne(@Param('id') id: string) {
    return this.complaintsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update complaint details' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateComplaintDto,
    @CurrentUser() user: any,
  ) {
    return this.complaintsService.update(id, dto, user.sub, user.roles);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete complaint' })
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.complaintsService.remove(id, user.sub, user.roles);
  }

  @Post(':id/assign')
  @Roles('DEPARTMENT_ADMIN', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Assign complaint to an employee' })
  assign(
    @Param('id') id: string,
    @Body() dto: AssignComplaintDto,
    @CurrentUser() user: any,
  ) {
    return this.complaintsService.assign(id, dto, user.sub);
  }

  @Patch(':id/status')
  @Roles('DEPARTMENT_ADMIN', 'EMPLOYEE', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Change complaint status' })
  changeStatus(
    @Param('id') id: string,
    @Body() dto: ChangeComplaintStatusDto,
    @CurrentUser() user: any,
  ) {
    return this.complaintsService.changeStatus(id, dto, user.sub, user.roles);
  }

  @Patch(':id/priority')
  @Roles('DEPARTMENT_ADMIN', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Update complaint priority' })
  updatePriority(
    @Param('id') id: string,
    @Body() dto: UpdatePriorityDto,
    @CurrentUser() user: any,
  ) {
    return this.complaintsService.updatePriority(id, dto, user.sub);
  }

  @Patch(':id/due-date')
  @Roles('DEPARTMENT_ADMIN', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Update complaint due date' })
  updateDueDate(
    @Param('id') id: string,
    @Body() dto: UpdateDueDateDto,
    @CurrentUser() user: any,
  ) {
    return this.complaintsService.updateDueDate(id, dto, user.sub);
  }

  @Patch(':id/reopen')
  @Roles('RESIDENT')
  @ApiOperation({ summary: 'Reopen a resolved complaint' })
  reopen(
    @Param('id') id: string,
    @Body() dto: ReopenComplaintDto,
    @CurrentUser() user: any,
  ) {
    return this.complaintsService.reopen(id, dto, user.sub);
  }

  @Get(':id/logs')
  @ApiOperation({ summary: 'Get audit logs for a complaint' })
  getLogs(@Param('id') id: string) {
    return this.complaintsService.getLogs(id);
  }
}
