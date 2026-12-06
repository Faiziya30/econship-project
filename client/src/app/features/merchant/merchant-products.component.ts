import { CommonModule, CurrencyPipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CatalogProduct } from '../../core/models/product.models';
import { MerchantProductInput, ProductService } from '../../core/services/product.service';
import { errorMessage } from '../../core/utils/error-message';

@Component({
  selector: 'app-merchant-products',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, FormsModule],
  template: `
    <section class="page-heading"><div><p class="eyebrow">STORE CATALOGUE</p><h1>Products</h1><p>Create listings, update stock and control what is published.</p></div><button class="button button-green" type="button" (click)="showForm = !showForm">{{ showForm ? 'Close form' : 'Add product' }}</button></section>
    <p *ngIf="error" class="form-error" role="alert">{{ error }}</p>
    <form *ngIf="showForm" class="merchant-product-form" (ngSubmit)="save()">
      <label>Product title<input name="title" [(ngModel)]="draft.title" required maxlength="180" /></label>
      <label>Category<input name="category" [(ngModel)]="draft.category" required /></label>
      <label>Brand<input name="brand" [(ngModel)]="draft.brand" /></label>
      <label>Price (INR)<input name="price" type="number" min="0" [(ngModel)]="draft.price" required /></label>
      <label>MRP (INR)<input name="mrp" type="number" min="0" [(ngModel)]="draft.mrp" required /></label>
      <label>Stock<input name="stock" type="number" min="0" step="1" [(ngModel)]="draft.stock" required /></label>
      <label class="wide">Image URL<input name="image" type="url" [(ngModel)]="imageUrl" placeholder="https://…" /></label>
      <label class="wide">Description<textarea name="description" rows="3" [(ngModel)]="draft.description" required maxlength="5000"></textarea></label>
      <button class="button button-green" type="submit" [disabled]="saving">{{ saving ? 'Saving…' : 'Create draft' }}</button>
    </form>
    <div class="merchant-product-toolbar"><label>Status <select [(ngModel)]="status" (change)="load()"><option value="">All</option><option value="active">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select></label><button class="button button-outline" type="button" (click)="load()">Refresh</button></div>
    <p *ngIf="loading" role="status">Loading products…</p>
    <section *ngIf="!loading && !products.length" class="empty-state"><h2>Your catalogue is ready for its first listing</h2><p>Add clear product details and keep stock accurate so shoppers know what is available.</p></section>
    <div *ngIf="products.length" class="merchant-product-table-wrap"><table class="merchant-product-table"><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      <tr *ngFor="let product of products"><td><div class="merchant-product-title"><img [src]="product.imageUrl" [alt]="product.name" loading="lazy" /><span><b>{{ product.name }}</b><small>{{ product.category }}</small></span></div></td><td>{{ product.price | currency:'INR':'symbol':'1.0-0' }}</td><td><button type="button" class="stock-adjust" [disabled]="saving" (click)="adjustStock(product, -1)" aria-label="Reduce stock by one">−</button><b>{{ product.stock ?? 0 }}</b><button type="button" class="stock-adjust" [disabled]="saving" (click)="adjustStock(product, 1)" aria-label="Increase stock by one">+</button></td><td>{{ productStatus(product) }}</td><td class="product-row-actions"><button type="button" (click)="setStatus(product, productStatus(product) === 'active' ? 'draft' : 'active')">{{ productStatus(product) === 'active' ? 'Unpublish' : 'Publish' }}</button><button type="button" (click)="deleteProduct(product)">Delete</button></td></tr>
    </tbody></table></div>
    <nav *ngIf="pages > 1" class="catalog-pagination" aria-label="Product pages"><button type="button" [disabled]="page <= 1" (click)="load(page - 1)">Previous</button><span>Page {{ page }} of {{ pages }}</span><button type="button" [disabled]="page >= pages" (click)="load(page + 1)">Next</button></nav>
  `,
  styles: [`
    .merchant-product-form{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:20px 0;padding:20px;border:1px solid var(--line,#e2e8eb);border-radius:14px;background:var(--surface,#fff)}.merchant-product-form label,.merchant-product-toolbar label{display:grid;gap:6px;font-size:13px;font-weight:600;color:var(--muted,#4b5b6e)}.merchant-product-form input,.merchant-product-form textarea,.merchant-product-toolbar select{width:100%;padding:11px 12px;border:1px solid var(--line,#d5dde2);border-radius:8px;background:var(--surface,#fff);color:inherit}.merchant-product-form .wide{grid-column:span 3}.merchant-product-toolbar{display:flex;gap:12px;align-items:end;margin:22px 0}.merchant-product-table-wrap{overflow:auto;border:1px solid var(--line,#e1e6e9);border-radius:12px;background:var(--surface,#fff)}.merchant-product-table{width:100%;border-collapse:collapse;min-width:700px}.merchant-product-table th,.merchant-product-table td{text-align:left;padding:14px;border-bottom:1px solid var(--line,#edf0f2)}.merchant-product-title{display:flex;align-items:center;gap:10px}.merchant-product-title img{width:48px;height:48px;object-fit:cover;border-radius:8px}.merchant-product-title small{display:block;color:var(--muted,#4b5b6e);margin-top:4px}.stock-adjust{width:30px;height:30px;margin:0 8px;border:1px solid var(--line,#dce2e6);border-radius:7px;background:transparent;color:inherit}.product-row-actions{display:flex;gap:8px}.product-row-actions button{border:0;background:transparent;color:var(--emerald-text,#08734f);font-weight:600;cursor:pointer}@media(max-width:760px){.merchant-product-form{grid-template-columns:1fr}.merchant-product-form .wide{grid-column:auto}}
  `]
})
export class MerchantProductsComponent implements OnInit {
  products: CatalogProduct[] = [];
  page = 1;
  pages = 1;
  status = '';
  loading = true;
  saving = false;
  showForm = false;
  error = '';
  imageUrl = '';
  draft: MerchantProductInput = { title: '', category: '', description: '', price: 0, mrp: 0, stock: 0, status: 'draft' };

