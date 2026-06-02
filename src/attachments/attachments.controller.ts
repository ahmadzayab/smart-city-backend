import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { AttachmentsService } from './attachments.service';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('Attachments')
@Controller('complaints/:complaintId/attachments')
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Post()
  @Roles('RESIDENT', 'EMPLOYEE', 'DEPARTMENT_ADMIN', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Upload attachments to a complaint (max 5 files)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FilesInterceptor('files', 5, {
      storage: diskStorage({
        destination: './uploads',
        filename: (_req, file, cb) => {
          cb(null, `${randomUUID()}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    }),
  )
  upload(
    @Param('complaintId') complaintId: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.attachmentsService.upload(complaintId, files);
  }

  @Get()
  @ApiOperation({ summary: 'Get all attachments for a complaint' })
  findAll(@Param('complaintId') complaintId: string) {
    return this.attachmentsService.findAll(complaintId);
  }
}

// Separate controller for delete (different route prefix)
@ApiTags('Attachments')
@Controller('attachments')
export class AttachmentDeleteController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Delete(':id')
  @Roles('DEPARTMENT_ADMIN', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Delete an attachment by ID' })
  remove(@Param('id') id: string) {
    return this.attachmentsService.remove(id);
  }
}
