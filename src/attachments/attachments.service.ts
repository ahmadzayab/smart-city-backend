import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttachmentType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const MIME_TYPE_MAP: Record<string, AttachmentType> = {
  'image/jpeg': AttachmentType.image,
  'image/png': AttachmentType.image,
  'image/gif': AttachmentType.image,
  'image/webp': AttachmentType.image,
  'video/mp4': AttachmentType.video,
  'video/mpeg': AttachmentType.video,
  'video/quicktime': AttachmentType.video,
  'application/pdf': AttachmentType.document,
  'application/msword': AttachmentType.document,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': AttachmentType.document,
};

@Injectable()
export class AttachmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async upload(complaintId: string, files: Express.Multer.File[]) {
    const complaint = await this.prisma.complaint.findFirst({
      where: { id: complaintId, deleted_at: null },
    });
    if (!complaint) throw new NotFoundException('Complaint not found');
    if (!files || files.length === 0) throw new BadRequestException('No files provided');

    const attachments = await Promise.all(
      files.map((file) => {
        const file_type = MIME_TYPE_MAP[file.mimetype];
        if (!file_type) throw new BadRequestException(`Unsupported file type: ${file.mimetype}`);

        const file_url = `/uploads/${file.filename}`;
        return this.prisma.complaintAttachment.create({
          data: { complaint_id: complaintId, file_url, file_type },
        });
      }),
    );

    return attachments;
  }

  async findAll(complaintId: string) {
    const complaint = await this.prisma.complaint.findFirst({
      where: { id: complaintId, deleted_at: null },
    });
    if (!complaint) throw new NotFoundException('Complaint not found');

    return this.prisma.complaintAttachment.findMany({
      where: { complaint_id: complaintId },
      orderBy: { uploaded_at: 'desc' },
    });
  }

  async remove(attachmentId: string) {
    const attachment = await this.prisma.complaintAttachment.findUnique({
      where: { id: attachmentId },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');

    await this.prisma.complaintAttachment.delete({ where: { id: attachmentId } });
    return { message: 'Attachment deleted' };
  }
}
