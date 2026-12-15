import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AutoPageSizeDirective } from '../../../shared/directives/auto-page-size.directive';
import { pageWindow } from '../../../shared/utils/pagination';
import { CustomerStoreService } from '../../customer-management/customer-store.service';
import { Dispatch, DispatchStatus, DispatchStoreService } from '../dispatch-store.service';
import { CourierStoreService } from '../courier-store.service';
import type { SalesOrder } from '../../sales-order-management/sales-order/sales-order.component';

interface DispatchFormData {
  soNumber: string;
  deliveryAddress: string;
  dispatchDate: string;
  courier: string;
  trackingNumber: string;
  notes: string;
}

/** Next status the user can move a dispatch to. */
type StatusStep = 'In Transit' | 'Delivered' | 'Returned';

@Component({
  selector: 'app-dispatch',
  standalone: true,
  imports: [CommonModule, FormsModule, AutoPageSizeDirective],
  templateUrl: './dispatch.component.html',
  styleUrls: ['./dispatch.component.scss']
})
export class DispatchComponent implements OnInit {
  private readonly store = inject(DispatchStoreService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly customerStore = inject(CustomerStoreService);
  private readonly courierStore = inject(CourierStoreService);

  /** Every courier, for the filter (managed on the Courier Services page). */
  readonly couriers = computed(() => this.courierStore.couriers().map(c => c.name));
  readonly statusFilters: readonly ('All' | DispatchStatus)[] = ['All', 'Packed', 'In Transit', 'Delivered', 'Returned'];

  ngOnInit(): void {
    // Sales Orders → "View Dispatch" links here with ?view=DSP-xxxx
    this.route.queryParamMap.subscribe(params => {
      // Courier Services → "View Dispatches" links here with ?courier=<name>
      const courier = params.get('courier');
      if (courier) {
        this.setCourierFilter(courier);
        this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
        return;
      }
      const number = params.get('view')?.trim().toUpperCase();
      if (!number) return;
      const d = this.store.dispatches().find(x => x.dispatchNumber.toUpperCase() === number);
      if (d) {
        this.onSearch(d.dispatchNumber);
        this.openView(d);
      }
      // Clear the parameter so a refresh doesn't open it again
      this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    });
  }

  // ── Filters & Pagination ─────────────────────────────────────────────────
  searchQuery   = signal('');
  courierFilter = signal('All');
  statusFilter  = signal<'All' | DispatchStatus>('All');
  currentPage   = signal(1);
  pageSize      = signal(5);

  filteredDispatches = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const courier = this.courierFilter();
    const status = this.statusFilter();
    return this.store.dispatches().filter(d => {
      const matchSearch = !q ||
        d.dispatchNumber.toLowerCase().includes(q) ||
        d.soNumber.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.customerCode.toLowerCase().includes(q) ||
        d.trackingNumber.toLowerCase().includes(q) ||
        d.deliveryAddress.toLowerCase().includes(q);
      return matchSearch &&
        (courier === 'All' || d.courier === courier) &&
        (status === 'All' || d.status === status);
    });
  });

  totalPages  = computed(() => Math.max(1, Math.ceil(this.filteredDispatches().length / this.pageSize())));
  pageNumbers = computed(() => pageWindow(this.currentPage(), this.totalPages()));
  paginatedDispatches = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredDispatches().slice(start, start + this.pageSize());
  });
  showingFrom = computed(() => this.filteredDispatches().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1);
  showingTo   = computed(() => Math.min(this.currentPage() * this.pageSize(), this.filteredDispatches().length));

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) this.currentPage.set(page);
  }

  onSearch(q: string): void {
    this.searchQuery.set(q);
    this.currentPage.set(1);
  }

  setCourierFilter(c: string): void {
    this.courierFilter.set(c);
    this.currentPage.set(1);
  }

  setStatusFilter(s: 'All' | DispatchStatus): void {
    this.statusFilter.set(s);
    this.currentPage.set(1);
  }

  // ── Helpers ──────────────────────────────────────────────────────────────
  totalUnits(so: SalesOrder | undefined): number {
    return so ? so.items.reduce((sum, i) => sum + i.quantity, 0) : 0;
  }

  /** Date the dispatch reached its current status (shown under the status badge). */
  stepDate(d: Dispatch): string {
    return this.store.stepDate(d);
  }

  canEdit(d: Dispatch): boolean {
    return d.status === 'Packed';
  }

  canDelete(d: Dispatch): boolean {
    return d.status === 'Packed';
  }

  canUpdateStatus(d: Dispatch): boolean {
    return d.status === 'Packed' || d.status === 'In Transit';
  }

  statusClass(s: DispatchStatus): string {
    return 'dsp-' + s.toLowerCase().replace(' ', '-');
  }

  statusIcon(s: DispatchStatus): string {
    switch (s) {
      case 'Packed':     return 'bi-box-seam';
      case 'In Transit': return 'bi-truck';
      case 'Delivered':  return 'bi-check-circle-fill';
      case 'Returned':   return 'bi-arrow-return-left';
    }
  }

  private todayIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // ── Add / Edit Dispatch ──────────────────────────────────────────────────
  showFormModal = signal(false);
  editing       = signal<Dispatch | null>(null);
  formData: DispatchFormData = this.emptyForm();

  /** Orders offered in the form: confirmed and not yet dispatched. */
  readonly dispatchableOrders = this.store.dispatchableOrders;

  /** The order chosen in the form. */
  get formOrder(): SalesOrder | undefined {
    return this.formData.soNumber ? this.store.findOrder(this.formData.soNumber) : undefined;
  }

  get formNumber(): string {
    return this.editing()?.dispatchNumber ?? this.store.nextNumber();
  }

  private emptyForm(): DispatchFormData {
    return {
      soNumber: '',
      deliveryAddress: '',
      dispatchDate: this.todayIso(),
      courier: this.courierStore.activeCouriers()[0]?.name ?? '',
      trackingNumber: '',
      notes: ''
    };
  }

  private formFrom(d: Dispatch): DispatchFormData {
    return {
      soNumber: d.soNumber,
      deliveryAddress: d.deliveryAddress,
      dispatchDate: d.dispatchDate,
      courier: d.courier,
      trackingNumber: d.trackingNumber,
      notes: d.notes ?? ''
    };
  }

  openAddModal(): void {
    this.editing.set(null);
    this.formData = this.emptyForm();
    this.showFormModal.set(true);
  }

  openEditModal(d: Dispatch): void {
    if (!this.canEdit(d)) return;
    this.editing.set(d);
    this.formData = this.formFrom(d);
    this.showFormModal.set(true);
  }

  closeFormModal(): void {
    this.showFormModal.set(false);
  }

  resetForm(): void {
    const d = this.editing();
    this.formData = d ? this.formFrom(d) : this.emptyForm();
  }

  /** Active couriers, plus the dispatch's current one if it has since been deactivated. */
  get formCouriers(): string[] {
    const names = this.courierStore.activeCouriers().map(c => c.name);
    const current = this.formData.courier;
    return current && !names.includes(current) ? [current, ...names] : names;
  }

  /** Tracking field hint that suits the chosen courier's type. */
  get trackingPlaceholder(): string {
    switch (this.courierStore.findByName(this.formData.courier)?.serviceType) {
      case 'Own Fleet':       return 'Vehicle no., e.g. WP LB-4521';
      case 'Customer Pickup': return 'Not needed for pickups';
      default:                return 'e.g. IEC-88213451';
    }
  }

  trackingLink(d: Dispatch): string | null {
    return this.courierStore.trackingLink(d.courier, d.trackingNumber);
  }

  /** Choosing an order fills in the customer's address. */
  onOrderChange(soNumber: string): void {
    const so = this.store.findOrder(soNumber);
    const customer = so ? this.customerStore.findByCode(so.customerCode) : undefined;
    this.formData.deliveryAddress = customer?.address ?? '';
  }

  saveDispatch(): void {
    const editing = this.editing();
    const so = this.formOrder;
    const deliveryAddress = this.formData.deliveryAddress.trim();
    const trackingNumber = this.formData.trackingNumber.trim();

    if (!so) {
      alert('Please select a sales order.');
      return;
    }
    if (!deliveryAddress) {
      alert('Delivery address is required.');
      return;
    }
    if (!this.formData.dispatchDate) {
      alert('Dispatch date is required.');
      return;
    }
    if (this.formData.dispatchDate < so.orderDate) {
      alert('Dispatch date cannot be earlier than the order date.');
      return;
    }
    if (!this.formData.courier) {
      alert('Please select a courier.');
      return;
    }

    const details = {
      deliveryAddress,
      dispatchDate: this.formData.dispatchDate,
      courier: this.formData.courier,
      trackingNumber,
      notes: this.formData.notes.trim() || undefined
    };

    if (editing) {
      this.store.update(editing.id, details);
    } else {
      this.store.create({ soNumber: so.soNumber, ...details });
      this.currentPage.set(1);
    }
    this.closeFormModal();
  }

  deleteDispatch(d: Dispatch): void {
    if (!this.canDelete(d)) return;
    if (!confirm(`Delete dispatch "${d.dispatchNumber}" for ${d.soNumber}? The order goes back to the list of orders to dispatch.`)) return;
    this.store.remove(d.id);
    if (this.currentPage() > this.totalPages()) this.currentPage.set(this.totalPages());
  }

  // ── View Details ─────────────────────────────────────────────────────────
  viewing = signal<Dispatch | null>(null);

  readonly viewItemsPageSize = 3;
  viewItemsPage = signal(1);

  private viewItems = computed(() => {
    const v = this.viewing();
    return v ? this.store.findOrder(v.soNumber)?.items ?? [] : [];
  });
  viewItemsTotalPages = computed(() => Math.max(1, Math.ceil(this.viewItems().length / this.viewItemsPageSize)));
  pagedViewItems = computed(() => {
    const start = (this.viewItemsPage() - 1) * this.viewItemsPageSize;
    return this.viewItems().slice(start, start + this.viewItemsPageSize);
  });
  viewItemFillers = computed(() => Array(this.viewItemsPageSize - this.pagedViewItems().length).fill(0));
  viewItemsTotalUnits = computed(() => this.viewItems().reduce((sum, i) => sum + i.quantity, 0));
  viewItemsCount = computed(() => this.viewItems().length);

  goToViewItemsPage(page: number): void {
    if (page >= 1 && page <= this.viewItemsTotalPages()) this.viewItemsPage.set(page);
  }

  openView(d: Dispatch): void {
    this.viewing.set(d);
    this.viewItemsPage.set(1);
  }

  closeView(): void {
    this.viewing.set(null);
  }

  // ── Update Status ────────────────────────────────────────────────────────
  statusTarget = signal<Dispatch | null>(null);
  statusStep: StatusStep = 'In Transit';
  statusDate = '';
  receivedBy = '';
  returnReason = '';

  /** Icons on the New Status choices in the Update Status window. */
  stepIcon(s: StatusStep): string {
    switch (s) {
      case 'In Transit': return 'bi-truck';
      case 'Delivered':  return 'bi-send-check';
      case 'Returned':   return 'bi-send-dash';
    }
  }

  /** Steps open to a dispatch from its current status. */
  stepsFor(d: Dispatch): StatusStep[] {
    return d.status === 'Packed' ? ['In Transit'] : d.status === 'In Transit' ? ['Delivered', 'Returned'] : [];
  }

  openStatusModal(d: Dispatch): void {
    if (!this.canUpdateStatus(d)) return;
    this.statusTarget.set(d);
    this.statusStep = this.stepsFor(d)[0];
    this.statusDate = this.todayIso();
    this.receivedBy = '';
    this.returnReason = '';
  }

  closeStatusModal(): void {
    this.statusTarget.set(null);
  }

  saveStatus(): void {
    const d = this.statusTarget();
    if (!d) return;

    // Delivered / Returned happen after the goods left; In Transit after packing.
    const earliest = this.statusStep === 'In Transit' ? d.dispatchDate : (d.inTransitDate ?? d.dispatchDate);
    if (!this.statusDate) {
      alert('Please enter the date.');
      return;
    }
    if (this.statusDate < earliest) {
      alert(`The date cannot be earlier than ${earliest}.`);
      return;
    }

    switch (this.statusStep) {
      case 'In Transit':
        this.store.markInTransit(d.id, this.statusDate);
        break;
      case 'Delivered': {
        const by = this.receivedBy.trim();
        if (!by) {
          alert('Please enter who received the goods.');
          return;
        }
        this.store.markDelivered(d.id, this.statusDate, by);
        break;
      }
      case 'Returned': {
        const reason = this.returnReason.trim();
        if (!reason) {
          alert('Please enter why the delivery was returned.');
          return;
        }
        this.store.markReturned(d.id, this.statusDate, reason);
        break;
      }
    }

    // Keep an open details view in step with the change
    if (this.viewing()?.id === d.id) {
      this.viewing.set(this.store.dispatches().find(x => x.id === d.id) ?? null);
    }
    this.closeStatusModal();
  }
}
