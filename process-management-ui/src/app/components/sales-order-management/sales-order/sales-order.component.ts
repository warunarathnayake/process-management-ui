import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CustomerStoreService } from '../../customer-management/customer-store.service';
import { Dispatch, DispatchStoreService } from '../../dispatch-logistics/dispatch-store.service';
import { CourierStoreService } from '../../dispatch-logistics/courier-store.service';
import { CustomerFormModalComponent, CustomerSavedEvent } from '../../customer-management/customer-form-modal/customer-form-modal.component';
import { AutoPageSizeDirective } from '../../../shared/directives/auto-page-size.directive';
import {
  CatalogProduct,
  DerivedOrderPaymentStatus,
  DiscountResult,
  SalesOrderStoreService,
  isLiveOrder
} from '../sales-order-store.service';
import { pageWindow } from '../../../shared/utils/pagination';

/**
 * Draft → Confirmed → Packed → Dispatched → Delivered, or Cancelled / Returned.
 * Packed, Dispatched, Delivered and Returned are set by Dispatches.
 */
export type SalesOrderStatus =
  | 'Draft'
  | 'Confirmed'
  | 'Packed'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export interface SalesOrderItem {
  productSku: string;
  productName: string;
  pack: string;
  quantity: number;
  unitPrice: number;
  /** Discount % applied to this line (set when the order is saved). */
  discountPercent?: number;
  /** Scheme that gave this line its discount. */
  discountScheme?: string;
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
  /** Default terms pre-filled on new orders; empty when decided per order. */
  paymentTerms: string;
  status: 'Active' | 'Inactive';
}


