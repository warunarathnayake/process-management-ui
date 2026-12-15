import { Injectable, computed, signal } from '@angular/core';

/**
 * Courier Company → third-party courier; gives a tracking number
 * Own Fleet       → our own vehicles; the vehicle number is recorded
 * Customer Pickup → the customer collects from the warehouse
 */
export type CourierServiceType = 'Courier Company' | 'Own Fleet' | 'Customer Pickup';

export const COURIER_SERVICE_TYPES: readonly CourierServiceType[] = ['Courier Company', 'Own Fleet', 'Customer Pickup'];

export interface CourierService {
  id: number;
  code: string;
  name: string;
  serviceType: CourierServiceType;
  contactPerson: string;
  phone: string;
  email: string;
  /** Areas the service delivers to, e.g. "Island-wide". */
  coverage: string;
  /** The courier's tracking page, where a tracking number can be looked up. */
  trackingUrl?: string;
  status: 'Active' | 'Inactive';
}

export type CourierServiceDetails = Omit<CourierService, 'id'>;

/** Couriers and delivery methods, shared by Courier Services and Dispatches. */
@Injectable({ providedIn: 'root' })
export class CourierStoreService {

  readonly couriers = signal<CourierService[]>([
    {
      id: 1, code: 'CRR-001', name: 'Own Delivery Van', serviceType: 'Own Fleet',
      contactPerson: 'Kasun Perera', phone: '+94 77 412 6630', email: '',
      coverage: 'Colombo & Western Province', status: 'Active'
    },
    {
      id: 2, code: 'CRR-002', name: 'Island Express Couriers', serviceType: 'Courier Company',
      contactPerson: 'Nadeesha Wickramasinghe', phone: '+94 11 245 8800', email: 'bookings@islandexpress.lk',
      coverage: 'Island-wide', trackingUrl: 'https://track.islandexpress.lk', status: 'Active'
    },
    {
      id: 3, code: 'CRR-003', name: 'SwiftLanka Logistics', serviceType: 'Courier Company',
      contactPerson: 'Tharindu Silva', phone: '+94 11 230 4455', email: 'ops@swiftlanka.lk',
      coverage: 'Island-wide (except Northern Province)', trackingUrl: 'https://swiftlanka.lk/track', status: 'Active'
    },
    {
      id: 4, code: 'CRR-004', name: 'Customer Pickup', serviceType: 'Customer Pickup',
      contactPerson: 'Warehouse Desk', phone: '+94 11 291 7700', email: '',
      coverage: 'Collected from the Kelaniya warehouse', status: 'Active'
    },
    {
      id: 5, code: 'CRR-005', name: 'Kandy Rapid Couriers', serviceType: 'Courier Company',
      contactPerson: 'Sampath Herath', phone: '+94 81 222 5190', email: 'dispatch@kandyrapid.lk',
      coverage: 'Central Province', status: 'Inactive'
    }
  ]);

  /** Couriers that can be chosen on new dispatches, in code order. */
  readonly activeCouriers = computed(() =>
    this.couriers().filter(c => c.status === 'Active').sort((a, b) => a.code.localeCompare(b.code))
  );

  findByName(name: string): CourierService | undefined {
    return this.couriers().find(c => c.name === name);
  }

  nextCode(): string {
    const max = Math.max(0, ...this.couriers().map(c => parseInt(c.code.replace(/\D/g, ''), 10) || 0));
    return `CRR-${String(max + 1).padStart(3, '0')}`;
  }

  /**
   * The courier's tracking page for a dispatch that has a tracking number. Tracking pages differ
   * from courier to courier, so the page opens as it is and the number is entered there.
   */
  trackingLink(courierName: string, trackingNumber: string): string | null {
    const url = this.findByName(courierName)?.trackingUrl;
    return url && trackingNumber ? url : null;
  }

  trackingSite(c: CourierService): string | null {
    return c.trackingUrl || null;
  }

  add(details: CourierServiceDetails): CourierService {
    const courier: CourierService = { id: Math.max(0, ...this.couriers().map(c => c.id)) + 1, ...details };
    this.couriers.update(list => [courier, ...list]);
    return courier;
  }

  update(id: number, details: CourierServiceDetails): void {
    this.couriers.update(list => list.map(c => (c.id === id ? { ...c, ...details } : c)));
  }

  remove(id: number): void {
    this.couriers.update(list => list.filter(c => c.id !== id));
  }

  toggleStatus(id: number): void {
    this.couriers.update(list =>
      list.map(c => (c.id === id ? { ...c, status: c.status === 'Active' ? 'Inactive' : 'Active' } : c))
    );
  }
}
