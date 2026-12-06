import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';
import { CatalogProduct } from '../../core/models/product.models';

@Component({
  selector: 'app-wishlist',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, RouterLink],
  template: `
    <div class="page-view"><div class="page-heading"><div><p class="eyebrow">SAVED FOR LATER</p><h1>Your wishlist</h1></div></div>
      <p *ngIf="error" class="form-error" role="alert">{{ error }}</p>
      <section *ngIf="products.length" class="wishlist-grid"><article *ngFor="let product of products" class="wishlist-card">
        <img [src]="product.imageUrl" [alt]="product.name" />
        <div><a [routerLink]="['/products', product.slug]"><b>{{ product.name }}</b></a><strong>{{ product.price | currency:'INR':'symbol':'1.0-0' }}</strong>
        <div class="wishlist-actions"><button class="button button-green" type="button" (click)="moveToBag(product)">Move to bag</button><button class="text-link" type="button" (click)="remove(product)">Remove</button></div></div>
      </article></section>
      <div *ngIf="!products.length && !loading" class="empty-state"><h2>No saved products</h2><a class="button button-green" routerLink="/products">Explore products</a></div>
    </div>
  `,
  styles:[`.wishlist-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.wishlist-card{border:1px solid var(--line);border-radius:16px;padding:12px}.wishlist-card img{width:100%;height:180px;object-fit:cover;border-radius:12px}.wishlist-card>div{padding:10px}.wishlist-actions{display:flex;gap:8px;margin-top:12px}@media(max-width:700px){.wishlist-grid{grid-template-columns:1fr}}`]
})
export class WishlistComponent implements OnInit {
  products: CatalogProduct[] = [];
  loading = true;
  error = '';
  constructor(private readonly productsApi: ProductService, private readonly cart: CartService) {}
  ngOnInit(): void { this.load(); }
  load(): void { this.productsApi.wishlist().subscribe({ next:r=>{this.products=(r.products||[]).map((product:any)=>({...product,id:product._id||product.id,name:product.title||product.name||'Product',originalPrice:product.mrp||product.originalPrice||product.price,imageUrl:(product.images&&product.images[0])||product.imageUrl||''}));this.loading=false}, error:()=>{this.error='Wishlist could not be loaded.';this.loading=false} }); }
  moveToBag(product: CatalogProduct): void { this.cart.add(product); this.remove(product); }
  remove(product: CatalogProduct): void { this.productsApi.removeWishlist(product.id).subscribe({next:()=>this.load(),error:()=>this.error='Could not update wishlist.'}); }
}
