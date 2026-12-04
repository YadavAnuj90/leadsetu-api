import { Logger, OnModuleInit } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { InboxService } from './inbox.service';

export type InboxRealtimeEventType =
  | 'message.inbound'
  | 'message.outbound'
  | 'message.whisper'
  | 'message.status'
  | 'conversation.updated';

interface ThreadPresenceEntry {
  tenantId: string;
  userId: string;
  userName: string;
  conversationId: string;
  isTyping: boolean;
  updatedAt: number;
}

function tenantRoom(tenantId: string): string {
  return `tenant:${tenantId}`;
}

@WebSocketGateway({
  namespace: '/inbox',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class InboxGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(InboxGateway.name);
  private readonly threadPresence = new Map<string, ThreadPresenceEntry>();

  constructor(private readonly inboxService: InboxService) {}

  onModuleInit() {
    this.inboxService.registerRealtimeEmitter(
      (tenantId, conversation, eventType) => {
        this.broadcastConversationUpdate(tenantId, conversation, eventType);
      },
    );
  }

  private extractHandshakeToken(client: Socket): string {
    const authToken = client.handshake?.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.replace(/^Bearer\s+/i, '').trim();
    }
    const authHeader = client.handshake?.headers?.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    const queryToken = client.handshake?.query?.token;
    if (typeof queryToken === 'string' && queryToken.trim()) {
      return queryToken.replace(/^Bearer\s+/i, '').trim();
    }
    return '';
  }

  async handleConnection(client: Socket) {
    try {
      const token = this.extractHandshakeToken(client);
      if (!token) {
        client.disconnect(true);
        return;
      }
      const auth = await this.inboxService.verifyAuth(`Bearer ${token}`);
      const socketData = client.data as {
        tenantId?: string;
        userId?: string;
        userName?: string;
      };
      socketData.tenantId = auth.tenantId;
      socketData.userId = auth.userId;
      socketData.userName = auth.name || auth.email;

      await client.join(tenantRoom(auth.tenantId));
      client.emit('inbox:connected', {
        tenantId: auth.tenantId,
        userId: auth.userId,
        timestamp: new Date().toISOString(),
      });
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    const existing = this.threadPresence.get(client.id);
    if (existing) {
      this.threadPresence.delete(client.id);
      this.broadcastThreadPresence(existing.tenantId, existing.conversationId);
    }
  }

  private broadcastThreadPresence(tenantId: string, conversationId: string) {
    try {
      if (!this.server || !tenantId || !conversationId) return;
      const now = Date.now();
      const byUser = new Map<
        string,
        { userId: string; name: string; isTyping: boolean }
      >();

      for (const entry of this.threadPresence.values()) {
        if (
          entry.tenantId !== tenantId ||
          entry.conversationId !== conversationId
        ) {
          continue;
        }
        const typingFresh = entry.isTyping && now - entry.updatedAt < 15000;
        const prev = byUser.get(entry.userId);
        byUser.set(entry.userId, {
          userId: entry.userId,
          name: entry.userName,
          isTyping: Boolean(prev?.isTyping || typingFresh),
        });
      }

      this.server.to(tenantRoom(tenantId)).emit('inbox:thread_presence', {
        conversationId,
        viewers: Array.from(byUser.values()),
        timestamp: new Date().toISOString(),
      });
    } catch {
      // ignore socket presence broadcast errors
    }
  }

  @SubscribeMessage('inbox:join_thread')
  handleJoinThread(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId?: string },
  ) {
    const socketData = client.data as {
      tenantId?: string;
      userId?: string;
      userName?: string;
    };
    const conversationId = String(body?.conversationId || '').trim();
    if (!socketData.tenantId || !socketData.userId || !conversationId) return;

    const prev = this.threadPresence.get(client.id);
    if (prev && prev.conversationId !== conversationId) {
      this.threadPresence.delete(client.id);
      this.broadcastThreadPresence(prev.tenantId, prev.conversationId);
    }

    this.threadPresence.set(client.id, {
      tenantId: socketData.tenantId,
      userId: socketData.userId,
      userName: socketData.userName || 'Teammate',
      conversationId,
      isTyping: false,
      updatedAt: Date.now(),
    });
    this.broadcastThreadPresence(socketData.tenantId, conversationId);
  }

  @SubscribeMessage('inbox:leave_thread')
  handleLeaveThread(
    @ConnectedSocket() client: Socket,
    @MessageBody() body?: { conversationId?: string },
  ) {
    const existing = this.threadPresence.get(client.id);
    if (!existing) return;
    if (
      body?.conversationId &&
      existing.conversationId !== body.conversationId
    ) {
      return;
    }
    this.threadPresence.delete(client.id);
    this.broadcastThreadPresence(existing.tenantId, existing.conversationId);
  }

  @SubscribeMessage('inbox:typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId?: string; isTyping?: boolean },
  ) {
    const socketData = client.data as {
      tenantId?: string;
      userId?: string;
      userName?: string;
    };
    const conversationId = String(body?.conversationId || '').trim();
    if (!socketData.tenantId || !socketData.userId || !conversationId) return;

    this.threadPresence.set(client.id, {
      tenantId: socketData.tenantId,
      userId: socketData.userId,
      userName: socketData.userName || 'Teammate',
      conversationId,
      isTyping: Boolean(body?.isTyping),
      updatedAt: Date.now(),
    });
    this.broadcastThreadPresence(socketData.tenantId, conversationId);
  }

  broadcastConversationUpdate(
    tenantId: string,
    conversation: Record<string, unknown>,
    eventType: InboxRealtimeEventType,
  ) {
    try {
      if (!this.server || !tenantId) return;
      this.server.to(tenantRoom(tenantId)).emit('inbox:conversation_updated', {
        eventType,
        conversation,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      this.logger.warn(
        `Failed to broadcast inbox update (${tenantId}): ${
          err instanceof Error ? err.message : 'unknown'
        }`,
      );
    }
  }

  emitConversationUpdated(
    tenantId: string,
    conversation: Record<string, unknown>,
    eventType: InboxRealtimeEventType,
  ) {
    this.broadcastConversationUpdate(tenantId, conversation, eventType);
  }

  emitWhatsappPermissionUpdated(
    tenantId: string,
    payload: Record<string, unknown>,
  ) {
    try {
      if (!this.server || !tenantId) return;
      const eventPayload = {
        ...payload,
        timestamp: new Date().toISOString(),
      };
      this.server
        .to(tenantRoom(tenantId))
        .emit('whatsapp_call_permission_updated', eventPayload);
      this.server
        .to(tenantRoom(tenantId))
        .emit('inbox:whatsapp_call_permission_updated', eventPayload);
    } catch (err) {
      this.logger.warn(
        `Failed to broadcast WhatsApp call permission update (${tenantId}): ${
          err instanceof Error ? err.message : 'unknown'
        }`,
      );
    }
  }

  emitIncomingWhatsappCall(
    tenantId: string,
    payload: Record<string, unknown>,
  ) {
    try {
      if (!this.server || !tenantId) return;
      const eventPayload = {
        ...payload,
        timestamp: new Date().toISOString(),
      };
      this.server
        .to(tenantRoom(tenantId))
        .emit('incoming_whatsapp_call', eventPayload);
      this.server
        .to(tenantRoom(tenantId))
        .emit('inbox:incoming_whatsapp_call', eventPayload);
    } catch (err) {
      this.logger.warn(
        `Failed to broadcast incoming WhatsApp call (${tenantId}): ${
          err instanceof Error ? err.message : 'unknown'
        }`,
      );
    }
  }

  emitWhatsappCallStatusUpdated(
    tenantId: string,
    payload: Record<string, unknown>,
  ) {
    try {
      if (!this.server || !tenantId) return;
      const eventPayload = {
        ...payload,
        timestamp: new Date().toISOString(),
      };
      this.server
        .to(tenantRoom(tenantId))
        .emit('whatsapp_call_status_updated', eventPayload);
      this.server
        .to(tenantRoom(tenantId))
        .emit('inbox:whatsapp_call_status_updated', eventPayload);
    } catch (err) {
      this.logger.warn(
        `Failed to broadcast WhatsApp call status update (${tenantId}): ${
          err instanceof Error ? err.message : 'unknown'
        }`,
      );
    }
  }

  emitWhatsappWalletUpdated(
    tenantId: string,
    payload: Record<string, unknown>,
  ) {
    try {
      if (!this.server || !tenantId) return;
      const eventPayload = {
        ...payload,
        timestamp: new Date().toISOString(),
      };
      this.server
        .to(tenantRoom(tenantId))
        .emit('whatsapp_wallet_updated', eventPayload);
      this.server
        .to(tenantRoom(tenantId))
        .emit('inbox:whatsapp_wallet_updated', eventPayload);
    } catch (err) {
      this.logger.warn(
        `Failed to broadcast WhatsApp wallet update (${tenantId}): ${
          err instanceof Error ? err.message : 'unknown'
        }`,
      );
    }
  }
}
