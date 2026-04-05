import { Controller, Get, Post, Put, Body, Param } from '@nestjs/common';
import { SupportService } from './support.service';

@Controller('support')
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Get('conversations')
  getConversations() {
    return this.support.getConversations();
  }

  @Get('messages/:tenantId')
  getMessages(@Param('tenantId') tenantId: string) {
    return this.support.getMessages(tenantId);
  }

  @Get('unread')
  getUnread() {
    return this.support.getUnreadCount().then(count => ({ count }));
  }

  @Post('messages')
  sendMessage(@Body() body: { tenantId: string; tenantName: string; content: string; fromAdmin?: boolean }) {
    return this.support.sendMessage(body.tenantId, body.tenantName, body.content, body.fromAdmin ?? false);
  }

  @Put('read/:tenantId')
  markRead(@Param('tenantId') tenantId: string) {
    return this.support.markRead(tenantId).then(() => ({ ok: true }));
  }
}
