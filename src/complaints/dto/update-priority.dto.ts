import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PriorityLevel } from '@prisma/client';

export class UpdatePriorityDto {
  @ApiProperty({ enum: PriorityLevel })
  @IsEnum(PriorityLevel)
  priority: PriorityLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  remarks?: string;
}
