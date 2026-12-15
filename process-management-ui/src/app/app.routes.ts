import { Routes } from '@angular/router';

export const routes: Routes = [
  // Authentication Route
  {
    path: 'login',
    loadComponent: () =>
      import('./components/login/login.component').then(m => m.LoginComponent)
  },

  // Main Application Layout Shell with Header, Sidebar, and Footer
  {
    path: '',
    loadComponent: () =>
      import('./components/layout/layout.component').then(m => m.LayoutComponent),
    children: [
      {
        path: 'app',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./components/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./components/administrator/user-management/user-management.component').then(m => m.UserManagementComponent)
      },
      {
        path: 'departments',
        loadComponent: () =>
          import('./components/administrator/department-management/department-management.component').then(m => m.DepartmentManagementComponent)
      },
      {
        path: 'units',
        loadComponent: () =>
          import('./components/material-management/unit/unit.component').then(m => m.UnitComponent)
      },
      {
        path: 'unit',
        redirectTo: 'units',
        pathMatch: 'full'
      },
      {
        path: 'materials',
        loadComponent: () =>
          import('./components/material-management/material/material.component').then(m => m.MaterialComponent)
      },
      {
        path: 'material',
        redirectTo: 'materials',
        pathMatch: 'full'
      },
      {
        path: 'material-categories',
        loadComponent: () =>
          import('./components/material-management/material-category/material-category.component').then(m => m.MaterialCategoryComponent)
      },
      {
        path: 'material-category',
        redirectTo: 'material-categories',
        pathMatch: 'full'
      },
      {
        path: 'suppliers',
        loadComponent: () =>
          import('./components/supplier-procurement/supplier/supplier.component').then(m => m.SupplierComponent)
      },
      {
        path: 'supplier',
        redirectTo: 'suppliers',
        pathMatch: 'full'
      },
      {
        path: 'customers',
        loadComponent: () =>
          import('./components/customer-management/customer/customer.component').then(m => m.CustomerComponent)
      },
      {
        path: 'customer',
        redirectTo: 'customers',
        pathMatch: 'full'
      },
      {
        path: 'purchase-orders',
        loadComponent: () =>
          import('./components/supplier-procurement/purchase-order/purchase-order.component').then(m => m.PurchaseOrderComponent)
      },
      {
        path: 'purchase-order',
        redirectTo: 'purchase-orders',
        pathMatch: 'full'
      },
      {
        path: 'purchase-payments',
        loadComponent: () =>
          import('./components/supplier-procurement/purchase-payment/purchase-payment.component').then(m => m.PurchasePaymentComponent)
      },
      {
        path: 'purchase-payment',
        redirectTo: 'purchase-payments',
        pathMatch: 'full'
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./components/product-item-management/product/product.component').then(m => m.ProductComponent)
      },
      {
        path: 'product',
        redirectTo: 'products',
        pathMatch: 'full'
      },
      {
        path: 'product-categories',
        loadComponent: () =>
          import('./components/product-item-management/product-category/product-category.component').then(m => m.ProductCategoryComponent)
      },
      {
        path: 'product-category',
        redirectTo: 'product-categories',
        pathMatch: 'full'
      },
      {
        path: 'packaging-units',
        loadComponent: () =>
          import('./components/product-item-management/packaging-unit/packaging-unit.component').then(m => m.PackagingUnitComponent)
      },
      {
        path: 'packaging-unit',
        redirectTo: 'packaging-units',
        pathMatch: 'full'
      },
      {
        path: 'product-pricing',
        loadComponent: () =>
          import('./components/product-item-management/product-pricing/product-pricing.component').then(m => m.ProductPricingComponent)
      },
      {
        path: 'private-label-products',
        loadComponent: () =>
          import('./components/product-item-management/private-label-product/private-label-product.component').then(m => m.PrivateLabelProductComponent)
      },
      {
        path: 'private-label-product',
        redirectTo: 'private-label-products',
        pathMatch: 'full'
      },
      {
        path: 'sales-orders',
        loadComponent: () =>
          import('./components/sales-order-management/sales-order/sales-order.component').then(m => m.SalesOrderComponent)
      },
      {
        path: 'sales-order',
        redirectTo: 'sales-orders',
        pathMatch: 'full'
      },
      {
        path: 'discounts',
        loadComponent: () =>
          import('./components/sales-order-management/discount-scheme/discount-scheme.component').then(m => m.DiscountSchemeComponent)
      },
      {
        path: 'discount-schemes',
        redirectTo: 'discounts',
        pathMatch: 'full'
      },
      {
        path: 'sales-payments',
        loadComponent: () =>
          import('./components/sales-order-management/order-payment/order-payment.component').then(m => m.OrderPaymentComponent)
      },
      {
        path: 'sales-payment',
        redirectTo: 'sales-payments',
        pathMatch: 'full'
      },
      {
        path: 'order-payments',
        redirectTo: 'sales-payments',
        pathMatch: 'full'
      },
      {
        path: 'dispatches',
        loadComponent: () =>
          import('./components/dispatch-logistics/dispatch/dispatch.component').then(m => m.DispatchComponent)
      },
      {
        path: 'dispatch',
        redirectTo: 'dispatches',
        pathMatch: 'full'
      },
      {
        path: 'courier-services',
        loadComponent: () =>
          import('./components/dispatch-logistics/courier-service/courier-service.component').then(m => m.CourierServiceComponent)
      },
      {
        path: 'couriers',
        redirectTo: 'courier-services',
        pathMatch: 'full'
      },
      {
        path: 'order-payment',
        redirectTo: 'sales-payments',
        pathMatch: 'full'
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }
    ]
  },

  // Standalone Component Previews (Developer routes)
  {
    path: 'header',
    loadComponent: () =>
      import('./components/header/header.component').then(m => m.HeaderComponent)
  },
  {
    path: 'sidebar',
    loadComponent: () =>
      import('./components/sidebar/sidebar.component').then(m => m.SidebarComponent)
  },
  {
    path: 'footer',
    loadComponent: () =>
      import('./components/footer/footer.component').then(m => m.FooterComponent)
  },
  {
    path: 'department-management',
    loadComponent: () =>
      import('./components/administrator/department-management/department-management.component').then(m => m.DepartmentManagementComponent)
  },
  {
    path: 'unit',
    loadComponent: () =>
      import('./components/material-management/unit/unit.component').then(m => m.UnitComponent)
  },
  {
    path: 'material-category',
    loadComponent: () =>
      import('./components/material-management/material-category/material-category.component').then(m => m.MaterialCategoryComponent)
  },
  {
    path: 'material-categories',
    redirectTo: 'material-category',
    pathMatch: 'full'
  },
  {
    path: 'material',
    loadComponent: () =>
      import('./components/material-management/material/material.component').then(m => m.MaterialComponent)
  },
  {
    path: 'materials',
    redirectTo: 'material',
    pathMatch: 'full'
  },
  {
    path: 'supplier',
    loadComponent: () =>
      import('./components/supplier-procurement/supplier/supplier.component').then(m => m.SupplierComponent)
  },
  {
    path: 'purchase-order',
    loadComponent: () =>
      import('./components/supplier-procurement/purchase-order/purchase-order.component').then(m => m.PurchaseOrderComponent)
  },
  {
    path: 'purchase-payment',
    loadComponent: () =>
      import('./components/supplier-procurement/purchase-payment/purchase-payment.component').then(m => m.PurchasePaymentComponent)
  },
  {
    path: 'product',
    loadComponent: () =>
      import('./components/product-item-management/product/product.component').then(m => m.ProductComponent)
  },
  {
    path: 'product-category',
    loadComponent: () =>
      import('./components/product-item-management/product-category/product-category.component').then(m => m.ProductCategoryComponent)
  },
  {
    path: 'packaging-unit',
    loadComponent: () =>
      import('./components/product-item-management/packaging-unit/packaging-unit.component').then(m => m.PackagingUnitComponent)
  },
  {
    path: 'private-label-product',
    loadComponent: () =>
      import('./components/product-item-management/private-label-product/private-label-product.component').then(m => m.PrivateLabelProductComponent)
  },
  {
    path: 'sales-order',
    loadComponent: () =>
      import('./components/sales-order-management/sales-order/sales-order.component').then(m => m.SalesOrderComponent)
  },
  {
    path: 'sales-payment',
    loadComponent: () =>
      import('./components/sales-order-management/order-payment/order-payment.component').then(m => m.OrderPaymentComponent)
  },

  // Catch-all route
  { path: '**', redirectTo: '' }
];
