import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AutoPageSizeDirective } from '../../../shared/directives/auto-page-size.directive';
import { DerivedOrderPaymentStatus, SalesOrderStoreService } from '../sales-order-store.service';

export type SalesOrderStatus =
  | 'Draft'
  | 'Confirmed'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled';

export interface DiscountSchemeRule {
  code: string;
  name: string;
  percent: number;
  minSubtotal: number;
}

export interface SalesOrderItem {
  productSku: string;
  productName: string;
  pack: string;
  quantity: number;
  unitPrice: number;
}

export interface SalesOrder {
  id: number;
  soNumber: string;
  customerCode: string;
  customerName: string;
  orderDate: string;
  deliveryDate: string;
  paymentTerms: string;
  discountPercent: number;
  discountScheme?: string;
  status: SalesOrderStatus;
  notes?: string;
  items: SalesOrderItem[];
}

export interface SalesOrderFormData {
  soNumber: string;
  customerCode: string;
  orderDate: string;
  deliveryDate: string;
  paymentTerms: string;
  status: 'Draft' | 'Confirmed' | 'Cancelled';
  notes: string;
  items: SalesOrderItem[];
}

interface CatalogCustomer {
  code: string;
  name: string;
  paymentTerms: string;
}

interface CatalogProduct {
  sku: string;
  name: string;
  pack: string;
  sellingPrice: number;
}

@Component({
  selector: 'app-sales-order',
  standalone: true,
  imports: [CommonModule, FormsModule, AutoPageSizeDirective],
  templateUrl: './sales-order.component.html',
  styleUrls: ['./sales-order.component.scss']
})
export class SalesOrderComponent {
  private readonly router = inject(Router);
  private readonly orderStore = inject(SalesOrderStoreService);

  // ── Reference Catalogs (Customers & Finished Products) ────────────────────
  readonly customersCatalog: CatalogCustomer[] = [
    { code: 'CUS-001', name: 'Ceylon Luxe Spa & Wellness',     paymentTerms: 'Net 30' },
    { code: 'CUS-002', name: 'Serene Grand Hotels & Resorts',  paymentTerms: 'Net 45' },
    { code: 'CUS-003', name: 'Aura Botanics Retail Ltd.',      paymentTerms: 'Net 30' },
    { code: 'CUS-004', name: 'Velvet & Vine Beauty Boutiques', paymentTerms: 'Net 15' },
    { code: 'CUS-005', name: 'PureGlow Aesthetics Clinic',     paymentTerms: 'Advance Payment' },
    { code: 'CUS-006', name: 'Lotus & Fern Eco Resort',        paymentTerms: 'Net 30' },
    { code: 'CUS-007', name: "Gentlemen's Barber Co.",         paymentTerms: 'Cash on Delivery' },
    { code: 'CUS-008', name: 'Little Blossom Baby Care',       paymentTerms: 'Net 15' }
  ];

  readonly productsCatalog: CatalogProduct[] = [
    { sku: 'PRD-SKN-001', name: 'Rosewater Hydrating Face Mist',      pack: 'Bottle (100ml)',        sellingPrice: 24.00 },
    { sku: 'PRD-SKN-002', name: 'Niacinamide 10% + Zinc Serum',       pack: 'Dropper Bottle (30ml)', sellingPrice: 28.50 },
    { sku: 'PRD-SKN-003', name: 'Botanical Ceramide Barrier Cream',   pack: 'Jar (50g)',             sellingPrice: 34.00 },
    { sku: 'PRD-BDY-004', name: 'Whipped Shea & Cocoa Body Butter',   pack: 'Tub (200ml)',           sellingPrice: 22.00 },
    { sku: 'PRD-BDY-005', name: 'Exfoliating Himalayan Salt Scrub',   pack: 'Jar (200ml)',           sellingPrice: 19.50 },
    { sku: 'PRD-HAR-006', name: 'Keratin Nourishing Hair Mask',       pack: 'Jar (200ml)',           sellingPrice: 26.00 },
    { sku: 'PRD-HAR-007', name: 'Argan & Rosemary Scalp Oil',         pack: 'Dropper Bottle (50ml)', sellingPrice: 21.00 },
    { sku: 'PRD-LIP-008', name: 'Tinted Peptide Overnight Lip Mask',  pack: 'Pot (15g)',             sellingPrice: 14.50 },
    { sku: 'PRD-MAK-009', name: 'Velvet Matte Weightless Foundation', pack: 'Pump Bottle (30ml)',    sellingPrice: 38.00 },
    { sku: 'PRD-FRG-010', name: 'Eau de Parfum - Jasmine & Oud',      pack: 'Bottle (50ml)',         sellingPrice: 65.00 },
    { sku: 'PRD-MEN-012', name: 'Sandalwood Beard Grooming Elixir',   pack: 'Bottle (30ml)',         sellingPrice: 18.50 }
  ];

