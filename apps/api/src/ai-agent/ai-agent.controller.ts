import { Body, Controller, Post } from '@nestjs/common';
import { AiChatRequestInput, AiChatRequestSchema } from '@propflow/shared';
import { Public } from '../auth/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AiAgentService } from './ai-agent.service';

@Controller('api/v1/ai')
export class AiAgentController {
  constructor(private readonly aiAgentService: AiAgentService) {}

  @Public()
  @Post('chat')
  chat(@Body(new ZodValidationPipe(AiChatRequestSchema)) body: AiChatRequestInput) {
    return this.aiAgentService.chat(body);
  }
}
