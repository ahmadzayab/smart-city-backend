import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString } from 'class-validator';

export class UpdateDueDateDto {
  @ApiProperty({ example: '2026-07-01T00:00:00.000Z' })
  @IsDateString()
  due_at: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  remarks?: string;
}