  readonly paymentTermsList: string[] = [
    'Cash on Delivery',
    'Advance Payment',
    'Net 15',
    'Net 30',
    'Net 45',
    'Net 60'
  ];

  // Auto-evaluated from highest threshold down based on order gross subtotal
  readonly discountSchemes: DiscountSchemeRule[] = [
    { code: 'DSC-BLK-10', name: 'Bulk Partner Tier',      percent: 10, minSubtotal: 3000 },
    { code: 'DSC-HSP-08', name: 'Hospitality & Spa Tier', percent: 8,  minSubtotal: 2200 },
    { code: 'DSC-WHL-05', name: 'Wholesale Tier',         percent: 5,  minSubtotal: 1200 },
    { code: 'DSC-STR-03', name: 'Trade Starter Tier',     percent: 3,  minSubtotal: 750 }
  ];

  readonly statusFilters: string[] = [
    'All',
    'Draft',
    'Confirmed',
    'Dispatched',
    'Delivered',
    'Cancelled'
  ];

  // ── Filter & Pagination State ─────────────────────────────────────────────
  searchQuery    = signal('');
  customerFilter = signal('All');
  statusFilter   = signal('All');
  currentPage    = signal(1);
  pageSize       = signal(5);

  // ── Create / Edit Sales Order Modal State ─────────────────────────────────
  showModal     = signal(false);
  isEditMode    = signal(false);
  selectedSO    = signal<SalesOrder | null>(null);
  itemsPage     = signal(1);
  itemsPageSize = signal(1);
  formData: SalesOrderFormData = this.emptyForm();

  // ── View Sales Order Details Modal State ──────────────────────────────────
  showViewModal     = signal(false);
  viewingSO         = signal<SalesOrder | null>(null);
  viewItemsPage     = signal(1);
  viewItemsPageSize = signal(1);

  // ── Shared Sales Orders Dataset ───────────────────────────────────────────
  readonly salesOrders = this.orderStore.salesOrders;

  // ── Computed ──────────────────────────────────────────────────────────────
  filteredOrders = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const cus = this.customerFilter();
    const status = this.statusFilter();

