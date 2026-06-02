import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { FeedbackService } from './feedback.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Feedback')
@Controller('complaints/:complaintId/feedback')
export class FeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  @Post()
  @Roles('RESIDENT')
  @ApiOperation({ summary: 'Submit feedback for a resolved complaint' })
  create(
    @Param('complaintId') complaintId: string,
    @Body() dto: CreateFeedbackDto,
    @CurrentUser() user: any,
  ) {
    return this.feedbackService.create(complaintId, dto, user.sub);
  }

  @Get()
  @ApiOperation({ summary: 'Get feedback for a complaint' })
  findOne(@Param('complaintId') complaintId: string) {
    return this.feedbackService.findOne(complaintId);
  }
}
