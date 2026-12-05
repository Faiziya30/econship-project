import { Injectable } from '@angular/core';
import { Socket, io } from 'socket.io-client';
import { Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ChatReply } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ChatService {
  readonly replies = new Subject<ChatReply>();
  readonly errors = new Subject<string>();
  private socket: Socket | null = null;
  private customerId: string | null = null;

  connect(token: string, customerId: string): void {
    this.disconnect();
    this.customerId = customerId;
    this.socket = io(environment.socketUrl, { auth: { token }, transports: ['websocket', 'polling'] });
    this.socket.on('chat:reply', (reply: ChatReply) => this.replies.next(reply));
    this.socket.on('chat:error', (error: { message?: string }) =>
      this.errors.next(error.message ?? 'The assistant could not complete that request.')
    );
    this.socket.on('connect_error', (error: Error) => this.errors.next(error.message));
  }

  send(prompt: string): boolean {
    if (!this.socket?.connected || !this.customerId) {
      this.errors.next('The assistant is reconnecting. Please try again in a moment.');
      return false;
    }
    this.socket.emit('chat:message', { prompt, customerId: this.customerId });
    return true;
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.customerId = null;
  }
}
