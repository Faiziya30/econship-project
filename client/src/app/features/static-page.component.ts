import { Component } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-static-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="page-view static-page"><p class="eyebrow">TRUST & CLARITY</p><h1>{{ title }}</h1>
      <article class="static-content"><p *ngFor="let paragraph of paragraphs">{{ paragraph }}</p></article>
      <a class="button button-outline" routerLink="/">Back to TradeTrust</a>
    </div>
  `,
  styles:[`.static-content{max-width:760px;margin:24px 0}.static-content p{line-height:1.75}`]
})
export class StaticPageComponent {
  title=''; paragraphs:string[]=[];
  private readonly content:Record<string,{title:string;paragraphs:string[]}>={
    faq:{title:'Frequently asked questions',paragraphs:['TradeTrust is an Indian credit-aware marketplace. Your profile and score guide the pay-now, pay-later and installment choices shown at checkout.','A BNPL decision can be automatic, require merchant review or require a deposit. Reason codes explain what was considered.','Demo payments use test cards: 4242 4242 4242 4242 succeeds; the other documented test cards simulate failures.','For an unavailable payment option, try a lower-risk option or complete more responsible account activity over time.']},
    help:{title:'Help centre',paragraphs:['For order support, open your Orders page and use tracking or cancellation while the order is still eligible.','To request a return on a delivered item, explain the issue and submit the request from the order card.','The merchant receives the request and may approve or reject it. Approved returns restore eligible stock and credit where applicable.','For demo use, reset the marketplace from the Demo panel rather than changing production account records.']},
    terms:{title:'Terms of use',paragraphs:['TradeTrust is provided for demonstration and evaluation purposes. Credit limits, decisions and payment flows are illustrative and do not constitute a regulated loan offer.','Do not enter real card or financial information into the simulated gateway. Use only the test details provided in the demo.','Users are responsible for account activity, accurate delivery details and lawful use of the platform.','A real lending or payment provider would require additional agreements, KYC, compliance and transaction terms.']},
    privacy:{title:'Privacy',paragraphs:['TradeTrust stores account, order, score and merchant action records needed to operate this demo. Passwords are stored using password hashing.','The platform uses authenticated API requests and role checks for customer, merchant and administrator features.','Do not use real identity documents, banking credentials or production card details in demo environments.','Any deployment should review data retention, access controls and applicable Indian privacy requirements before collecting real user data.']},
    returns:{title:'Returns and refunds',paragraphs:['Return requests are available for eligible completed orders. Request a return from the customer Orders page and describe the item issue.','The owning merchant approves or rejects the request. Approval marks the order returned and begins the demo refund status.','Approved returns restock eligible items and restore reserved credit where the original order used BNPL or installments.','Refund settlement timing and courier collection depend on the merchant process and would require a real provider for production use.']},
    shipping:{title:'Shipping',paragraphs:['The demo uses merchant-managed delivery status: placed, accepted, packed, shipped and delivered.','Shipping is shown in the server-calculated checkout total and can be free when the configured subtotal threshold is reached.','Tracked couriers and final delivery partners are represented by test tracking IDs in the demo.','The platform does not dispatch real goods or calculate live courier rates in this demonstration.']}
  };
  constructor(route:ActivatedRoute){ const page=(route.snapshot.data['page']||'faq') as string; const value=this.content[page]||this.content['faq']; this.title=value.title; this.paragraphs=value.paragraphs; }
}