  constructor(private readonly service: ProductService, private readonly cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.load();
  }

  load(page = 1): void {
    this.loading = true;
    this.service.merchantProducts(page, this.status).subscribe({
      next: (result) => {
        this.products = result.products;
        this.page = result.pagination.page;
        this.pages = result.pagination.pages;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        this.error = errorMessage(error, 'Your products could not be loaded.');
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  save(): void {
    this.saving = true;
    this.error = '';
    this.service.createMerchantProduct({ ...this.draft, images: this.imageUrl.trim() ? [this.imageUrl.trim()] : [], status: 'draft' }).subscribe({
      next: () => {
        this.saving = false;
        this.showForm = false;
        this.draft = { title: '', category: '', description: '', price: 0, mrp: 0, stock: 0, status: 'draft' };
        this.imageUrl = '';
        this.load(1);
      },
      error: (error: unknown) => {
        this.error = errorMessage(error, 'Product could not be saved.');
        this.saving = false;
        this.cdr.markForCheck();
      }
    });
  }

  productStatus(product: CatalogProduct): string {
    return product.status || 'draft';
  }

  adjustStock(product: CatalogProduct, adjustment: number): void {
    if ((product.stock ?? 0) + adjustment < 0) return;
    this.saving = true;
    this.service.adjustMerchantStock(product.id, adjustment).subscribe({
      next: () => { this.saving = false; this.load(this.page); },
      error: (error: unknown) => { this.error = errorMessage(error, 'Stock could not be updated.'); this.saving = false; this.cdr.markForCheck(); }
    });
  }

  setStatus(product: CatalogProduct, status: 'active' | 'draft'): void {
    this.saving = true;
    this.service.updateMerchantProduct(product.id, { status }).subscribe({
      next: () => { this.saving = false; this.load(this.page); },
      error: (error: unknown) => { this.error = errorMessage(error, 'Product status could not be changed.'); this.saving = false; this.cdr.markForCheck(); }
    });
  }

  deleteProduct(product: CatalogProduct): void {
    if (!confirm(`Delete "${product.name}" from your catalogue? This cannot be undone.`)) return;
    this.saving = true;
    this.service.deleteMerchantProduct(product.id).subscribe({
      next: () => { this.saving = false; this.load(this.page); },
      error: (error: unknown) => { this.error = errorMessage(error, 'Product could not be deleted.'); this.saving = false; this.cdr.markForCheck(); }
    });
  }
}
