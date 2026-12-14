import { Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Customer } from '../customer-store.service';
import {
  DerivedOrderPaymentStatus,
  SalesOrderStoreService
} from '../../sales-order-management/sales-order-store.service';
import type { SalesOrder, SalesOrderStatus } from '../../sales-order-management/sales-order/sales-order.component';
import { pageWindow } from '../../../shared/utils/pagination';

/** Orders that count towards totals; drafts and cancelled orders do not. */
const COUNTED: ReadonlySet<SalesOrderStatus> = new Set<SalesOrderStatus>(['Confirmed', 'Dispatched', 'Delivered']);

interface HistoryRow {
  so: SalesOrder;
  netTotal: number;
  payment: DerivedOrderPaymentStatus;
  counted: boolean;
}

/** A customer's purchase history: summary figures and their sales orders. */
@Component({
  selector: 'app-customer-history-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './customer-history-modal.component.html',
  styleUrls: ['./customer-history-modal.component.scss']
})
export class CustomerHistoryModalComponent {
  private readonly orderStore = inject(SalesOrderStoreService);
  private readonly router = inject(Router);

  private readonly customerSig = signal<Customer | null>(null);

  @Input({ required: true })
  set customer(c: Customer) {
    this.customerSig.set(c);
    this.currentPage.set(1);
  }
  get customer(): Customer {
    return this.customerSig()!;
  }

  @Output() closed = new EventEmitter<void>();
  /** The user chose "Place Order" for this customer. */
  @Output() placeOrder = new EventEmitter<string>();

  // ── Pagination (fixed height: the modal must not grow or scroll) ─────────
  readonly pageSize = 5;
  currentPage = signal(1);

  // ── Data ─────────────────────────────────────────────────────────────────
  /** Every order of the customer, newest first. */
  rows = computed<HistoryRow[]>(() => {
    const code = this.customerSig()?.code;
    if (!code) return [];
    this.orderStore.payments(); // re-evaluate when payments change
    return this.orderStore.salesOrders()
      .filter(so => so.customerCode === code)
      .sort((a, b) => b.orderDate.localeCompare(a.orderDate) || b.soNumber.localeCompare(a.soNumber))
      .map(so => ({
        so,
        netTotal: this.orderStore.orderNetTotal(so),
        payment: this.orderStore.orderPaymentStatus(so),
        counted: COUNTED.has(so.status)
      }));
  });

  summary = computed(() => {
    const counted = this.rows().filter(r => r.counted);
    let spent = 0;
    let outstanding = 0;
    let clearing = 0;
    for (const r of counted) {
      const settled = this.orderStore.orderSettledPaid(r.so.soNumber);
      const nonVoided = this.orderStore.orderNonVoidedPaid(r.so.soNumber);
      spent += r.netTotal;
      outstanding += Math.max(0, r.netTotal - settled);
      clearing += Math.max(0, Math.min(r.netTotal, nonVoided) - settled);
    }
    const dates = counted.map(r => r.so.orderDate).sort();
    return {
      orders: counted.length,
      spent: Math.round(spent * 100) / 100,
      outstanding: Math.round(outstanding * 100) / 100,
      /** Part of the outstanding amount already received but not yet cleared (e.g. cheques). */
      clearing: Math.round(clearing * 100) / 100,
      joined: dates[0] ?? null,
      lastOrder: dates[dates.length - 1] ?? null
    };
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.rows().length / this.pageSize)));
  pageNumbers = computed(() => pageWindow(this.currentPage(), this.totalPages()));

  pagedRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.rows().slice(start, start + this.pageSize);
  });

  /** Blank rows that keep the table the same height on a short last page. */
  fillerRows = computed(() =>
    this.rows().length === 0 ? [] : Array(this.pageSize - this.pagedRows().length).fill(0)
  );

  showingFrom = computed(() => this.rows().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize + 1);
  showingTo = computed(() => Math.min(this.currentPage() * this.pageSize, this.rows().length));

  // ── Actions ──────────────────────────────────────────────────────────────
  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  /** Opens the order's details in Sales Orders. */
  openOrder(so: SalesOrder): void {
    this.router.navigate(['/sales-orders'], { queryParams: { view: so.soNumber } });
  }

  close(): void {
    this.closed.emit();
  }

  // ── Badges (same colours as Sales Orders) ────────────────────────────────
  statusClass(status: SalesOrderStatus): string {
    return 'so-status-' + status.toLowerCase();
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

  paymentClass(p: DerivedOrderPaymentStatus): string {
    switch (p) {
      case 'Paid':             return 'so-pay-paid';
      case 'Pending Clearing': return 'so-pay-clearing';
      case 'Partially Paid':   return 'so-pay-partial';
      default:                 return 'so-pay-unpaid';
    }
  }

  paymentIcon(p: DerivedOrderPaymentStatus): string {
    switch (p) {
      case 'Paid':             return 'bi-check-circle-fill';
      case 'Pending Clearing': return 'bi-hourglass-split';
      case 'Partially Paid':   return 'bi-pie-chart-fill';
      default:                 return 'bi-dash-circle';
    }
  }
}
