import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ComplaintStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  async create(complaintId: string, dto: CreateFeedbackDto, userId: string) {
    const complaint = await this.prisma.complaint.findFirst({
      where: { id: complaintId, deleted_at: null },
    });
    if (!complaint) throw new NotFoundException('Complaint not found');

    if (complaint.resident_id !== userId) {
      throw new ForbiddenException('Only the complaint owner can submit feedback');
    }
    if (complaint.status !== ComplaintStatus.resolved) {
      throw new BadRequestException('Feedback can only be submitted for resolved complaints');
    }

    const existing = await this.prisma.residentFeedback.findUnique({
      where: { complaint_id: complaintId },
    });
    if (existing) throw new ConflictException('Feedback already submitted for this complaint');

    return this.prisma.residentFeedback.create({
      data: {
        complaint_id: complaintId,
        user_id: userId,
        rating: dto.rating,
        comments: dto.comments,
      },
    });
  }

  async findOne(complaintId: string) {
    const feedback = await this.prisma.residentFeedback.findUnique({
      where: { complaint_id: complaintId },
      include: {
        user: { select: { id: true, username: true } },
      },
    });
    if (!feedback) throw new NotFoundException('No feedback found for this complaint');
    return feedback;
  }
}
