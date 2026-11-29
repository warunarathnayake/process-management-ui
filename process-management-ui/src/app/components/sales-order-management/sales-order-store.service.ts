import { Injectable, signal } from '@angular/core';
import type { SalesOrder } from './sales-order/sales-order.component';

export type OrderPaymentMethod =
  | 'Bank Transfer'
  | 'Cheque'
  | 'Cash'
  | 'Card / POS'
  | 'Online Gateway';

export type OrderPaymentStatus =
  | 'Completed'
  | 'Pending Clearing'
  | 'Voided';

export interface OrderPayment {
  id: number;
  receiptNumber: string;
  soNumber: string;
  customerCode: string;
  customerName: string;
  paymentDate: string;
  paymentMethod: OrderPaymentMethod;
  referenceNumber: string;
  bankOrAccount: string;
  amount: number;
  status: OrderPaymentStatus;
  notes?: string;
}

export type DerivedOrderPaymentStatus =
  | 'Paid'
  | 'Pending Clearing'
  | 'Partially Paid'
  | 'Unpaid';

@Injectable({ providedIn: 'root' })
export class SalesOrderStoreService {
  readonly salesOrders = signal<SalesOrder[]>([
    {
      id: 1,
      soNumber: 'SO-2026-001',
      customerCode: 'CUS-001',
      customerName: 'Ceylon Luxe Spa & Wellness',
      orderDate: '2026-02-08',
      deliveryDate: '2026-02-15',
      paymentTerms: 'Net 30',
      discountPercent: 5,
      discountScheme: 'Wholesale Tier',
      status: 'Delivered',
      notes: 'Private label spa amenities — Ceylon Dew Botanics',
      items: [
        { productSku: 'PRD-SKN-001', productName: 'Rosewater Hydrating Face Mist',    pack: 'Bottle (100ml)', quantity: 60, unitPrice: 24.00 },
        { productSku: 'PRD-BDY-005', productName: 'Exfoliating Himalayan Salt Scrub', pack: 'Jar (200ml)',    quantity: 64, unitPrice: 19.50 }
      ]
    },
    {
      id: 2,
      soNumber: 'SO-2026-002',
      customerCode: 'CUS-002',
      customerName: 'Serene Grand Hotels & Resorts',
      orderDate: '2026-02-14',
      deliveryDate: '2026-02-24',
      paymentTerms: 'Net 45',
      discountPercent: 8,
      discountScheme: 'Hospitality & Spa Tier',
      status: 'Delivered',
      notes: 'Guest room amenity restock for 3 properties',
      items: [
        { productSku: 'PRD-BDY-004', productName: 'Whipped Shea & Cocoa Body Butter', pack: 'Tub (200ml)',   quantity: 150, unitPrice: 22.00 },
        { productSku: 'PRD-FRG-010', productName: 'Eau de Parfum - Jasmine & Oud',    pack: 'Bottle (50ml)', quantity: 27,  unitPrice: 65.00 }
      ]
    },
    {
      id: 3,
      soNumber: 'SO-2026-003',
      customerCode: 'CUS-003',
      customerName: 'Aura Botanics Retail Ltd.',
      orderDate: '2026-03-02',
      deliveryDate: '2026-03-09',
      paymentTerms: 'Net 30',
      discountPercent: 10,
      discountScheme: 'Bulk Partner Tier',
      status: 'Delivered',
      items: [
        { productSku: 'PRD-SKN-003', productName: 'Botanical Ceramide Barrier Cream', pack: 'Jar (50g)',             quantity: 50, unitPrice: 34.00 },
        { productSku: 'PRD-HAR-007', productName: 'Argan & Rosemary Scalp Oil',       pack: 'Dropper Bottle (50ml)', quantity: 40, unitPrice: 21.00 }
      ]
    },
    {
      id: 4,
      soNumber: 'SO-2026-004',
      customerCode: 'CUS-005',
      customerName: 'PureGlow Aesthetics Clinic',
      orderDate: '2026-03-10',
      deliveryDate: '2026-03-18',
      paymentTerms: 'Advance Payment',
      discountPercent: 8,
      discountScheme: 'Hospitality & Spa Tier',
      status: 'Dispatched',
      notes: 'Clinic retail shelf — PureGlow DermaLab label',
      items: [
        { productSku: 'PRD-SKN-002', productName: 'Niacinamide 10% + Zinc Serum', pack: 'Dropper Bottle (30ml)', quantity: 100, unitPrice: 28.50 }
      ]
    },
    {
      id: 5,
      soNumber: 'SO-2026-005',
      customerCode: 'CUS-004',
      customerName: 'Velvet & Vine Beauty Boutiques',
      orderDate: '2026-03-15',
      deliveryDate: '2026-03-22',
      paymentTerms: 'Net 15',
      discountPercent: 8,
      discountScheme: 'Hospitality & Spa Tier',
      status: 'Dispatched',
      items: [
        { productSku: 'PRD-MAK-009', productName: 'Velvet Matte Weightless Foundation', pack: 'Pump Bottle (30ml)', quantity: 45, unitPrice: 38.00 },
        { productSku: 'PRD-LIP-008', productName: 'Tinted Peptide Overnight Lip Mask',  pack: 'Pot (15g)',          quantity: 30, unitPrice: 14.50 },
        { productSku: 'PRD-HAR-006', productName: 'Keratin Nourishing Hair Mask',       pack: 'Jar (200ml)',        quantity: 20, unitPrice: 26.00 }
      ]
    },
    {
      id: 6,
      soNumber: 'SO-2026-006',
      customerCode: 'CUS-006',
      customerName: 'Lotus & Fern Eco Resort',
      orderDate: '2026-03-20',
      deliveryDate: '2026-03-30',
      paymentTerms: 'Net 30',
      discountPercent: 8,
      discountScheme: 'Hospitality & Spa Tier',
      status: 'Confirmed',
      notes: 'Eco-friendly refill packaging requested',
      items: [
        { productSku: 'PRD-BDY-005', productName: 'Exfoliating Himalayan Salt Scrub', pack: 'Jar (200ml)',    quantity: 80, unitPrice: 19.50 },
        { productSku: 'PRD-SKN-001', productName: 'Rosewater Hydrating Face Mist',    pack: 'Bottle (100ml)', quantity: 50, unitPrice: 24.00 }
      ]
    },
    {
      id: 7,
      soNumber: 'SO-2026-007',
      customerCode: 'CUS-007',
      customerName: "Gentlemen's Barber Co.",
      orderDate: '2026-03-24',
      deliveryDate: '2026-03-28',
      paymentTerms: 'Cash on Delivery',
      discountPercent: 3,
      discountScheme: 'Trade Starter Tier',
      status: 'Confirmed',
      items: [
        { productSku: 'PRD-MEN-012', productName: 'Sandalwood Beard Grooming Elixir', pack: 'Bottle (30ml)', quantity: 60, unitPrice: 18.50 }
      ]
    },
    {
      id: 8,
      soNumber: 'SO-2026-008',
      customerCode: 'CUS-008',
      customerName: 'Little Blossom Baby Care',
      orderDate: '2026-03-26',
      deliveryDate: '2026-04-04',
      paymentTerms: 'Net 15',
      discountPercent: 3,
      discountScheme: 'Trade Starter Tier',
      status: 'Draft',
      notes: 'Awaiting final quantity confirmation from buyer',
      items: [
        { productSku: 'PRD-BDY-004', productName: 'Whipped Shea & Cocoa Body Butter', pack: 'Tub (200ml)', quantity: 40, unitPrice: 22.00 }
      ]
    },
    {
      id: 9,
      soNumber: 'SO-2026-009',
      customerCode: 'CUS-003',
      customerName: 'Aura Botanics Retail Ltd.',
      orderDate: '2026-03-27',
      deliveryDate: '2026-04-06',
      paymentTerms: 'Net 30',
      discountPercent: 10,
      discountScheme: 'Bulk Partner Tier',
      status: 'Draft',
      items: [
        { productSku: 'PRD-SKN-002', productName: 'Niacinamide 10% + Zinc Serum',  pack: 'Dropper Bottle (30ml)', quantity: 80, unitPrice: 28.50 },
        { productSku: 'PRD-HAR-006', productName: 'Keratin Nourishing Hair Mask',  pack: 'Jar (200ml)',           quantity: 35, unitPrice: 26.00 }
      ]
    },
    {
      id: 10,
      soNumber: 'SO-2026-010',
      customerCode: 'CUS-002',
      customerName: 'Serene Grand Hotels & Resorts',
      orderDate: '2026-03-12',
      deliveryDate: '2026-03-20',
      paymentTerms: 'Net 45',
      discountPercent: 5,
      discountScheme: 'Wholesale Tier',
      status: 'Cancelled',
      notes: 'Cancelled — event postponed by customer',
      items: [
        { productSku: 'PRD-FRG-010', productName: 'Eau de Parfum - Jasmine & Oud', pack: 'Bottle (50ml)', quantity: 20, unitPrice: 65.00 }
      ]
    }
  ]);

