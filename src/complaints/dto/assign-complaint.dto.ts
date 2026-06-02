import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class AssignComplaintDto {
  @ApiProperty({ example: 'uuid-of-employee' })
  @IsUUID()
  employee_id: string;

  @ApiProperty({ example: 'uuid-of-department' })
  @IsUUID()
  department_id: string;

  @ApiPropertyOptional({ example: 'Assigned to field team' })
  @IsOptional()
  @IsString()
  remarks?: string;
}
