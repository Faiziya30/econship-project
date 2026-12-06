import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home.component').then((module) => module.HomeComponent),
    title: 'TradeTrust | Credit, made clearer'
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/auth.component').then((module) => module.AuthComponent),
    data: { mode: 'login' },
    title: 'Sign in | TradeTrust'
  },
  {
    path: 'signup',
    loadComponent: () => import('./features/auth/auth.component').then((module) => module.AuthComponent),
    data: { mode: 'signup' },
    title: 'Create account | TradeTrust'
  },
  {
    path: 'products',
    loadComponent: () => import('./features/shop/products.component').then((module) => module.ProductsComponent),
    title: 'Shop | TradeTrust'
  },
  {
    path: 'products/:slug',
    loadComponent: () => import('./features/shop/product-detail.component').then((module) => module.ProductDetailComponent),
    title: 'Product details | TradeTrust'
  },
  {
    path: 'store/:slug',
    loadComponent: () => import('./features/shop/store.component').then((module) => module.StoreComponent),
    title: 'TradeTrust store'
  },
  {
    path: 'cart',
    loadComponent: () => import('./features/shop/cart.component').then((module) => module.CartComponent),
    title: 'Your cart | TradeTrust'
  },
  {
    path: 'checkout',
    loadComponent: () => import('./features/shop/checkout.component').then((module) => module.CheckoutComponent),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['customer'] },
    title: 'Checkout | TradeTrust'
  },
  {
    path: 'order-success/:id',
    loadComponent: () => import('./features/shop/order-success.component').then((module) => module.OrderSuccessComponent),
    canActivate: [authGuard],
    title: 'Order confirmed | TradeTrust'
  },
  {
    path: 'workspace',
    loadComponent: () =>
      import('./layout/workspace-shell.component').then((module) => module.WorkspaceShellComponent),
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/customer/customer-dashboard.component').then((module) => module.CustomerDashboardComponent),
        canActivate: [roleGuard],
        data: { roles: ['customer'] },
        title: 'Overview | TradeTrust'
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./features/customer/credit-profile.component').then((module) => module.CreditProfileComponent),
        canActivate: [roleGuard],
        data: { roles: ['customer'] },
        title: 'Credit profile | TradeTrust'
      },
      {
        path: 'orders',
        loadComponent: () =>
          import('./features/customer/orders.component').then((module) => module.OrdersComponent),
        canActivate: [roleGuard],
        data: { roles: ['customer'] },
        title: 'Orders | TradeTrust'
      },
      {
        path: 'wishlist',
        loadComponent: () =>
          import('./features/customer/wishlist.component').then((module) => module.WishlistComponent),
        canActivate: [roleGuard],
        data: { roles: ['customer'] },
        title: 'Wishlist | TradeTrust'
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./features/customer/notifications.component').then((module) => module.NotificationsComponent),
        canActivate: [roleGuard],
        data: { roles: ['customer'] },
        title: 'Notifications | TradeTrust'
      },
      {
        path: 'boosters',
        loadComponent: () =>
          import('./features/customer/boosters.component').then((module) => module.BoostersComponent),
        canActivate: [roleGuard],
        data: { roles: ['customer'] },
        title: 'Score boosters | TradeTrust'
      },
      {
        path: 'installments',
        loadComponent: () =>
          import('./features/customer/installments.component').then((module) => module.InstallmentsComponent),
        canActivate: [roleGuard],
        data: { roles: ['customer'] },
        title: 'Installments | TradeTrust'
      },
      {
        path: 'merchant',
        loadComponent: () =>
          import('./layout/merchant-workspace.component').then((module) => module.MerchantWorkspaceComponent),
        canActivate: [roleGuard],
        data: { roles: ['merchant'] },
        title: 'Merchant workspace | TradeTrust',
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'overview' },
          {
            path: 'overview',
            loadComponent: () =>
              import('./features/merchant/merchant-dashboard.component').then((module) => module.MerchantDashboardComponent),
            canActivate: [roleGuard],
            data: { roles: ['merchant'] },
            title: 'Merchant overview | TradeTrust'
          },
          {
            path: 'orders',
            loadComponent: () =>
              import('./features/merchant/merchant-orders.component').then((module) => module.MerchantOrdersComponent),
            canActivate: [roleGuard],
            data: { roles: ['merchant'] },
            title: 'Orders inbox | TradeTrust'
          },
          {
            path: 'policy',
            loadComponent: () =>
              import('./features/merchant/merchant-policy.component').then((module) => module.MerchantPolicyComponent),
            canActivate: [roleGuard],
            data: { roles: ['merchant'] },
            title: 'Credit policy | TradeTrust'
          },
          {
            path: 'customers',
            loadComponent: () =>
              import('./features/merchant/merchant-customers.component').then((module) => module.MerchantCustomersComponent),
            canActivate: [roleGuard],
            data: { roles: ['merchant'] },
            title: 'Customers | TradeTrust'
          },
          {
            path: 'payouts',
            loadComponent: () =>
              import('./features/merchant/merchant-payouts.component').then((module) => module.MerchantPayoutsComponent),
            canActivate: [roleGuard],
            data: { roles: ['merchant'] },
            title: 'Payouts | TradeTrust'
          },
          {
            path: 'returns',
            loadComponent: () =>
              import('./features/merchant/merchant-returns.component').then((module) => module.MerchantReturnsComponent),
            canActivate: [roleGuard],
            data: { roles: ['merchant'] },
            title: 'Returns | TradeTrust'
          },
          {
            path: 'products',
            loadComponent: () =>
              import('./features/merchant/merchant-products.component').then((module) => module.MerchantProductsComponent),
            canActivate: [roleGuard],
            data: { roles: ['merchant'] },
            title: 'Products | TradeTrust'
          }
        ]
      },
      {
        path: 'admin/risk-lab',
        loadComponent: () =>
          import('./features/admin/risk-lab.component').then((module) => module.RiskLabComponent),
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        title: 'Credit Risk Lab | TradeTrust'
      },
      {
        path: 'admin',
        loadComponent: () =>
          import('./features/admin/admin-dashboard.component').then((module) => module.AdminDashboardComponent),
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        title: 'Administration | TradeTrust'
      }
    ]
  },
  {
    path: 'faq', loadComponent: () => import('./features/static-page.component').then(m => m.StaticPageComponent), data: { page: 'faq' }, title: 'FAQ | TradeTrust'
  },
  {
    path: 'help', loadComponent: () => import('./features/static-page.component').then(m => m.StaticPageComponent), data: { page: 'help' }, title: 'Help Centre | TradeTrust'
  },
  {
    path: 'terms', loadComponent: () => import('./features/static-page.component').then(m => m.StaticPageComponent), data: { page: 'terms' }, title: 'Terms | TradeTrust'
  },
  {
    path: 'privacy', loadComponent: () => import('./features/static-page.component').then(m => m.StaticPageComponent), data: { page: 'privacy' }, title: 'Privacy | TradeTrust'
  },
  {
    path: 'returns', loadComponent: () => import('./features/static-page.component').then(m => m.StaticPageComponent), data: { page: 'returns' }, title: 'Returns | TradeTrust'
  },
  {
    path: 'shipping', loadComponent: () => import('./features/static-page.component').then(m => m.StaticPageComponent), data: { page: 'shipping' }, title: 'Shipping | TradeTrust'
  },
  {
    path: '404',
    loadComponent: () => import('./features/not-found.component').then((module) => module.NotFoundComponent),
    title: 'Page not found | TradeTrust'
  },
  { path: '**', redirectTo: '/404' }
];