  readonly payments = signal<OrderPayment[]>([
    {
      id: 1,
      receiptNumber: 'RCP-2026-001',
      soNumber: 'SO-2026-001',
      customerCode: 'CUS-001',
      customerName: 'Ceylon Luxe Spa & Wellness',
      paymentDate: '2026-02-12',
      paymentMethod: 'Bank Transfer',
      referenceNumber: 'CEFT-884102',
      bankOrAccount: 'Commercial Bank — Main A/C',
      amount: 1500.00,
      status: 'Completed',
      notes: 'First installment prior to dispatch'
    },
    {
      id: 2,
      receiptNumber: 'RCP-2026-002',
      soNumber: 'SO-2026-001',
      customerCode: 'CUS-001',
      customerName: 'Ceylon Luxe Spa & Wellness',
      paymentDate: '2026-02-28',
      paymentMethod: 'Bank Transfer',
      referenceNumber: 'CEFT-901445',
      bankOrAccount: 'Commercial Bank — Main A/C',
      amount: 1053.60,
      status: 'Completed',
      notes: 'Final balance settlement within Net 30 window'
    },
    {
      id: 3,
      receiptNumber: 'RCP-2026-003',
      soNumber: 'SO-2026-002',
      customerCode: 'CUS-002',
      customerName: 'Serene Grand Hotels & Resorts',
      paymentDate: '2026-02-25',
      paymentMethod: 'Bank Transfer',
      referenceNumber: 'SLIPS-440219',
      bankOrAccount: 'Sampath Bank — Corporate A/C',
      amount: 2650.60,
      status: 'Completed',
      notes: 'Initial tranche on amenity delivery'
    },
    {
      id: 4,
      receiptNumber: 'RCP-2026-004',
      soNumber: 'SO-2026-002',
      customerCode: 'CUS-002',
      customerName: 'Serene Grand Hotels & Resorts',
      paymentDate: '2026-03-18',
      paymentMethod: 'Cheque',
      referenceNumber: 'CHQ-774512',
      bankOrAccount: 'Hatton National Bank — Clearing',
      amount: 2000.00,
      status: 'Pending Clearing',
      notes: 'Post-dated corporate cheque lodged for clearing'
    },
    {
      id: 5,
      receiptNumber: 'RCP-2026-005',
      soNumber: 'SO-2026-003',
      customerCode: 'CUS-003',
      customerName: 'Aura Botanics Retail Ltd.',
      paymentDate: '2026-03-08',
      paymentMethod: 'Online Gateway',
      referenceNumber: 'PAY-339180',
      bankOrAccount: 'PayHere Merchant Settlement',
      amount: 1286.00,
      status: 'Completed',
      notes: 'Partial online settlement'
    },
    {
      id: 6,
      receiptNumber: 'RCP-2026-006',
      soNumber: 'SO-2026-003',
      customerCode: 'CUS-003',
      customerName: 'Aura Botanics Retail Ltd.',
      paymentDate: '2026-03-12',
      paymentMethod: 'Cheque',
      referenceNumber: 'CHQ-512098',
      bankOrAccount: 'Commercial Bank — Main A/C',
      amount: 1000.00,
      status: 'Voided',
      notes: 'Cheque returned — customer re-issuing via bank transfer'
    },
    {
      id: 7,
      receiptNumber: 'RCP-2026-007',
      soNumber: 'SO-2026-004',
      customerCode: 'CUS-005',
      customerName: 'PureGlow Aesthetics Clinic',
      paymentDate: '2026-03-10',
      paymentMethod: 'Bank Transfer',
      referenceNumber: 'CEFT-945610',
      bankOrAccount: 'Commercial Bank — Main A/C',
      amount: 2622.00,
      status: 'Completed',
      notes: '100% advance payment prior to dispatch'
    },
    {
      id: 8,
      receiptNumber: 'RCP-2026-008',
      soNumber: 'SO-2026-005',
      customerCode: 'CUS-004',
      customerName: 'Velvet & Vine Beauty Boutiques',
      paymentDate: '2026-03-19',
      paymentMethod: 'Cheque',
      referenceNumber: 'CHQ-663204',
      bankOrAccount: 'Nations Trust Bank — Clearing',
      amount: 1200.00,
      status: 'Pending Clearing',
      notes: 'First installment cheque under clearing'
    },
    {
      id: 9,
      receiptNumber: 'RCP-2026-009',
      soNumber: 'SO-2026-006',
      customerCode: 'CUS-006',
      customerName: 'Lotus & Fern Eco Resort',
      paymentDate: '2026-03-22',
      paymentMethod: 'Card / POS',
      referenceNumber: 'POS-118940',
      bankOrAccount: 'Sampath POS Terminal #02',
      amount: 1000.00,
      status: 'Completed',
      notes: 'Order confirmation deposit'
    },
    {
      id: 10,
      receiptNumber: 'RCP-2026-010',
      soNumber: 'SO-2026-007',
      customerCode: 'CUS-007',
      customerName: "Gentlemen's Barber Co.",
      paymentDate: '2026-03-25',
      paymentMethod: 'Cash',
      referenceNumber: 'CSH-2026-041',
      bankOrAccount: 'Head Office Petty / Cash Counter',
      amount: 500.00,
      status: 'Completed',
      notes: 'Advance cash deposit; balance on delivery'
    }
  ]);

