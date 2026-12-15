import { Injectable, computed, inject, signal } from '@angular/core';
import { SalesOrderStoreService } from '../sales-order-management/sales-order-store.service';
import type { SalesOrder, SalesOrderStatus } from '../sales-order-management/sales-order/sales-order.component';

/**
 * Packed     → goods packed, waiting for pickup (order becomes Packed)
 * In Transit → left the warehouse                (order becomes Dispatched)
 * Delivered  → received by the customer          (order becomes Delivered)
 * Returned   → delivery failed / sent back       (order becomes Returned; it can be dispatched again)
 */
export type DispatchStatus = 'Packed' | 'In Transit' | 'Delivered' | 'Returned';

export interface Dispatch {
  id: number;
  dispatchNumber: string;
  soNumber: string;
  customerCode: string;
  customerName: string;
  deliveryAddress: string;
  /** Date the goods were packed and the dispatch was created. */
  dispatchDate: string;
  courier: string;
  /** Tracking number, or vehicle number for own deliveries. */
  trackingNumber: string;
  status: DispatchStatus;
  inTransitDate?: string;
  deliveredDate?: string;
  receivedBy?: string;
  returnedDate?: string;
  returnReason?: string;
  notes?: string;
}

export type DispatchDetails = Pick<Dispatch,
  'soNumber' | 'deliveryAddress' | 'dispatchDate' | 'courier' | 'trackingNumber' | 'notes'>;

/** Shared dispatch records; keeps each sales order's status in step with its dispatch. */
@Injectable({ providedIn: 'root' })
export class DispatchStoreService {
  private readonly orderStore = inject(SalesOrderStoreService);

  readonly dispatches = signal<Dispatch[]>([
    {
      id: 1, dispatchNumber: 'DSP-2026-001', soNumber: 'SO-2026-001',
      customerCode: 'CUS-001', customerName: 'Ceylon Luxe Spa & Wellness',
      deliveryAddress: 'No. 42, Galle Road, Colombo 03, Sri Lanka',
      dispatchDate: '2026-02-13', courier: 'Own Delivery Van', trackingNumber: 'WP LB-4521',
      status: 'Delivered', inTransitDate: '2026-02-14', deliveredDate: '2026-02-15', receivedBy: 'Dilini Jayawardena'
    },
    {
      id: 2, dispatchNumber: 'DSP-2026-002', soNumber: 'SO-2026-002',
      customerCode: 'CUS-002', customerName: 'Serene Grand Hotels & Resorts',
      deliveryAddress: 'Lighthouse Street, Galle Fort, Sri Lanka',
      dispatchDate: '2026-02-21', courier: 'Island Express Couriers', trackingNumber: 'IEC-88213451',
      status: 'Delivered', inTransitDate: '2026-02-22', deliveredDate: '2026-02-24', receivedBy: 'Ruwan Senanayake'
    },
    {
      id: 3, dispatchNumber: 'DSP-2026-003', soNumber: 'SO-2026-003',
      customerCode: 'CUS-003', customerName: 'Aura Botanics Retail Ltd.',
      deliveryAddress: 'Level 2, One Galle Face Mall, Colombo 02, Sri Lanka',
      dispatchDate: '2026-03-06', courier: 'SwiftLanka Logistics', trackingNumber: 'SLL-5521873',
      status: 'Delivered', inTransitDate: '2026-03-07', deliveredDate: '2026-03-09', receivedBy: 'Shehani Fonseka'
    },
    {
      id: 4, dispatchNumber: 'DSP-2026-004', soNumber: 'SO-2026-004',
      customerCode: 'CUS-005', customerName: 'PureGlow Aesthetics Clinic',
      deliveryAddress: 'No. 7, Peradeniya Road, Kandy, Sri Lanka',
      dispatchDate: '2026-03-16', courier: 'Island Express Couriers', trackingNumber: 'IEC-88219077',
      status: 'In Transit', inTransitDate: '2026-03-17', notes: 'Fragile: glass dropper bottles'
    },
    {
      id: 5, dispatchNumber: 'DSP-2026-005', soNumber: 'SO-2026-005',
      customerCode: 'CUS-004', customerName: 'Velvet & Vine Beauty Boutiques',
      deliveryAddress: 'No. 18, Ward Place, Colombo 07, Sri Lanka',
      dispatchDate: '2026-03-20', courier: 'Own Delivery Van', trackingNumber: 'WP LB-4521',
      status: 'In Transit', inTransitDate: '2026-03-21'
    },
    {
      id: 6, dispatchNumber: 'DSP-2026-006', soNumber: 'SO-2026-006',
      customerCode: 'CUS-006', customerName: 'Lotus & Fern Eco Resort',
      deliveryAddress: 'Kandalama Road, Dambulla, Sri Lanka',
      dispatchDate: '2026-03-29', courier: 'SwiftLanka Logistics', trackingNumber: '',
      status: 'Packed', notes: 'Refill packaging as requested'
    }
  ]);

  /** A dispatch that still covers its order (anything but Returned). */
  private isOpen(d: Dispatch): boolean {
    return d.status !== 'Returned';
  }

