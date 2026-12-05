import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnDestroy, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ChatService } from '../../core/services/chat.service';

interface ChatLine {
  role: 'assistant' | 'customer';
  text: string;
  score?: number;
}

@Component({
  selector: 'app-chatbot-dock',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <aside class="chatbot-dock workspace-copilot" [class.open]="isOpen">
      <button class="chat-launcher" type="button" [attr.aria-expanded]="isOpen" aria-controls="score-copilot-drawer" (click)="isOpen = !isOpen">
        <span class="chat-launcher-icon"><svg class="icon" aria-hidden="true"><use href="#icon-sparkles" /></svg></span><span class="chat-launcher-copy"><b>Score Copilot</b><small>{{ socketError ? 'Connection issue' : 'Your profile, explained' }}</small></span><span class="chat-launcher-toggle"><svg class="icon" aria-hidden="true"><use [attr.href]="isOpen ? '#icon-chevron-down' : '#icon-chevron-up'" /></svg></span>
      </button>
      <section *ngIf="isOpen" id="score-copilot-drawer" class="chat-window" role="dialog" aria-label="Score Copilot chat">
        <header class="chat-window-head"><span class="chat-avatar"><svg class="icon" aria-hidden="true"><use href="#icon-sparkles" /></svg></span><div><b>Score Copilot</b><small><i></i> TradeTrust profile assistant</small></div><button type="button" aria-label="Close assistant" (click)="isOpen = false"><svg class="icon" aria-hidden="true"><use href="#icon-x" /></svg></button></header>
        <div class="chat-messages" #messageList aria-live="polite">
          <div class="chat-welcome"><p class="eyebrow">YOUR FINANCIAL COPILOT</p><p>Ask about your score, profile signals, or payment options. Suggestions to get started:</p>
            <div class="copilot-suggestions"><button type="button" (click)="send('What can help improve my profile?')">How can I improve my profile?</button><button type="button" (click)="send('What influenced my latest score?')">What influenced my score?</button><button type="button" (click)="send('Explain my installment options')">Explain my payment options</button></div>
          </div>
          <article *ngFor="let message of messages" class="chat-message" [class.customer-message]="message.role === 'customer'"><span>{{ message.text }}</span><small *ngIf="message.score !== undefined">Current profile score: {{ message.score }}</small></article>
          <p *ngIf="sending" class="chat-typing"><i></i><i></i><i></i><span>Checking your profile…</span></p>
          <p *ngIf="socketError" class="chat-error" role="alert">{{ socketError }}</p>
        </div>
        <form class="chat-compose" (ngSubmit)="send()"><input name="prompt" [(ngModel)]="prompt" maxlength="1000" placeholder="Ask about your credit profile…" aria-label="Message Score Copilot" /><button type="submit" [disabled]="!prompt.trim()" aria-label="Send message"><svg class="icon" aria-hidden="true"><use href="#icon-send" /></svg></button></form>
        <p class="chat-disclaimer">Personalized guidance, not financial advice.</p>
      </section>
    </aside>
  `
})
export class ChatbotDockComponent implements OnInit, OnDestroy {
  private readonly destroyRef = inject(DestroyRef);
  readonly messages: ChatLine[] = [];
  isOpen = false;
  prompt = '';
  sending = false;
  socketError = '';

  constructor(
    private readonly auth: AuthService,
    private readonly chat: ChatService
  ) {}

  ngOnInit(): void {
    const token = this.auth.token();
    const customerId = this.auth.customerId();
    if (!token || !customerId) {
      this.socketError = 'A customer session is required to connect.';
      return;
    }
    this.chat.connect(token, customerId);
    this.chat.replies.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((reply) => {
      this.messages.push({
        role: 'assistant',
        text: reply.text,
        score: reply.score?.score
      });
      this.sending = false;
      this.socketError = '';
    });
    this.chat.errors.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((message) => {
      this.socketError = message;
      this.sending = false;
    });
  }

  ngOnDestroy(): void {
    this.chat.disconnect();
  }

  send(suggestedPrompt?: string): void {
    const text = (suggestedPrompt ?? this.prompt).trim();
    if (!text) return;
    this.messages.push({ role: 'customer', text });
    this.prompt = '';
    this.sending = true;
    this.socketError = '';
    this.chat.send(text);
  }
}
