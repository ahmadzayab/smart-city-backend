import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ReopenComplaintDto {
  @ApiProperty({ example: 'Issue has reoccurred after the fix' })
  @IsString()
  @IsNotEmpty()
  remarks: string;
}
