import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CUSTOMER_TYPES,
  Customer,
  CustomerDetails,
  CustomerStoreService,
  PAYMENT_TERMS
} from '../customer-store.service';

interface CustomerFormData {
  name: string;
  code: string;
  customerType: string;
  contactPerson: string;
  email: string;
  phone: string;
  paymentTerms: string;
  creditLimit: number | null;
  address: string;
  status: 'Active' | 'Inactive';
}

export interface CustomerSavedEvent {
  customer: Customer;
  /** True when the user chose "Save & Place Order". */
  placeOrder: boolean;
}

/**
 * Add / Edit Customer modal, used by the Customer Directory and, stacked over
 * the order form, by Sales Orders ("+ New customer").
 */
@Component({
  selector: 'app-customer-form-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './customer-form-modal.component.html',
  styleUrls: ['./customer-form-modal.component.scss']
})
export class CustomerFormModalComponent implements OnInit {
  private readonly store = inject(CustomerStoreService);

  /** Customer to edit; leave unset to add a new one. */
  @Input() customer: Customer | null = null;
  /** Show the "Save & Place Order" button. */
  @Input() allowPlaceOrder = false;
  /** Draw above another open modal. */
  @Input() stacked = false;

  @Output() saved = new EventEmitter<CustomerSavedEvent>();
  @Output() closed = new EventEmitter<void>();

  private static nextId = 0;
  readonly switchId = `customerStatusSwitch-${++CustomerFormModalComponent.nextId}`;

  readonly customerTypes = CUSTOMER_TYPES;
  readonly paymentTermsList = PAYMENT_TERMS;

  formData: CustomerFormData = this.emptyForm();

  get isEditMode(): boolean {
    return this.customer !== null;
  }

  ngOnInit(): void {
    this.resetForm();
  }

  private emptyForm(): CustomerFormData {
    return {
      name: '',
      code: this.store.nextCode(),
      customerType: CUSTOMER_TYPES[0],
      contactPerson: '',
      email: '',
      phone: '',
      paymentTerms: '',
      creditLimit: null,
      address: '',
      status: 'Active'
    };
  }

  private formFromCustomer(c: Customer): CustomerFormData {
    return {
      name: c.name,
      code: c.code,
      customerType: c.customerType,
      contactPerson: c.contactPerson,
      email: c.email,
      phone: c.phone,
      paymentTerms: c.paymentTerms ?? '',
      creditLimit: c.creditLimit ?? null,
      address: c.address,
      status: c.status
    };
  }

  resetForm(): void {
    this.formData = this.customer ? this.formFromCustomer(this.customer) : this.emptyForm();
  }

  close(): void {
    this.closed.emit();
  }

  /** Validates and saves; with placeOrder, asks the host to start an order for the customer. */
  save(placeOrder = false): void {
    const name = this.formData.name.trim();
    const code = this.formData.code.trim().toUpperCase();
    const contactPerson = this.formData.contactPerson.trim();
    const email = this.formData.email.trim().toLowerCase();
    const phone = this.formData.phone.trim();
    const rawLimit = this.formData.creditLimit;
    const creditLimit = rawLimit === null || rawLimit === undefined || String(rawLimit).trim() === ''
      ? undefined
      : Number(rawLimit);

    if (!name) {
      alert('Customer name is required.');
      return;
    }

    if (!code) {
      alert('Customer code is required.');
      return;
    }

    if (!contactPerson) {
      alert('Contact person is required.');
      return;
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      alert('Please enter a valid email address.');
      return;
    }

    if (!phone) {
      alert('Phone number is required.');
      return;
    }

    if (creditLimit !== undefined && (isNaN(creditLimit) || creditLimit < 0)) {
      alert('Credit limit must be zero or a positive amount.');
      return;
    }

    const editingId = this.customer?.id;
    const others = this.store.customers().filter(c => c.id !== editingId);

    if (others.some(c => c.code.toUpperCase() === code)) {
      alert(`A customer with the code "${code}" already exists.`);
      return;
    }

    if (others.some(c => c.name.toLowerCase() === name.toLowerCase())) {
      alert(`A customer named "${name}" already exists.`);
      return;
    }

    if (placeOrder && this.formData.status !== 'Active') {
      alert('Inactive customers cannot place orders. Set the customer to Active first.');
      return;
    }

    const details: CustomerDetails = {
      name,
      code,
      customerType: this.formData.customerType,
      contactPerson,
      email,
      phone,
      paymentTerms: this.formData.paymentTerms || undefined,
      creditLimit,
      address: this.formData.address.trim(),
      status: this.formData.status
    };

    const customer = editingId !== undefined
      ? this.store.update(editingId, details)
      : this.store.add(details);

    if (customer) {
      this.saved.emit({ customer, placeOrder });
    }
  }
}
