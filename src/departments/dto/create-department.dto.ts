import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';

export class CreateDepartmentDto {
  @ApiProperty({ example: 'Water Supply' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'WS' })
  @IsString()
  @Length(2, 10)
  code: string;
}