    return this.salesOrders().filter(so => {
      const matchSearch = !q ||
        so.soNumber.toLowerCase().includes(q) ||
        so.customerName.toLowerCase().includes(q) ||
        so.customerCode.toLowerCase().includes(q) ||
        so.items.some(i => i.productName.toLowerCase().includes(q) || i.productSku.toLowerCase().includes(q));

      const matchCus = cus === 'All' || so.customerCode === cus;
      const matchStatus = status === 'All' || so.status === status;

      return matchSearch && matchCus && matchStatus;
    });
  });

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredOrders().length / this.pageSize()))
  );

  pageNumbers = computed(() =>
    Array.from({ length: this.totalPages() }, (_, i) => i + 1)
  );

  paginatedOrders = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredOrders().slice(start, start + this.pageSize());
  });

  showingFrom = computed(() =>
    this.filteredOrders().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1
  );

  showingTo = computed(() =>
    Math.min(this.currentPage() * this.pageSize(), this.filteredOrders().length)
  );

  // ── Helpers ───────────────────────────────────────────────────────────────
  private round2(v: number): number {
    return Math.round(v * 100) / 100;
  }

  private todayIso(): string {
    return new Date().toISOString().split('T')[0];
  }

  private nextSoNumber(): string {
    const list = this.salesOrders?.() ?? [];
    const maxNum = list.reduce((max, so) => {
      const parts = so.soNumber.split('-');
      const n = parseInt(parts[parts.length - 1], 10);
      return isNaN(n) ? max : Math.max(max, n);
    }, 0);
    return `SO-2026-${String(maxNum + 1).padStart(3, '0')}`;
  }

  private emptyFormItem(): SalesOrderItem {
    const first = this.productsCatalog[0];
    return {
      productSku: first.sku,
      productName: first.name,
      pack: first.pack,
      quantity: 10,
      unitPrice: first.sellingPrice
    };
  }

  private emptyForm(): SalesOrderFormData {
    const firstCus = this.customersCatalog[0];
    const today = this.todayIso();
    return {
      soNumber: this.nextSoNumber(),
      customerCode: firstCus.code,
      orderDate: today,
      deliveryDate: today,
      paymentTerms: firstCus.paymentTerms,
      status: 'Draft',
      notes: '',
      items: [this.emptyFormItem()]
    };
  }

  private focusGroupInput(event?: Event): void {
    const btn = event?.currentTarget as HTMLElement | null;
    const input = btn?.closest('.input-group')?.querySelector('input') as HTMLInputElement | null;
    input?.focus();
  }

  // ── Order Totals & Auto Discount Scheme Evaluation ────────────────────────
  resolveDiscountScheme(subtotal: number): DiscountSchemeRule | null {
    return this.discountSchemes.find(s => subtotal >= s.minSubtotal) ?? null;
  }

  orderSubtotal(so: SalesOrder): number {
    return this.round2(so.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0));
  }

  orderDiscount(so: SalesOrder): number {
    return this.round2(this.orderSubtotal(so) * (so.discountPercent || 0) / 100);
  }

  orderTotal(so: SalesOrder): number {
    return this.round2(this.orderSubtotal(so) - this.orderDiscount(so));
  }

  orderTotalUnits(so: SalesOrder): number {
    return so.items.reduce((sum, i) => sum + i.quantity, 0);
  }

  formSubtotal(): number {
    return this.round2(
      this.formData.items.reduce(
        (sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0),
        0
      )
    );
  }

  formMatchedScheme(): DiscountSchemeRule | null {
    return this.resolveDiscountScheme(this.formSubtotal());
  }

  formDiscountPercent(): number {
    return this.formMatchedScheme()?.percent ?? 0;
  }

  formDiscountLabel(): string {
    const scheme = this.formMatchedScheme();
    return scheme ? `${scheme.percent}% · ${scheme.name}` : '0% · Standard Pricing';
  }

  formDiscount(): number {
    return this.round2(this.formSubtotal() * this.formDiscountPercent() / 100);
  }

  formTotal(): number {
    return this.round2(this.formSubtotal() - this.formDiscount());
  }

  statusBadgeClass(status: SalesOrderStatus): string {
    switch (status) {
      case 'Draft':      return 'so-status-draft';
      case 'Confirmed':  return 'so-status-confirmed';
      case 'Dispatched': return 'so-status-dispatched';
      case 'Delivered':  return 'so-status-delivered';
      case 'Cancelled':  return 'so-status-cancelled';
    }
  }

  statusIcon(status: SalesOrderStatus): string {
    switch (status) {
      case 'Draft':      return 'bi-file-earmark';
      case 'Confirmed':  return 'bi-check-circle-fill';
      case 'Dispatched': return 'bi-truck';
      case 'Delivered':  return 'bi-box-seam-fill';
      case 'Cancelled':  return 'bi-x-circle-fill';
    }
  }

  paymentStatus(so: SalesOrder): DerivedOrderPaymentStatus {
    return this.orderStore.orderPaymentStatus(so);
  }

  paymentPaidAmount(so: SalesOrder): number {
    return this.orderStore.orderNonVoidedPaid(so.soNumber);
  }

  paymentBadgeClass(so: SalesOrder): string {
    switch (this.paymentStatus(so)) {
      case 'Paid':             return 'so-pay-paid';
      case 'Pending Clearing': return 'so-pay-clearing';
      case 'Partially Paid':   return 'so-pay-partial';
      default:                 return 'so-pay-unpaid';
    }
  }

  paymentBadgeIcon(so: SalesOrder): string {
    switch (this.paymentStatus(so)) {
      case 'Paid':             return 'bi-check-circle-fill';
      case 'Pending Clearing': return 'bi-hourglass-split';
      case 'Partially Paid':   return 'bi-pie-chart-fill';
      default:                 return 'bi-dash-circle';
    }
  }

  canManagePayments(so: SalesOrder): boolean {
    return so.status === 'Confirmed' || so.status === 'Dispatched' || so.status === 'Delivered';
  }

  canEdit(so: SalesOrder): boolean {
    return so.status === 'Draft' || so.status === 'Confirmed';
  }

  canDelete(so: SalesOrder): boolean {
    return (so.status === 'Draft' || so.status === 'Cancelled') && this.orderStore.orderNonVoidedPaid(so.soNumber) === 0;
  }

  navigateToPayments(so: SalesOrder): void {
    if (!this.canManagePayments(so)) return;
    this.closeViewModal();
    this.router.navigate(['/sales-payments'], { queryParams: { so: so.soNumber } });
  }

  // ── Line Items Pagination (Create / Edit Modal) ───────────────────────────
  itemsTotalPages(): number {
    return Math.max(1, Math.ceil(this.formData.items.length / this.itemsPageSize()));
  }

  itemsPageNumbers(): number[] {
    return Array.from({ length: this.itemsTotalPages() }, (_, i) => i + 1);
  }

  pagedFormItems(): SalesOrderItem[] {
    const size = this.itemsPageSize();
    const start = (this.itemsPage() - 1) * size;
    return this.formData.items.slice(start, start + size);
  }

  itemsShowingFrom(): number {
    return this.formData.items.length === 0 ? 0 : (this.itemsPage() - 1) * this.itemsPageSize() + 1;
  }

  itemsShowingTo(): number {
    return Math.min(this.itemsPage() * this.itemsPageSize(), this.formData.items.length);
  }

  lineIndex(pageRowIndex: number): number {
    return (this.itemsPage() - 1) * this.itemsPageSize() + pageRowIndex;
  }

  goToItemsPage(page: number): void {
    if (page >= 1 && page <= this.itemsTotalPages()) {
      this.itemsPage.set(page);
    }
  }

  // ── Ordered Items Pagination (View Modal) ─────────────────────────────────
  viewItemsTotalPages(): number {
    const len = this.viewingSO()?.items.length ?? 0;
    return Math.max(1, Math.ceil(len / this.viewItemsPageSize()));
  }

  viewItemsPageNumbers(): number[] {
    return Array.from({ length: this.viewItemsTotalPages() }, (_, i) => i + 1);
  }

  pagedViewItems(): SalesOrderItem[] {
    const items = this.viewingSO()?.items ?? [];
    const size = this.viewItemsPageSize();
    const start = (this.viewItemsPage() - 1) * size;
    return items.slice(start, start + size);
  }

  viewItemsShowingFrom(): number {
    const len = this.viewingSO()?.items.length ?? 0;
    return len === 0 ? 0 : (this.viewItemsPage() - 1) * this.viewItemsPageSize() + 1;
  }

  viewItemsShowingTo(): number {
    const len = this.viewingSO()?.items.length ?? 0;
    return Math.min(this.viewItemsPage() * this.viewItemsPageSize(), len);
  }

  goToViewItemsPage(page: number): void {
    if (page >= 1 && page <= this.viewItemsTotalPages()) {
      this.viewItemsPage.set(page);
    }
  }

  // ── Filter & Pagination Actions ───────────────────────────────────────────
  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  onSearch(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
  }

  setCustomerFilter(cus: string): void {
    this.customerFilter.set(cus);
    this.currentPage.set(1);
  }

  setStatusFilter(status: string): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
  }

  // ── Create / Edit Sales Order Modal Actions ───────────────────────────────
  openAddModal(): void {
    this.isEditMode.set(false);
    this.selectedSO.set(null);
    this.formData = this.emptyForm();
    this.itemsPage.set(1);
    this.showModal.set(true);
  }

  openEditModal(so: SalesOrder): void {
    this.isEditMode.set(true);
    this.selectedSO.set(so);
    this.formData = {
      soNumber: so.soNumber,
      customerCode: so.customerCode,
      orderDate: so.orderDate,
      deliveryDate: so.deliveryDate,
      paymentTerms: so.paymentTerms,
      status: so.status === 'Confirmed' ? 'Confirmed' : so.status === 'Cancelled' ? 'Cancelled' : 'Draft',
      notes: so.notes ?? '',
      items: so.items.map(i => {
        const catalogProd = this.productsCatalog.find(p => p.sku === i.productSku);
        return {
          ...i,
          unitPrice: catalogProd ? catalogProd.sellingPrice : i.unitPrice
        };
      })
    };
    this.itemsPage.set(1);
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  resetForm(): void {
    const so = this.selectedSO();
    if (this.isEditMode() && so) {
      this.openEditModal(so);
    } else {
      this.formData = this.emptyForm();
      this.itemsPage.set(1);
    }
  }

  onCustomerChange(customerCode: string): void {
    const cus = this.customersCatalog.find(c => c.code === customerCode);
    if (cus) {
      this.formData.paymentTerms = cus.paymentTerms;
    }
  }

  onLineProductChange(index: number, sku: string): void {
    const prod = this.productsCatalog.find(p => p.sku === sku);
    if (!prod) return;
    const line = this.formData.items[index];
    line.productSku = prod.sku;
    line.productName = prod.name;
    line.pack = prod.pack;
    line.unitPrice = prod.sellingPrice;
  }

  addLineItem(): void {
    this.formData.items = [...this.formData.items, this.emptyFormItem()];
    this.itemsPage.set(this.itemsTotalPages());
  }

  removeLineItem(index: number): void {
    if (this.formData.items.length <= 1) return;
    this.formData.items = this.formData.items.filter((_, i) => i !== index);
    if (this.itemsPage() > this.itemsTotalPages()) {
      this.itemsPage.set(this.itemsTotalPages());
    }
  }

  adjustLineQty(index: number, delta: number, event?: Event): void {
    const line = this.formData.items[index];
    line.quantity = Math.max(1, Math.round((Number(line.quantity) || 0) + delta));
    this.focusGroupInput(event);
  }

  saveSalesOrder(): void {
    const soNumber = this.formData.soNumber.trim().toUpperCase();
    const customer = this.customersCatalog.find(c => c.code === this.formData.customerCode);

    if (!soNumber) {
      alert('Sales order number is required.');
      return;
    }

    if (!customer) {
      alert('Please select a customer.');
      return;
    }

    if (this.formData.deliveryDate && this.formData.deliveryDate < this.formData.orderDate) {
      alert('Delivery date cannot be earlier than the order date.');
      return;
    }

    if (this.formData.items.length === 0) {
      alert('Please add at least one product item.');
      return;
    }

    for (const item of this.formData.items) {
      if ((Number(item.quantity) || 0) <= 0) {
        alert(`Quantity for "${item.productName}" must be greater than 0.`);
        return;
      }
    }

    const editingId = this.isEditMode() ? this.selectedSO()?.id : undefined;
    if (this.salesOrders().some(s => s.id !== editingId && s.soNumber.toUpperCase() === soNumber)) {
      alert(`A sales order with number "${soNumber}" already exists.`);
      return;
    }

    const items: SalesOrderItem[] = this.formData.items.map(i => {
      const catalogProd = this.productsCatalog.find(p => p.sku === i.productSku);
      return {
        productSku: i.productSku,
        productName: i.productName,
        pack: i.pack,
        quantity: Math.round(Number(i.quantity) || 0),
        unitPrice: this.round2(catalogProd ? catalogProd.sellingPrice : (Number(i.unitPrice) || 0))
      };
    });

    const subtotal = this.round2(items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0));
    const matchedScheme = this.resolveDiscountScheme(subtotal);

    const payload = {
      soNumber,
      customerCode: customer.code,
      customerName: customer.name,
      orderDate: this.formData.orderDate,
      deliveryDate: this.formData.deliveryDate,
      paymentTerms: this.formData.paymentTerms,
      discountPercent: matchedScheme?.percent ?? 0,
      discountScheme: matchedScheme?.name,
      status: this.formData.status,
      notes: this.formData.notes.trim() || undefined,
      items
    };

    if (editingId !== undefined) {
      this.salesOrders.update(list =>
        list.map(s => (s.id === editingId ? { ...s, ...payload } : s))
      );
    } else {
      const newId = Math.max(0, ...this.salesOrders().map(s => s.id)) + 1;
      this.salesOrders.update(list => [{ id: newId, ...payload }, ...list]);
      this.currentPage.set(1);
    }

    this.closeModal();
  }

  deleteSalesOrder(so: SalesOrder): void {
    const confirmed = confirm(`Are you sure you want to delete sales order "${so.soNumber}" (${so.customerName})?`);
    if (!confirmed) return;

    this.salesOrders.update(list => list.filter(s => s.id !== so.id));
    if (this.currentPage() > this.totalPages()) {
      this.currentPage.set(this.totalPages());
    }
  }

  // ── View Sales Order Details Modal Actions ────────────────────────────────
  openViewModal(so: SalesOrder): void {
    this.viewingSO.set(so);
    this.viewItemsPage.set(1);
    this.showViewModal.set(true);
  }

  closeViewModal(): void {
    this.showViewModal.set(false);
  }

  editFromView(): void {
    const so = this.viewingSO();
    if (!so) return;
    this.closeViewModal();
    this.openEditModal(so);
  }
}