  /** Confirmed or Returned orders that have no open dispatch: the ones that can be dispatched now. */
  readonly dispatchableOrders = computed<SalesOrder[]>(() => {
    const covered = new Set(this.dispatches().filter(d => this.isOpen(d)).map(d => d.soNumber));
    return this.orderStore.salesOrders()
      .filter(so => (so.status === 'Confirmed' || so.status === 'Returned') && !covered.has(so.soNumber))
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  });

  /** True while an order is packed or out for delivery, so it must not be edited. */
  hasOpenDispatch(soNumber: string): boolean {
    return this.dispatches().some(d => d.soNumber === soNumber && this.isOpen(d));
  }

  /** The order's current dispatch: its open one, or else its most recent returned one. */
  dispatchFor(soNumber: string): Dispatch | undefined {
    const mine = this.dispatches().filter(d => d.soNumber === soNumber);
    return mine.find(d => this.isOpen(d)) ?? mine.sort((a, b) => b.id - a.id)[0];
  }

  /** How many earlier deliveries of the order were returned. */
  returnedCount(soNumber: string): number {
    return this.dispatches().filter(d => d.soNumber === soNumber && d.status === 'Returned').length;
  }

  /** Date the dispatch reached its current status. */
  stepDate(d: Dispatch): string {
    switch (d.status) {
      case 'In Transit': return d.inTransitDate ?? d.dispatchDate;
      case 'Delivered':  return d.deliveredDate ?? d.dispatchDate;
      case 'Returned':   return d.returnedDate ?? d.inTransitDate ?? d.dispatchDate;
      default:           return d.dispatchDate;
    }
  }

  /** Open (packed or in transit) and total dispatches per courier name. */
  readonly courierUsage = computed(() => {
    const map = new Map<string, { open: number; total: number }>();
    for (const d of this.dispatches()) {
      const u = map.get(d.courier) ?? { open: 0, total: 0 };
      u.total++;
      if (d.status === 'Packed' || d.status === 'In Transit') u.open++;
      map.set(d.courier, u);
    }
    return map;
  });

  /** Keeps dispatches pointing at a courier after it is renamed. */
  renameCourier(oldName: string, newName: string): void {
    if (oldName === newName) return;
    this.dispatches.update(list => list.map(d => (d.courier === oldName ? { ...d, courier: newName } : d)));
  }

  findOrder(soNumber: string): SalesOrder | undefined {
    return this.orderStore.salesOrders().find(so => so.soNumber === soNumber);
  }

  nextNumber(): string {
    const year = new Date().getFullYear();
    const max = this.dispatches().reduce((m, d) => {
      const n = parseInt(d.dispatchNumber.split('-').pop() ?? '', 10);
      return isNaN(n) ? m : Math.max(m, n);
    }, 0);
    return `DSP-${year}-${String(max + 1).padStart(3, '0')}`;
  }

  // ── Changes ──────────────────────────────────────────────────────────────
  create(details: DispatchDetails): Dispatch {
    const so = this.findOrder(details.soNumber)!;
    const dispatch: Dispatch = {
      id: Math.max(0, ...this.dispatches().map(d => d.id)) + 1,
      dispatchNumber: this.nextNumber(),
      customerCode: so.customerCode,
      customerName: so.customerName,
      status: 'Packed',
      ...details
    };
    this.dispatches.update(list => [dispatch, ...list]);
    this.setOrderStatus(so.soNumber, 'Packed');
    return dispatch;
  }

  /** Edits a dispatch's details (only while Packed). */
  update(id: number, details: Omit<DispatchDetails, 'soNumber'>): void {
    this.dispatches.update(list => list.map(d => (d.id === id ? { ...d, ...details } : d)));
  }

  /** Deletes a dispatch that has not left the warehouse yet. */
  remove(id: number): void {
    const d = this.dispatches().find(x => x.id === id);
    this.dispatches.update(list => list.filter(x => x.id !== id));
    if (d) this.setOrderStatus(d.soNumber, this.returnedCount(d.soNumber) > 0 ? 'Returned' : 'Confirmed');
  }

  markInTransit(id: number, date: string): void {
    const d = this.patch(id, { status: 'In Transit', inTransitDate: date });
    if (d) this.setOrderStatus(d.soNumber, 'Dispatched');
  }

  markDelivered(id: number, date: string, receivedBy: string): void {
    const d = this.patch(id, { status: 'Delivered', deliveredDate: date, receivedBy });
    if (d) this.setOrderStatus(d.soNumber, 'Delivered');
  }

  markReturned(id: number, date: string, reason: string): void {
    const d = this.patch(id, { status: 'Returned', returnedDate: date, returnReason: reason });
    if (d) this.setOrderStatus(d.soNumber, 'Returned'); // can be dispatched again
  }

  private patch(id: number, changes: Partial<Dispatch>): Dispatch | undefined {
    let updated: Dispatch | undefined;
    this.dispatches.update(list => list.map(d => (d.id === id ? (updated = { ...d, ...changes }) : d)));
    return updated;
  }

  private setOrderStatus(soNumber: string, status: SalesOrderStatus): void {
    this.orderStore.salesOrders.update(list =>
      list.map(so => (so.soNumber === soNumber ? { ...so, status } : so))
    );
  }
}
