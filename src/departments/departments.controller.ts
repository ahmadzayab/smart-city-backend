import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import { AddStaffDto } from './dto/add-staff.dto';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('Departments')
@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Post()
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Create department' })
  create(@Body() dto: CreateDepartmentDto) {
    return this.departmentsService.create(dto);
  }

  @Get()
  @Roles('SUPER_ADMIN', 'DEPARTMENT_ADMIN')
  @ApiOperation({ summary: 'Get all departments' })
  findAll() {
    return this.departmentsService.findAll();
  }

  @Get(':id')
  @Roles('SUPER_ADMIN', 'DEPARTMENT_ADMIN')
  @ApiOperation({ summary: 'Get department by ID' })
  findOne(@Param('id') id: string) {
    return this.departmentsService.findOne(id);
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Update department' })
  update(@Param('id') id: string, @Body() dto: UpdateDepartmentDto) {
    return this.departmentsService.update(id, dto);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Soft delete department' })
  remove(@Param('id') id: string) {
    return this.departmentsService.remove(id);
  }

  @Post(':id/staff')
  @Roles('SUPER_ADMIN', 'DEPARTMENT_ADMIN')
  @ApiOperation({ summary: 'Add staff to department' })
  addStaff(@Param('id') id: string, @Body() dto: AddStaffDto) {
    return this.departmentsService.addStaff(id, dto);
  }

  @Delete(':id/staff/:userId')
  @Roles('SUPER_ADMIN', 'DEPARTMENT_ADMIN')
  @ApiOperation({ summary: 'Remove staff from department' })
  removeStaff(@Param('id') id: string, @Param('userId') userId: string) {
    return this.departmentsService.removeStaff(id, userId);
  }

  @Get(':id/staff')
  @Roles('SUPER_ADMIN', 'DEPARTMENT_ADMIN')
  @ApiOperation({ summary: 'Get all staff in department' })
  getStaff(@Param('id') id: string) {
    return this.departmentsService.getStaff(id);
  }
}
