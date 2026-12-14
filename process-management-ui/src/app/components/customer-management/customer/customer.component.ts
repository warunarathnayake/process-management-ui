import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AutoPageSizeDirective } from '../../../shared/directives/auto-page-size.directive';
import { pageWindow } from '../../../shared/utils/pagination';
import { SalesOrderStoreService } from '../../sales-order-management/sales-order-store.service';
import { CUSTOMER_TYPES, Customer, CustomerStoreService } from '../customer-store.service';
import { CustomerFormModalComponent, CustomerSavedEvent } from '../customer-form-modal/customer-form-modal.component';
import { CustomerHistoryModalComponent } from '../customer-history-modal/customer-history-modal.component';
import { Router } from '@angular/router';

@Component({
  selector: 'app-customer',
  standalone: true,
  imports: [CommonModule, FormsModule, AutoPageSizeDirective, CustomerFormModalComponent, CustomerHistoryModalComponent],
  templateUrl: './customer.component.html',
  styleUrls: ['./customer.component.scss']
})
export class CustomerComponent {
  private readonly salesStore = inject(SalesOrderStoreService);
  private readonly customerStore = inject(CustomerStoreService);
  private readonly router = inject(Router);

  /** Shared with Sales Orders, so new customers can be ordered for straight away. */
  readonly customers = this.customerStore.customers;

  readonly customerTypes = CUSTOMER_TYPES;

  // ── State ────────────────────────────────────────────────────────────────
  searchQuery      = signal('');
  typeFilter       = signal('All');
  statusFilter     = signal('All');
  showModal        = signal(false);
  selectedCustomer = signal<Customer | null>(null);
  historyCustomer  = signal<Customer | null>(null);

  // ── Pagination State ──────────────────────────────────────────────────────
  currentPage = signal(1);
  pageSize    = signal(5);

  // ── Computed ──────────────────────────────────────────────────────────────
  /**
   * Joined date = the customer's first real order (Confirmed, Dispatched or
   * Delivered). Drafts and cancelled orders do not make someone a customer.
   */
  firstOrderDates = computed(() => {
    const map = new Map<string, string>();
    for (const so of this.salesStore.salesOrders()) {
      if (so.status !== 'Confirmed' && so.status !== 'Dispatched' && so.status !== 'Delivered') continue;
      const prev = map.get(so.customerCode);
      if (!prev || so.orderDate < prev) map.set(so.customerCode, so.orderDate);
    }
    return map;
  });

  joinedDate(c: Customer): string | null {
    return this.firstOrderDates().get(c.code) ?? null;
  }

  filteredCustomers = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const type = this.typeFilter();
    const status = this.statusFilter();

    return this.customers().filter(c => {
      const matchSearch = !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.customerType.toLowerCase().includes(q);

      const matchType = type === 'All' || c.customerType === type;
      const matchStatus = status === 'All' || c.status === status;

      return matchSearch && matchType && matchStatus;
    });
  });

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredCustomers().length / this.pageSize()))
  );

  pageNumbers = computed(() => pageWindow(this.currentPage(), this.totalPages()));

  paginatedCustomers = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredCustomers().slice(start, start + this.pageSize());
  });

  showingFrom = computed(() =>
    this.filteredCustomers().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1
  );

  showingTo = computed(() =>
    Math.min(this.currentPage() * this.pageSize(), this.filteredCustomers().length)
  );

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

  setTypeFilter(type: string): void {
    this.typeFilter.set(type);
    this.currentPage.set(1);
  }

  setStatusFilter(status: string): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
  }

  // ── Purchase History ──────────────────────────────────────────────────────
  openHistory(c: Customer): void {
    this.historyCustomer.set(c);
  }

  // ── CRUD Actions ──────────────────────────────────────────────────────────
  openAddModal(): void {
    this.selectedCustomer.set(null);
    this.showModal.set(true);
  }

  openEditModal(c: Customer): void {
    this.selectedCustomer.set(c);
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  onCustomerSaved(event: CustomerSavedEvent): void {
    const wasNew = this.selectedCustomer() === null;
    this.closeModal();
    if (wasNew) {
      this.currentPage.set(1);
    }
    if (event.placeOrder) {
      this.placeOrder(event.customer.code);
    }
  }

  /** Opens Sales Orders with a new order started for this customer. */
  placeOrder(code: string): void {
    this.router.navigate(['/sales-orders'], { queryParams: { customer: code } });
  }

  deleteCustomer(c: Customer): void {
    const confirmed = confirm(`Are you sure you want to delete customer "${c.name} (${c.code})"?`);
    if (!confirmed) return;

    this.customerStore.remove(c.id);
    if (this.currentPage() > this.totalPages()) {
      this.currentPage.set(this.totalPages());
    }
  }

  toggleStatus(c: Customer): void {
    this.customerStore.toggleStatus(c.id);
  }
}
