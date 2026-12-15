import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AutoPageSizeDirective } from '../../../shared/directives/auto-page-size.directive';
import { pageWindow } from '../../../shared/utils/pagination';
import {
  COURIER_SERVICE_TYPES,
  CourierService,
  CourierServiceDetails,
  CourierServiceType,
  CourierStoreService
} from '../courier-store.service';
import { DispatchStoreService } from '../dispatch-store.service';

@Component({
  selector: 'app-courier-service',
  standalone: true,
  imports: [CommonModule, FormsModule, AutoPageSizeDirective],
  templateUrl: './courier-service.component.html',
  styleUrls: ['./courier-service.component.scss']
})
export class CourierServiceComponent {
  private readonly store = inject(CourierStoreService);
  private readonly dispatchStore = inject(DispatchStoreService);
  private readonly router = inject(Router);

  readonly couriers = this.store.couriers;
  readonly serviceTypes = COURIER_SERVICE_TYPES;

  // ── Filters & Pagination ─────────────────────────────────────────────────
  searchQuery  = signal('');
  typeFilter   = signal('All');
  statusFilter = signal('All');
  currentPage  = signal(1);
  pageSize     = signal(5);

  filteredCouriers = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const type = this.typeFilter();
    const status = this.statusFilter();
    return this.couriers().filter(c =>
      (!q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.coverage.toLowerCase().includes(q)) &&
      (type === 'All' || c.serviceType === type) &&
      (status === 'All' || c.status === status)
    );
  });

  totalPages  = computed(() => Math.max(1, Math.ceil(this.filteredCouriers().length / this.pageSize())));
  pageNumbers = computed(() => pageWindow(this.currentPage(), this.totalPages()));

  paginatedCouriers = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredCouriers().slice(start, start + this.pageSize());
  });

  showingFrom = computed(() =>
    this.filteredCouriers().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1
  );
  showingTo = computed(() => Math.min(this.currentPage() * this.pageSize(), this.filteredCouriers().length));

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) this.currentPage.set(page);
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

  // ── Row helpers ──────────────────────────────────────────────────────────
  typeIcon(type: CourierServiceType): string {
    switch (type) {
      case 'Courier Company': return 'bi-truck';
      case 'Own Fleet':       return 'bi-truck-front';
      case 'Customer Pickup': return 'bi-shop-window';
    }
  }

  trackingSite(c: CourierService): string | null {
    return this.store.trackingSite(c);
  }

  usage(c: CourierService): { open: number; total: number } {
    return this.dispatchStore.courierUsage().get(c.name) ?? { open: 0, total: 0 };
  }

  /** A courier that has dispatches is kept for their history; deactivate it instead. */
  canDelete(c: CourierService): boolean {
    return this.usage(c).total === 0;
  }

  viewDispatches(c: CourierService): void {
    this.router.navigate(['/dispatches'], { queryParams: { courier: c.name } });
  }

  toggleStatus(c: CourierService): void {
    this.store.toggleStatus(c.id);
  }

  deleteCourier(c: CourierService): void {
    if (!this.canDelete(c)) return;
    if (!confirm(`Are you sure you want to delete courier service "${c.name} (${c.code})"?`)) return;
    this.store.remove(c.id);
    if (this.currentPage() > this.totalPages()) this.currentPage.set(this.totalPages());
  }

  // ── Add / Edit Modal ─────────────────────────────────────────────────────
  showModal = signal(false);
  editing   = signal<CourierService | null>(null);
  formData: CourierServiceDetails = this.emptyForm();

  private emptyForm(): CourierServiceDetails {
    return {
      code: this.store.nextCode(),
      name: '',
      serviceType: 'Courier Company',
      contactPerson: '',
      phone: '',
      email: '',
      coverage: '',
      trackingUrl: '',
      status: 'Active'
    };
  }

  openAddModal(): void {
    this.editing.set(null);
    this.formData = this.emptyForm();
    this.showModal.set(true);
  }

  openEditModal(c: CourierService): void {
    this.editing.set(c);
    const { id, ...details } = c;
    this.formData = { ...details, trackingUrl: details.trackingUrl ?? '' };
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  resetForm(): void {
    const c = this.editing();
    c ? this.openEditModal(c) : (this.formData = this.emptyForm());
  }

  /** Only courier companies give tracking numbers. */
  get hasTracking(): boolean {
    return this.formData.serviceType === 'Courier Company';
  }

  private isWebAddress(url: string): boolean {
    try {
      return /^https?:$/.test(new URL(url).protocol);
    } catch {
      return false;
    }
  }

  save(): void {
    const editing = this.editing();
    const f = this.formData;
    const details: CourierServiceDetails = {
      code: f.code.trim().toUpperCase(),
      name: f.name.trim(),
      serviceType: f.serviceType,
      contactPerson: f.contactPerson.trim(),
      phone: f.phone.trim(),
      email: f.email.trim(),
      coverage: f.coverage.trim(),
      trackingUrl: this.hasTracking ? f.trackingUrl?.trim() || undefined : undefined,
      status: f.status
    };

    if (!details.name || !details.code) {
      alert('Courier name and code are required.');
      return;
    }
    const others = this.couriers().filter(c => c.id !== editing?.id);
    if (others.some(c => c.code.toUpperCase() === details.code)) {
      alert(`Courier code "${details.code}" is already in use.`);
      return;
    }
    if (others.some(c => c.name.toLowerCase() === details.name.toLowerCase())) {
      alert(`A courier service named "${details.name}" already exists.`);
      return;
    }
    if (!details.phone) {
      alert('Phone number is required.');
      return;
    }
    if (details.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) {
      alert('Please enter a valid email address.');
      return;
    }
    if (details.trackingUrl && !this.isWebAddress(details.trackingUrl)) {
      alert('Please enter a valid tracking link starting with http:// or https://');
      return;
    }

    if (editing) {
      this.store.update(editing.id, details);
      this.dispatchStore.renameCourier(editing.name, details.name);
    } else {
      this.store.add(details);
      this.currentPage.set(1);
    }
    this.closeModal();
  }
}
