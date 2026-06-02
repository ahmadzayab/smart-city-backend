import { Module } from '@nestjs/common';
import { AttachmentsService } from './attachments.service';
import { AttachmentsController, AttachmentDeleteController } from './attachments.controller';

@Module({
  providers: [AttachmentsService],
  controllers: [AttachmentsController, AttachmentDeleteController],
})
export class AttachmentsModule {}
