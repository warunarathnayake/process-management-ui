import { Injectable, computed, signal } from '@angular/core';

export interface Customer {
  id: number;
  name: string;
  code: string;
  customerType: string;
  contactPerson: string;
  email: string;
  phone: string;
  paymentTerms?: string;   // default only — each sales order sets its own terms
  creditLimit?: number;
  address: string;
  status: 'Active' | 'Inactive';
  createdAt?: string;
}

/** Customer fields the user edits (id and createdAt are managed by the store). */
export type CustomerDetails = Omit<Customer, 'id' | 'createdAt'>;

export const CUSTOMER_TYPES: readonly string[] = [
  'Spa & Wellness',
  'Hotel & Resort',
  'Retail Store',
  'Salon & Barber',
  'Clinic',
  'Distributor',
  'Individual'
];

export const PAYMENT_TERMS: readonly string[] = [
  'Cash on Delivery',
  'Advance Payment',
  'Net 15',
  'Net 30',
  'Net 45',
  'Net 60'
];

/**
 * Single source of customers for the whole app: the Customer Directory edits
 * this list, and Sales Orders picks customers from it.
 */
@Injectable({ providedIn: 'root' })
export class CustomerStoreService {

  // ── Initial Mock Dataset (codes match the sales-order customer catalog) ──
  readonly customers = signal<Customer[]>([
    {
      id: 1, name: 'Ceylon Luxe Spa & Wellness', code: 'CUS-001', customerType: 'Spa & Wellness',
      contactPerson: 'Dilini Jayawardena', email: 'purchasing@ceylonluxe.lk', phone: '+94 11 555 2101',
      paymentTerms: 'Net 30', creditLimit: 750000,
      address: 'No. 42, Galle Road, Colombo 03, Sri Lanka', status: 'Active', createdAt: '2026-01-04'
    },
    {
      id: 2, name: 'Serene Grand Hotels & Resorts', code: 'CUS-002', customerType: 'Hotel & Resort',
      contactPerson: 'Ruwan Senanayake', email: 'procurement@serenegrand.com', phone: '+94 91 555 3344',
      paymentTerms: 'Net 45', creditLimit: 1500000,
      address: 'Lighthouse Street, Galle Fort, Sri Lanka', status: 'Active', createdAt: '2026-01-09'
    },
    {
      id: 3, name: 'Aura Botanics Retail Ltd.', code: 'CUS-003', customerType: 'Retail Store',
      contactPerson: 'Shehani Fonseka', email: 'orders@aurabotanics.lk', phone: '+94 77 555 8120',
      paymentTerms: 'Net 30', creditLimit: 500000,
      address: 'Level 2, One Galle Face Mall, Colombo 02, Sri Lanka', status: 'Active', createdAt: '2026-01-15'
    },
    {
      id: 4, name: 'Velvet & Vine Beauty Boutiques', code: 'CUS-004', customerType: 'Retail Store',
      contactPerson: 'Tharushi Wickramasinghe', email: 'buyer@velvetvine.lk', phone: '+94 71 555 4567',
      paymentTerms: 'Net 15', creditLimit: 300000,
      address: 'No. 18, Ward Place, Colombo 07, Sri Lanka', status: 'Active', createdAt: '2026-01-21'
    },
    {
      id: 5, name: 'PureGlow Aesthetics Clinic', code: 'CUS-005', customerType: 'Clinic',
      contactPerson: 'Dr. Nadeesha Perera', email: 'admin@pureglow.lk', phone: '+94 81 555 7788',
      paymentTerms: 'Advance Payment',
      address: 'No. 7, Peradeniya Road, Kandy, Sri Lanka', status: 'Active', createdAt: '2026-02-01'
    },
    {
      id: 6, name: 'Lotus & Fern Eco Resort', code: 'CUS-006', customerType: 'Hotel & Resort',
      contactPerson: 'Kavinda Rathnayake', email: 'stores@lotusfern.lk', phone: '+94 66 555 2290',
      paymentTerms: 'Net 30', creditLimit: 900000,
      address: 'Kandalama Road, Dambulla, Sri Lanka', status: 'Active', createdAt: '2026-02-08'
    },
    {
      id: 7, name: "Gentlemen's Barber Co.", code: 'CUS-007', customerType: 'Salon & Barber',
      contactPerson: 'Ashan De Silva', email: 'hello@gentlemensbarber.lk', phone: '+94 76 555 1199',
      paymentTerms: 'Cash on Delivery',
      address: 'No. 112, Duplication Road, Colombo 04, Sri Lanka', status: 'Active', createdAt: '2026-02-17'
    },
    {
      id: 8, name: 'Little Blossom Baby Care', code: 'CUS-008', customerType: 'Distributor',
      contactPerson: 'Sanduni Herath', email: 'supply@littleblossom.lk', phone: '+94 37 555 6402',
      paymentTerms: 'Net 15', creditLimit: 400000,
      address: 'No. 25, Kandy Road, Kurunegala, Sri Lanka', status: 'Active', createdAt: '2026-02-26'
    },
    {
      id: 9, name: 'Island Glow Salon Chain', code: 'CUS-009', customerType: 'Salon & Barber',
      contactPerson: 'Malsha Gunawardena', email: 'accounts@islandglow.lk', phone: '+94 72 555 9034',
      paymentTerms: 'Net 30', creditLimit: 350000,
      address: 'No. 9, Main Street, Negombo, Sri Lanka', status: 'Inactive', createdAt: '2026-03-05'
    },
    {
      id: 10, name: 'Nimali Fernando', code: 'CUS-010', customerType: 'Individual',
      contactPerson: 'Nimali Fernando', email: 'nimali.f@gmail.com', phone: '+94 77 555 3021',
      address: 'No. 54, Temple Road, Maharagama, Sri Lanka', status: 'Inactive', createdAt: '2026-03-12'
    }
  ]);

  /** Customers that can be chosen on new sales orders. */
  readonly activeCustomers = computed(() =>
    this.customers().filter(c => c.status === 'Active')
  );

  findByCode(code: string): Customer | undefined {
    return this.customers().find(c => c.code === code);
  }

  /** Next free code, e.g. CUS-011. */
  nextCode(): string {
    const maxNum = this.customers().reduce((max, c) => {
      const n = parseInt(c.code.replace(/\D/g, ''), 10);
      return isNaN(n) ? max : Math.max(max, n);
    }, 0);
    return `CUS-${String(maxNum + 1).padStart(3, '0')}`;
  }

  add(details: CustomerDetails): Customer {
    const id = Math.max(0, ...this.customers().map(c => c.id)) + 1;
    const customer: Customer = { id, ...details, createdAt: new Date().toISOString().split('T')[0] };
    this.customers.update(list => [customer, ...list]);
    return customer;
  }

  update(id: number, details: CustomerDetails): Customer | undefined {
    let updated: Customer | undefined;
    this.customers.update(list =>
      list.map(c => (c.id === id ? (updated = { ...c, ...details }) : c))
    );
    return updated;
  }

  remove(id: number): void {
    this.customers.update(list => list.filter(c => c.id !== id));
  }

  toggleStatus(id: number): void {
    this.customers.update(list =>
      list.map(c => (c.id === id ? { ...c, status: c.status === 'Active' ? 'Inactive' : 'Active' } : c))
    );
  }
}
