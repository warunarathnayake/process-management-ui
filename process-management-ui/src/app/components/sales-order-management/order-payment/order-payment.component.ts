import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AutoPageSizeDirective } from '../../../shared/directives/auto-page-size.directive';
import {
  SalesOrderStoreService,
  OrderPayment,
  OrderPaymentMethod,
  OrderPaymentStatus
} from '../sales-order-store.service';

export type { OrderPayment, OrderPaymentMethod, OrderPaymentStatus };

export interface SalesOrderRef {
  soNumber: string;
  customerCode: string;
  customerName: string;
  paymentTerms: string;
  orderDate: string;
  totalAmount: number;
}

export interface OrderPaymentFormData {
  receiptNumber: string;
  soNumber: string;
  paymentDate: string;
  paymentMethod: OrderPaymentMethod;
  referenceNumber: string;
  bankOrAccount: string;
  amount: number;
  status: OrderPaymentStatus;
  notes: string;
}

@Component({
  selector: 'app-order-payment',
  standalone: true,
  imports: [CommonModule, FormsModule, AutoPageSizeDirective],
  templateUrl: './order-payment.component.html',
  styleUrls: ['./order-payment.component.scss']
})
export class OrderPaymentComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly orderStore = inject(SalesOrderStoreService);

  // ── Catalogs ──────────────────────────────────────────────────────────────
  readonly paymentMethods: OrderPaymentMethod[] = [
    'Bank Transfer',
    'Cheque',
    'Cash',
    'Card / POS',
    'Online Gateway'
  ];

  readonly statusFilters: string[] = [
    'All',
    'Completed',
    'Pending Clearing',
    'Voided'
  ];

  // Live Sales Orders synced with SalesOrderComponent (Confirmed, Dispatched, Delivered, or with payment history)
  readonly salesOrdersCatalog = computed<SalesOrderRef[]>(() => {
    const paidOrderSet = new Set(this.payments().map(p => p.soNumber));
    return this.orderStore
      .salesOrders()
      .filter(
        so =>
          so.status === 'Confirmed' ||
          so.status === 'Dispatched' ||
          so.status === 'Delivered' ||
          paidOrderSet.has(so.soNumber)
      )
      .map(so => ({
        soNumber: so.soNumber,
        customerCode: so.customerCode,
        customerName: so.customerName,
        paymentTerms: so.paymentTerms,
        orderDate: so.orderDate,
        totalAmount: this.orderStore.orderNetTotal(so)
      }));
  });

  // ── Filter & Pagination State ─────────────────────────────────────────────
  searchQuery  = signal('');
  soFilter     = signal('All');
  methodFilter = signal('All');
  statusFilter = signal('All');
  currentPage  = signal(1);
  pageSize     = signal(5);

  // ── Shared Customer Order Payments Dataset ────────────────────────────────
  readonly payments = this.orderStore.payments;

  // ── Record / Edit Payment Modal State ─────────────────────────────────────
  showModal       = signal(false);
  isEditMode      = signal(false);
  selectedPayment = signal<OrderPayment | null>(null);
  formData: OrderPaymentFormData = this.emptyForm();

  // ── View Payment & SO Ledger Modal State ──────────────────────────────────
  showViewModal  = signal(false);
  viewingPayment = signal<OrderPayment | null>(null);
  ledgerPage     = signal(1);
  ledgerPageSize = signal(1);

  // ── Computed ──────────────────────────────────────────────────────────────
  filteredPayments = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const soNum = this.soFilter();
    const method = this.methodFilter();
    const status = this.statusFilter();

    return this.payments().filter(p => {
      const matchSearch = !q ||
        p.receiptNumber.toLowerCase().includes(q) ||
        p.soNumber.toLowerCase().includes(q) ||
        p.customerName.toLowerCase().includes(q) ||
        p.customerCode.toLowerCase().includes(q) ||
        p.referenceNumber.toLowerCase().includes(q) ||
        p.bankOrAccount.toLowerCase().includes(q);

      const matchSo = soNum === 'All' || p.soNumber === soNum;
      const matchMethod = method === 'All' || p.paymentMethod === method;
      const matchStatus = status === 'All' || p.status === status;

      return matchSearch && matchSo && matchMethod && matchStatus;
    });
  });

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredPayments().length / this.pageSize()))
  );

  pageNumbers = computed(() =>
    Array.from({ length: this.totalPages() }, (_, i) => i + 1)
  );

  paginatedPayments = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredPayments().slice(start, start + this.pageSize());
  });

  showingFrom = computed(() =>
    this.filteredPayments().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1
  );

  showingTo = computed(() =>
    Math.min(this.currentPage() * this.pageSize(), this.filteredPayments().length)
  );

  // ── Helpers ───────────────────────────────────────────────────────────────
  private round2(v: number): number {
    return Math.round(v * 100) / 100;
  }

  private todayIso(): string {
    return new Date().toISOString().split('T')[0];
  }

  private nextReceiptNumber(): string {
    const list = this.payments?.() ?? [];
    const maxNum = list.reduce((max, p) => {
      const parts = p.receiptNumber.split('-');
      const n = parseInt(parts[parts.length - 1], 10);
      return isNaN(n) ? max : Math.max(max, n);
    }, 0);
    return `RCP-2026-${String(maxNum + 1).padStart(3, '0')}`;
  }

  getSoRef(soNumber: string): SalesOrderRef | undefined {
    return this.salesOrdersCatalog().find(so => so.soNumber === soNumber);
  }

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const targetSo = params.get('so')?.trim().toUpperCase();
      if (!targetSo) return;

      if (this.getSoRef(targetSo)) {
        this.soFilter.set(targetSo);
      } else {
        this.searchQuery.set(targetSo);
      }
      this.currentPage.set(1);

      const existingReceipts = this.payments().filter(p => p.soNumber.toUpperCase() === targetSo);
      if (existingReceipts.length > 0) {
        this.openViewModal(existingReceipts[0]);
      } else if (this.getSoRef(targetSo)) {
        this.openAddModalForOrder(targetSo);
      }

      // Clear the query parameter from URL so refreshing doesn't re-trigger modal
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true
      });
    });
  }

  /** Formats Sales Order option text with visible remaining balance (or Fully Paid). */
  soOptionLabel(so: SalesOrderRef, excludePaymentId?: number): string {
    const bal = this.soRemainingBalance(so.soNumber, excludePaymentId);
    const balText =
      bal > 0
        ? `Bal: Rs. ${bal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        : 'Fully Paid';
    return `${so.soNumber} (${balText}) — ${so.customerName}`;
  }

  /** Returns e.g. 'Installment 1 of 2' when an SO has multiple non-voided installments. */
  installmentLabel(payment: OrderPayment): string | null {
    if (payment.status === 'Voided') return null;
    const activeForOrder = this.payments()
      .filter(p => p.soNumber === payment.soNumber && p.status !== 'Voided')
      .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate) || a.id - b.id);
    if (activeForOrder.length <= 1) return null;
    const idx = activeForOrder.findIndex(p => p.id === payment.id);
    return idx >= 0 ? `Installment ${idx + 1} of ${activeForOrder.length}` : null;
  }

  /** Total non-voided payments recorded for an SO (optionally excluding a specific payment ID when editing). */
  soPaidTotal(soNumber: string, excludePaymentId?: number): number {
    const list = this.payments?.() ?? [];
    return this.round2(
      list
        .filter(p => p.soNumber === soNumber && p.status !== 'Voided' && p.id !== excludePaymentId)
        .reduce((sum, p) => sum + p.amount, 0)
    );
  }

  /** Remaining unpaid balance on an SO (optionally excluding the payment currently being edited). */
  soRemainingBalance(soNumber: string, excludePaymentId?: number): number {
    const so = this.getSoRef(soNumber);
    if (!so) return 0;
    return Math.max(0, this.round2(so.totalAmount - this.soPaidTotal(soNumber, excludePaymentId)));
  }

  formEditingExcludeId(): number | undefined {
    return this.isEditMode() ? this.selectedPayment()?.id : undefined;
  }

  formSelectedSo(): SalesOrderRef | undefined {
    return this.getSoRef(this.formData.soNumber);
  }

  formMaxReceivable(): number {
    return this.soRemainingBalance(this.formData.soNumber, this.formEditingExcludeId());
  }

  private emptyForm(preferredSoNumber?: string): OrderPaymentFormData {
    const catalog = this.salesOrdersCatalog();
    const defaultSo =
      (preferredSoNumber ? catalog.find(so => so.soNumber === preferredSoNumber) : undefined) ??
      catalog.find(so => this.soRemainingBalance(so.soNumber) > 0) ??
      catalog[0];
    const soNumber = defaultSo?.soNumber ?? '';
    const remaining = soNumber ? this.soRemainingBalance(soNumber) : 0;
    return {
      receiptNumber: this.nextReceiptNumber(),
      soNumber,
      paymentDate: this.todayIso(),
      paymentMethod: 'Bank Transfer',
      referenceNumber: '',
      bankOrAccount: 'Commercial Bank Corporate',
      amount: remaining > 0 ? remaining : 100,
      status: 'Completed',
      notes: ''
    };
  }

  methodIcon(method: OrderPaymentMethod): string {
    switch (method) {
      case 'Bank Transfer':  return 'bi-bank';
      case 'Cheque':         return 'bi-journal-check';
      case 'Cash':           return 'bi-cash-stack';
      case 'Card / POS':     return 'bi-credit-card-2-front';
      case 'Online Gateway': return 'bi-globe2';
    }
  }

  referenceLabel(method: OrderPaymentMethod): string {
    switch (method) {
      case 'Bank Transfer':  return 'Transfer / SLIPS Ref. No.';
      case 'Cheque':         return 'Cheque Number';
      case 'Cash':           return 'Cash Receipt No.';
      case 'Card / POS':     return 'POS Auth / Terminal Ref.';
      case 'Online Gateway': return 'Gateway Transaction ID';
    }
  }

  referencePlaceholder(method: OrderPaymentMethod): string {
    switch (method) {
      case 'Bank Transfer':  return 'e.g. CEFT-790112 or SLIPS ref';
      case 'Cheque':         return 'e.g. CHQ-883012';
      case 'Cash':           return 'e.g. CSH-2026-052';
      case 'Card / POS':     return 'e.g. POS-442190';
      case 'Online Gateway': return 'e.g. PGW-9930500';
    }
  }

  statusBadgeClass(status: OrderPaymentStatus): string {
    switch (status) {
      case 'Completed':        return 'pay-status-completed';
      case 'Pending Clearing': return 'pay-status-pending';
      case 'Voided':           return 'pay-status-voided';
    }
  }

  canClear(payment: OrderPayment): boolean {
    return payment.status === 'Pending Clearing';
  }

  canEdit(payment: OrderPayment): boolean {
    return payment.status !== 'Voided';
  }

  canDelete(payment: OrderPayment): boolean {
    return payment.status === 'Pending Clearing' || payment.status === 'Voided';
  }

  private focusGroupInput(event?: Event): void {
    const btn = event?.currentTarget as HTMLElement | null;
    const input = btn?.closest('.input-group')?.querySelector('input') as HTMLInputElement | null;
    input?.focus();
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

  setSoFilter(soNum: string): void {
    this.soFilter.set(soNum);
    this.currentPage.set(1);
  }

  setMethodFilter(method: string): void {
    this.methodFilter.set(method);
    this.currentPage.set(1);
  }

  setStatusFilter(status: string): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
  }

  // ── Record / Edit Payment Modal Actions ───────────────────────────────────
  openAddModal(): void {
    const candidateSo =
      this.soFilter() !== 'All'
        ? this.soFilter()
        : this.searchQuery().trim().toUpperCase();
    const preselect =
      candidateSo && this.getSoRef(candidateSo) && this.soRemainingBalance(candidateSo) > 0
        ? candidateSo
        : undefined;
    this.isEditMode.set(false);
    this.selectedPayment.set(null);
    this.formData = this.emptyForm(preselect);
    this.showModal.set(true);
  }

  openAddModalForOrder(soNumber: string): void {
    this.isEditMode.set(false);
    this.selectedPayment.set(null);
    this.formData = this.emptyForm(soNumber);
    this.showModal.set(true);
  }

  recordNextInstallment(soNumber: string): void {
    this.closeViewModal();
    this.openAddModalForOrder(soNumber);
  }

  openEditModal(payment: OrderPayment): void {
    this.isEditMode.set(true);
    this.selectedPayment.set(payment);
    this.formData = {
      receiptNumber: payment.receiptNumber,
      soNumber: payment.soNumber,
      paymentDate: payment.paymentDate,
      paymentMethod: payment.paymentMethod,
      referenceNumber: payment.referenceNumber,
      bankOrAccount: payment.bankOrAccount,
      amount: payment.amount,
      status: payment.status,
      notes: payment.notes ?? ''
    };
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  resetForm(): void {
    const p = this.selectedPayment();
    if (this.isEditMode() && p) {
      this.openEditModal(p);
    } else {
      this.formData = this.emptyForm();
    }
  }

  onSoChange(soNumber: string): void {
    const remaining = this.soRemainingBalance(soNumber, this.formEditingExcludeId());
    this.formData.amount = remaining;
  }

  fillFullBalance(): void {
    this.formData.amount = this.formMaxReceivable();
  }

  adjustAmount(delta: number, event?: Event): void {
    const max = this.formMaxReceivable();
    const next = this.round2((Number(this.formData.amount) || 0) + delta);
    this.formData.amount = max > 0 ? Math.min(max, Math.max(0, next)) : Math.max(0, next);
    this.focusGroupInput(event);
  }

  savePayment(): void {
    const receiptNumber = this.formData.receiptNumber.trim().toUpperCase();
    const so = this.getSoRef(this.formData.soNumber);
    const refNo = this.formData.referenceNumber.trim();
    const bank = this.formData.bankOrAccount.trim();
    const amount = this.round2(Number(this.formData.amount) || 0);

    if (!receiptNumber) {
      alert('Receipt number is required.');
      return;
    }

    if (!so) {
      alert('Please select a sales order.');
      return;
    }

    if (!refNo) {
      alert(`${this.referenceLabel(this.formData.paymentMethod)} is required.`);
      return;
    }

    if (amount <= 0) {
      alert('Payment amount must be greater than 0.');
      return;
    }

    const maxReceivable = this.formMaxReceivable();
    if (this.formData.status !== 'Voided' && amount > maxReceivable + 0.001) {
      alert(
        `Payment amount (Rs. ${amount.toFixed(2)}) exceeds the remaining Sales Order balance (Rs. ${maxReceivable.toFixed(2)}).`
      );
      return;
    }

    const editingId = this.formEditingExcludeId();
    if (this.payments().some(p => p.id !== editingId && p.receiptNumber.toUpperCase() === receiptNumber)) {
      alert(`A payment receipt with number "${receiptNumber}" already exists.`);
      return;
    }

    const payload = {
      receiptNumber,
      soNumber: so.soNumber,
      customerCode: so.customerCode,
      customerName: so.customerName,
      paymentDate: this.formData.paymentDate,
      paymentMethod: this.formData.paymentMethod,
      referenceNumber: refNo,
      bankOrAccount: bank || 'Main Treasury Account',
      amount,
      status: this.formData.status,
      notes: this.formData.notes.trim() || undefined
    };

    if (editingId !== undefined) {
      this.payments.update(list =>
        list.map(p => (p.id === editingId ? { ...p, ...payload } : p))
      );
    } else {
      const newId = Math.max(0, ...this.payments().map(p => p.id)) + 1;
      this.payments.update(list => [{ id: newId, ...payload }, ...list]);
      this.currentPage.set(1);
    }

    this.closeModal();
  }

  markAsCleared(payment: OrderPayment): void {
    if (!this.canClear(payment)) return;
    this.payments.update(list =>
      list.map(p => (p.id === payment.id ? { ...p, status: 'Completed' } : p))
    );
    if (this.viewingPayment()?.id === payment.id) {
      this.viewingPayment.set({ ...payment, status: 'Completed' });
    }
  }

  deletePayment(payment: OrderPayment): void {
    const confirmed = confirm(
      `Are you sure you want to delete payment "${payment.receiptNumber}" (${payment.soNumber} · ${payment.customerName})?`
    );
    if (!confirmed) return;

    this.payments.update(list => list.filter(p => p.id !== payment.id));
    if (this.currentPage() > this.totalPages()) {
      this.currentPage.set(this.totalPages());
    }
  }

  // ── View Payment & SO Ledger Modal Actions ────────────────────────────────
  openViewModal(payment: OrderPayment): void {
    this.viewingPayment.set(payment);
    this.ledgerPage.set(1);
    this.showViewModal.set(true);
  }

  closeViewModal(): void {
    this.showViewModal.set(false);
  }

  soPaymentHistory(): OrderPayment[] {
    const vp = this.viewingPayment();
    if (!vp) return [];
    return this.payments().filter(p => p.soNumber === vp.soNumber);
  }

  ledgerTotalPages(): number {
    return Math.max(1, Math.ceil(this.soPaymentHistory().length / this.ledgerPageSize()));
  }

  ledgerPageNumbers(): number[] {
    return Array.from({ length: this.ledgerTotalPages() }, (_, i) => i + 1);
  }

  pagedSoPaymentHistory(): OrderPayment[] {
    const list = this.soPaymentHistory();
    const size = this.ledgerPageSize();
    const start = (this.ledgerPage() - 1) * size;
    return list.slice(start, start + size);
  }

  ledgerShowingFrom(): number {
    const len = this.soPaymentHistory().length;
    return len === 0 ? 0 : (this.ledgerPage() - 1) * this.ledgerPageSize() + 1;
  }

  ledgerShowingTo(): number {
    const len = this.soPaymentHistory().length;
    return Math.min(this.ledgerPage() * this.ledgerPageSize(), len);
  }

  goToLedgerPage(page: number): void {
    if (page >= 1 && page <= this.ledgerTotalPages()) {
      this.ledgerPage.set(page);
    }
  }
}
