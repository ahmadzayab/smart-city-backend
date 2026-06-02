import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AddStaffDto {
  @ApiProperty({ example: 'uuid-of-user' })
  @IsUUID()
  user_id: string;
}