  private round2(v: number): number {
    return Math.round(v * 100) / 100;
  }

  orderNetTotal(so: SalesOrder): number {
    const subtotal = this.round2(so.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0));
    const discount = this.round2(subtotal * (so.discountPercent || 0) / 100);
    return this.round2(subtotal - discount);
  }

  orderSettledPaid(soNumber: string): number {
    return this.round2(
      this.payments()
        .filter(p => p.soNumber === soNumber && p.status === 'Completed')
        .reduce((sum, p) => sum + p.amount, 0)
    );
  }

  orderNonVoidedPaid(soNumber: string): number {
    return this.round2(
      this.payments()
        .filter(p => p.soNumber === soNumber && p.status !== 'Voided')
        .reduce((sum, p) => sum + p.amount, 0)
    );
  }

  orderPaymentStatus(so: SalesOrder): DerivedOrderPaymentStatus {
    const total = this.orderNetTotal(so);
    const settled = this.orderSettledPaid(so.soNumber);
    const nonVoided = this.orderNonVoidedPaid(so.soNumber);

    if (total > 0 && settled >= total - 0.001) {
      return 'Paid';
    }
    if (total > 0 && nonVoided >= total - 0.001) {
      return 'Pending Clearing';
    }
    if (nonVoided > 0) {
      return 'Partially Paid';
    }
    return 'Unpaid';
  }
}