@Component({
  selector: 'app-sales-order',
  standalone: true,
  imports: [CommonModule, FormsModule, AutoPageSizeDirective, CustomerFormModalComponent],
  templateUrl: './sales-order.component.html',
  styleUrls: ['./sales-order.component.scss']
})
export class SalesOrderComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly customerStore = inject(CustomerStoreService);
  private readonly dispatchStore = inject(DispatchStoreService);
  private readonly courierStore = inject(CourierStoreService);
  private readonly orderStore = inject(SalesOrderStoreService);

  // ── Reference Catalogs (Customers & Finished Products) ────────────────────
  /** Every customer from the Customer Directory (used for lookups and the list filter). */
  private readonly customerList = computed<CatalogCustomer[]>(() =>
    this.customerStore.customers().map(c => ({
      code: c.code,
      name: c.name,
      paymentTerms: c.paymentTerms ?? '',
      status: c.status
    }))
  );
  private readonly activeCustomerList = computed(() =>
    this.customerList().filter(c => c.status === 'Active')
  );

  get customersCatalog(): CatalogCustomer[] {
    return this.customerList();
  }

  /** Customers offered in the order form: active ones, plus the order's own customer when editing. */
  get selectableCustomers(): CatalogCustomer[] {
    const active = this.activeCustomerList();
    const current = this.formData?.customerCode;
    if (!current || active.some(c => c.code === current)) return active;
    const own = this.customerList().find(c => c.code === current);
    if (!own) return active;
    if (this.selectableCache?.own !== own || this.selectableCache.active !== active) {
      this.selectableCache = { own, active, list: [own, ...active] };
    }
    return this.selectableCache.list;
  }
  private selectableCache?: { own: CatalogCustomer; active: CatalogCustomer[]; list: CatalogCustomer[] };

  readonly productsCatalog: CatalogProduct[] = this.orderStore.productsCatalog;

  readonly paymentTermsList: string[] = [
    'Cash on Delivery',
    'Advance Payment',
    'Net 15',
    'Net 30',
    'Net 45',
    'Net 60'
  ];

  readonly statusFilters: string[] = [
    'All',
    'Draft',
    'Confirmed',
    'Packed',
    'Dispatched',
    'Delivered',
    'Returned',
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

  pageNumbers = computed(() => pageWindow(this.currentPage(), this.totalPages()));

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

  private emptyForm(customerCode?: string): SalesOrderFormData {
    // No customer is pre-selected: it must be chosen on purpose (Place Order passes one in).
    const cus = this.activeCustomerList().find(c => c.code === customerCode);
    const today = this.todayIso();
    return {
      soNumber: this.nextSoNumber(),
      customerCode: cus?.code ?? '',
      orderDate: today,
      deliveryDate: today,
      paymentTerms: cus?.paymentTerms || 'Cash on Delivery',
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
  /** Per-line best discounts for the order being edited. */
  private evaluateForm(items = this.formData.items): DiscountResult {
    return this.orderStore.evaluateDiscounts({
      lines: items.map(i => ({
        sku: i.productSku,
        quantity: Number(i.quantity) || 0,
        unitPrice: Number(i.unitPrice) || 0
      })),
      customerCode: this.formData.customerCode,
      orderDate: this.formData.orderDate,
      soNumber: this.isEditMode() ? this.selectedSO()?.soNumber : undefined
    });
  }

  orderSubtotal(so: SalesOrder): number {
    return this.orderStore.orderSubtotal(so);
  }

  orderDiscount(so: SalesOrder): number {
    return this.orderStore.orderDiscountAmount(so);
  }

  orderTotal(so: SalesOrder): number {
    return this.orderStore.orderNetTotal(so);
  }

  /** e.g. "10% · Bulk Partner Tier" or "8.4% · Haircare Re-order, Wholesale Tier". */
  orderDiscountLabel(so: SalesOrder): string {
    const discount = this.orderDiscount(so);
    if (discount <= 0) return '0% · Standard Pricing';
    const subtotal = this.orderSubtotal(so);
    const pct = subtotal > 0 ? Math.round((discount / subtotal) * 10000) / 100 : 0;
    return `${pct}% · ${this.orderStore.orderSchemeNames(so).join(', ') || 'Scheme'}`;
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

  formDiscountResult(): DiscountResult {
    return this.evaluateForm();
  }

  /** Effective discount % across the whole order. */
  formDiscountPercent(): number {
    return this.formDiscountResult().effectivePercent;
  }

  formDiscountLabel(): string {
    const r = this.formDiscountResult();
    if (r.discount <= 0) return '0% · Standard Pricing';
    const allSame = r.schemes.length === 1 && r.lines.every(l => l.scheme === r.schemes[0]);
    return allSame
      ? `${r.schemes[0].percent}% · ${r.schemes[0].name}`
      : `${r.effectivePercent}% · ${r.schemes.map(s => s.name).join(', ')}`;
  }

  /** Discount on one form line (index into formData.items). */
  formLineDiscount(index: number): { percent: number; schemeName?: string } {
    const line = this.formDiscountResult().lines[index];
    return { percent: line?.percent ?? 0, schemeName: line?.scheme?.name };
  }

  formDiscount(): number {
    return this.formDiscountResult().discount;
  }

  formTotal(): number {
    return this.round2(this.formSubtotal() - this.formDiscount());
  }

  statusBadgeClass(status: SalesOrderStatus): string {
    switch (status) {
      case 'Draft':      return 'so-status-draft';
      case 'Confirmed':  return 'so-status-confirmed';
      case 'Packed':     return 'so-status-packed';
      case 'Dispatched': return 'so-status-dispatched';
      case 'Delivered':  return 'so-status-delivered';
      case 'Returned':   return 'so-status-returned';
      case 'Cancelled':  return 'so-status-cancelled';
    }
  }

  statusIcon(status: SalesOrderStatus): string {
    switch (status) {
      case 'Draft':      return 'bi-file-earmark';
      case 'Confirmed':  return 'bi-check-circle-fill';
      case 'Packed':     return 'bi-box-seam';
      case 'Dispatched': return 'bi-truck';
      case 'Delivered':  return 'bi-box-seam-fill';
      case 'Returned':   return 'bi-arrow-return-left';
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
    return isLiveOrder(so.status);
  }

  /** Drafts and confirmed orders can be edited, until the goods are packed for dispatch. */
  canEdit(so: SalesOrder): boolean {
    return (so.status === 'Draft' || so.status === 'Confirmed' || so.status === 'Returned') &&
      !this.dispatchStore.hasOpenDispatch(so.soNumber);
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
  ngOnInit(): void {
    // Customer Directory links here:
    //   ?customer=CUS-xxx  → "Place Order": start a new order for the customer
    //   ?view=SO-xxxx      → purchase history: show that order's details
    this.route.queryParamMap.subscribe(params => {
      const code = params.get('customer')?.trim().toUpperCase();
      const viewSo = params.get('view')?.trim().toUpperCase();
      if (!code && !viewSo) return;

      if (viewSo) {
        const so = this.salesOrders().find(o => o.soNumber.toUpperCase() === viewSo);
        if (so) {
          this.searchQuery.set(so.soNumber);
          this.currentPage.set(1);
          this.openViewModal(so);
        }
      } else if (code) {
        const cus = this.customersCatalog.find(c => c.code === code);
        if (cus?.status === 'Active') {
          this.openAddModal(code);
        } else if (cus) {
          alert(`${cus.name} is inactive and cannot place new orders.`);
        }
      }

      // Clear the parameter so a refresh doesn't open the form again
      this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    });
  }

  openAddModal(customerCode?: string): void {
    this.isEditMode.set(false);
    this.selectedSO.set(null);
    this.formData = this.emptyForm(customerCode);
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
      status: so.status === 'Draft' || so.status === 'Cancelled' ? so.status : 'Confirmed',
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
      this.formData = this.emptyForm(this.formData.customerCode);
      this.itemsPage.set(1);
    }
  }

  // ── New customer from the order form ──────────────────────────────────────
  showCustomerModal = signal(false);

  openNewCustomerModal(): void {
    this.showCustomerModal.set(true);
  }

  onNewCustomerSaved(event: CustomerSavedEvent): void {
    this.showCustomerModal.set(false);
    if (event.customer.status !== 'Active') return;
    this.formData.customerCode = event.customer.code;
    this.onCustomerChange(event.customer.code);
  }

  onCustomerChange(customerCode: string): void {
    const cus = this.customersCatalog.find(c => c.code === customerCode);
    if (cus?.paymentTerms) {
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

    // Each line keeps the discount it received, so later scheme changes do not alter saved orders.
    const result = this.evaluateForm(items);
    items.forEach((item, idx) => {
      item.discountPercent = result.lines[idx].percent;
      item.discountScheme = result.lines[idx].scheme?.name;
    });

    // Credit limit: warn before confirming an order that takes the customer over it.
    if (this.formData.status === 'Confirmed') {
      const orderTotal = this.round2(result.subtotal - result.discount);
      const warning = this.creditLimitWarning(customer.code, this.formData.paymentTerms, orderTotal, soNumber);
      if (warning && !confirm(warning)) {
        return;
      }
    }

    const payload = {
      soNumber,
      customerCode: customer.code,
      customerName: customer.name,
      orderDate: this.formData.orderDate,
      deliveryDate: this.formData.deliveryDate,
      paymentTerms: this.formData.paymentTerms,
      discountPercent: result.effectivePercent,
      discountScheme: result.schemes.map(sc => sc.name).join(', ') || undefined,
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

  /**
   * Message to show when confirming an order would take the customer over
   * their credit limit, or null when it would not. Only orders on credit
   * terms (Net …) are checked; cash and advance-payment orders extend no credit.
   */
  private creditLimitWarning(customerCode: string, paymentTerms: string, orderTotal: number, soNumber: string): string | null {
    const limit = this.customerStore.findByCode(customerCode)?.creditLimit;
    if (!limit || limit <= 0 || !paymentTerms.startsWith('Net')) return null;

    // Unpaid balance of the customer's other counted orders on credit terms
    // (cheques still clearing count as unpaid; cash / advance orders use no credit).
    const outstanding = this.round2(
      this.salesOrders()
        .filter(so =>
          so.customerCode === customerCode &&
          so.soNumber.toUpperCase() !== soNumber &&
          so.paymentTerms.startsWith('Net') &&
          isLiveOrder(so.status))
        .reduce((sum, so) =>
          sum + Math.max(0, this.orderStore.orderNetTotal(so) - this.orderStore.orderSettledPaid(so.soNumber)), 0)
    );

    const total = this.round2(outstanding + orderTotal);
    if (total <= limit) return null;

    const fmt = (v: number) => 'Rs. ' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `This order takes the customer over their credit limit.\n\n` +
      `Credit limit: ${fmt(limit)}\n` +
      `Already owed on credit: ${fmt(outstanding)}\n` +
      `This order: ${fmt(orderTotal)}\n` +
      `Over the limit by: ${fmt(this.round2(total - limit))}\n\n` +
      `Confirm the order anyway?`;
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

  // ── Delivery (read-only; dispatches are managed on the Dispatches page) ──
  orderDispatch(so: SalesOrder): Dispatch | undefined {
    return this.dispatchStore.dispatchFor(so.soNumber);
  }

  dispatchDate(d: Dispatch): string {
    return this.dispatchStore.stepDate(d);
  }

  /** Date shown under the status badge: the date the order reached its current step. */
  statusDate(so: SalesOrder): string | null {
    if (so.status === 'Draft' || so.status === 'Confirmed') return so.deliveryDate || null;
    if (so.status === 'Cancelled') return null;
    const d = this.orderDispatch(so);
    return d ? this.dispatchDate(d) : null;
  }

  /** Not yet dispatched and the scheduled delivery date has passed. */
  isOverdue(so: SalesOrder): boolean {
    return (so.status === 'Draft' || so.status === 'Confirmed') && !!so.deliveryDate && so.deliveryDate < this.todayIso();
  }

  /** Earlier deliveries of the order that were returned (not counting the one shown). */
  earlierReturns(so: SalesOrder, shown: Dispatch): number {
    return this.dispatchStore.returnedCount(so.soNumber) - (shown.status === 'Returned' ? 1 : 0);
  }

  dispatchBadgeClass(d: Dispatch): string {
    return 'dsp-' + d.status.toLowerCase().replace(' ', '-');
  }

  dispatchIcon(d: Dispatch): string {
    switch (d.status) {
      case 'Packed':     return 'bi-box-seam';
      case 'In Transit': return 'bi-truck';
      case 'Delivered':  return 'bi-check-circle-fill';
      case 'Returned':   return 'bi-arrow-return-left';
    }
  }

  /** The courier's tracking page for this dispatch, if the courier has one. */
  trackingLink(d: Dispatch): string | null {
    return this.courierStore.trackingLink(d.courier, d.trackingNumber);
  }

  viewDispatch(d: Dispatch): void {
    this.closeViewModal();
    this.router.navigate(['/dispatches'], { queryParams: { view: d.dispatchNumber } });
  }

  editFromView(): void {
    const so = this.viewingSO();
    if (!so) return;
    this.closeViewModal();
    this.openEditModal(so);
  }
}
