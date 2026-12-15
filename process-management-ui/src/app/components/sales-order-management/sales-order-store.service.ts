import { Injectable, signal } from '@angular/core';
import type { SalesOrder, SalesOrderStatus } from './sales-order/sales-order.component';

/**
 * Orders that are real business: confirmed and onwards (including packed and
 * returned ones). Drafts and cancelled orders are not. Used for payments,
 * customer history, discounts and credit checks.
 */
export function isLiveOrder(status: SalesOrderStatus): boolean {
  return status === 'Confirmed' || status === 'Packed' || status === 'Dispatched' ||
    status === 'Delivered' || status === 'Returned';
}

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

export type DiscountSchemeStatus = 'Active' | 'Inactive';

/** A finished product that can be sold (and targeted by a discount scheme). */
export interface CatalogProduct {
  sku: string;
  name: string;
  pack: string;
  sellingPrice: number;
}

export type ConditionType = 'Order Total' | 'Item Quantity' | 'Customer History';

export type HistoryMetric =
  | 'Total Spend'        // past orders total >= threshold (Rs.)
  | 'Order Count'        // number of past orders >= threshold
  | 'Returning Customer' // at least one past order
  | 'Bought Products'    // a past order contained one of the scheme's products
  | 'Customer Since';    // first order at least `threshold` months before this order

/**
 * One qualifying rule of a scheme. For product-specific schemes, Order Total
 * and Item Quantity count only the scheme's products on the order.
 */
export interface SchemeCondition {
  type: ConditionType;
  /** Rs. amount, units, past order count, or months (Customer Since). Unused for yes/no metrics. */
  threshold: number;
  historyMetric?: HistoryMetric;
  /** Customer History only: count only orders from the last N months (0 = all time). */
  windowMonths?: number;
}

/**
 * Discount scheme. Every condition must be met (AND). A scheme with products
 * selected discounts only those order lines. Each order line receives the
 * single best (highest %) scheme that covers it; schemes never combine.
 */
export interface DiscountScheme {
  id: number;
  code: string;
  name: string;
  description: string;
  conditions: SchemeCondition[];
  /** Empty = all products. */
  productSkus: string[];
  percent: number;
  validFrom: string;
  /** Empty = no end date. */
  validTo: string;
  status: DiscountSchemeStatus;
}

export interface DiscountOrderLine {
  sku: string;
  quantity: number;
  unitPrice: number;
}

/** The facts about an order that discount schemes are evaluated against. */
export interface DiscountContext {
  lines: DiscountOrderLine[];
  customerCode: string;
  orderDate: string;
  /** The order being edited, excluded from its customer's history. */
  soNumber?: string;
}

export interface LineDiscount {
  percent: number;
  scheme?: DiscountScheme;
}

export interface DiscountResult {
  /** Same order as the context lines. */
  lines: LineDiscount[];
  subtotal: number;
  discount: number;
  /** Discount as a percentage of the whole subtotal. */
  effectivePercent: number;
  /** Distinct schemes applied, best first. */
  schemes: DiscountScheme[];
}

export type DerivedOrderPaymentStatus =
  | 'Paid'
  | 'Pending Clearing'
  | 'Partially Paid'
  | 'Unpaid';

@Injectable({ providedIn: 'root' })
export class SalesOrderStoreService {
  readonly productsCatalog: CatalogProduct[] = [
    { sku: 'PRD-SKN-001', name: 'Rosewater Hydrating Face Mist',      pack: 'Bottle (100ml)',        sellingPrice: 24.00 },
    { sku: 'PRD-SKN-002', name: 'Niacinamide 10% + Zinc Serum',       pack: 'Dropper Bottle (30ml)', sellingPrice: 28.50 },
    { sku: 'PRD-SKN-003', name: 'Botanical Ceramide Barrier Cream',   pack: 'Jar (50g)',             sellingPrice: 34.00 },
    { sku: 'PRD-BDY-004', name: 'Whipped Shea & Cocoa Body Butter',   pack: 'Tub (200ml)',           sellingPrice: 22.00 },
    { sku: 'PRD-BDY-005', name: 'Exfoliating Himalayan Salt Scrub',   pack: 'Jar (200ml)',           sellingPrice: 19.50 },
    { sku: 'PRD-HAR-006', name: 'Keratin Nourishing Hair Mask',       pack: 'Jar (200ml)',           sellingPrice: 26.00 },
    { sku: 'PRD-HAR-007', name: 'Argan & Rosemary Scalp Oil',         pack: 'Dropper Bottle (50ml)', sellingPrice: 21.00 },
    { sku: 'PRD-LIP-008', name: 'Tinted Peptide Overnight Lip Mask',  pack: 'Pot (15g)',             sellingPrice: 14.50 },
    { sku: 'PRD-MAK-009', name: 'Velvet Matte Weightless Foundation', pack: 'Pump Bottle (30ml)',    sellingPrice: 38.00 },
    { sku: 'PRD-FRG-010', name: 'Eau de Parfum - Jasmine & Oud',      pack: 'Bottle (50ml)',         sellingPrice: 65.00 },
    { sku: 'PRD-MEN-012', name: 'Sandalwood Beard Grooming Elixir',   pack: 'Bottle (30ml)',         sellingPrice: 18.50 }
  ];

  readonly discountSchemes = signal<DiscountScheme[]>([
    {
      id: 1, code: 'DSC-BLK-10', name: 'Bulk Partner Tier', percent: 10,
      conditions: [{ type: 'Order Total', threshold: 3000 }], productSkus: [],
      description: 'High-volume distributor and partner orders',
      validFrom: '2026-01-01', validTo: '', status: 'Active'
    },
    {
      id: 2, code: 'DSC-HSP-08', name: 'Hospitality & Spa Tier', percent: 8,
      conditions: [{ type: 'Order Total', threshold: 2200 }], productSkus: [],
      description: 'Hotel, resort, and spa replenishment orders',
      validFrom: '2026-01-01', validTo: '', status: 'Active'
    },
    {
      id: 3, code: 'DSC-WHL-05', name: 'Wholesale Tier', percent: 5,
      conditions: [{ type: 'Order Total', threshold: 1200 }], productSkus: [],
      description: 'Standard wholesale and retail-chain orders',
      validFrom: '2026-01-01', validTo: '', status: 'Active'
    },
    {
      id: 4, code: 'DSC-STR-03', name: 'Trade Starter Tier', percent: 3,
      conditions: [{ type: 'Order Total', threshold: 750 }], productSkus: [],
      description: 'Entry-level trade orders from new B2B customers',
      validFrom: '2026-01-01', validTo: '', status: 'Active'
    },
    {
      id: 5, code: 'DSC-QTY-06', name: 'Bulk Quantity Tier', percent: 6,
      conditions: [{ type: 'Item Quantity', threshold: 200 }], productSkus: [],
      description: 'Orders of 200 or more units in total',
      validFrom: '2026-01-01', validTo: '', status: 'Active'
    },
    {
      id: 6, code: 'DSC-LOY-07', name: 'Loyal Customer', percent: 7,
      conditions: [{ type: 'Customer History', historyMetric: 'Total Spend', threshold: 4000, windowMonths: 0 }],
      productSkus: [],
      description: 'Customers whose past orders total Rs. 4,000 or more',
      validFrom: '2026-01-01', validTo: '', status: 'Active'
    },
    {
      id: 7, code: 'DSC-RPT-04', name: 'Repeat Customer', percent: 4,
      conditions: [{ type: 'Customer History', historyMetric: 'Order Count', threshold: 2, windowMonths: 0 }],
      productSkus: [],
      description: 'Customers with 2 or more past orders',
      validFrom: '2026-01-01', validTo: '', status: 'Active'
    },
    {
      id: 8, code: 'DSC-BRB-09', name: 'Bulk Returning Buyer', percent: 9,
      conditions: [
        { type: 'Item Quantity', threshold: 150 },
        { type: 'Customer History', historyMetric: 'Returning Customer', threshold: 0, windowMonths: 12 }
      ],
      productSkus: [],
      description: '150+ units from customers who ordered in the last 12 months',
      validFrom: '2026-01-01', validTo: '', status: 'Active'
    },
    {
      id: 9, code: 'DSC-HAR-08', name: 'Haircare Re-order', percent: 8,
      conditions: [{ type: 'Customer History', historyMetric: 'Bought Products', threshold: 0, windowMonths: 0 }],
      productSkus: ['PRD-HAR-006', 'PRD-HAR-007'],
      description: 'Re-orders of hair masks and scalp oils by customers who bought them before',
      validFrom: '2026-01-01', validTo: '', status: 'Active'
    },
    {
      id: 10, code: 'DSC-SRM-12', name: 'Serum Launch Promo', percent: 12,
      conditions: [], productSkus: ['PRD-SKN-002'],
      description: 'Introductory price on the Niacinamide serum',
      validFrom: '2026-12-01', validTo: '2027-01-31', status: 'Active'
    },
    {
      id: 11, code: 'DSC-PTN-05', name: 'Long-standing Partner', percent: 5,
      conditions: [{ type: 'Customer History', historyMetric: 'Customer Since', threshold: 6 }],
      productSkus: [],
      description: 'Customers whose first order was at least 6 months ago',
      validFrom: '2026-01-01', validTo: '', status: 'Active'
    },
    {
      id: 12, code: 'DSC-XMS-10', name: 'Christmas Season', percent: 10,
      conditions: [{ type: 'Order Total', threshold: 500 }], productSkus: [],
      description: 'Christmas promotion on orders from Rs. 500',
      validFrom: '2026-12-01', validTo: '2026-12-31', status: 'Active'
    },
    {
      id: 13, code: 'DSC-AVR-12', name: 'Avurudu Season', percent: 12,
      conditions: [{ type: 'Order Total', threshold: 500 }], productSkus: [],
      description: 'Sinhala & Tamil New Year promotion on orders from Rs. 500',
      validFrom: '2027-04-01', validTo: '2027-04-20', status: 'Active'
    }
  ]);

  /** True when the scheme is Active and its validity period covers the date (YYYY-MM-DD). */
  isSchemeApplicable(scheme: DiscountScheme, onDate: string): boolean {
    return (
      scheme.status === 'Active' &&
      (!scheme.validFrom || scheme.validFrom <= onDate) &&
      (!scheme.validTo || scheme.validTo >= onDate)
    );
  }

  /** Date N months before a YYYY-MM-DD date. */
  private monthsBefore(date: string, months: number): string {
    const d = new Date(`${date}T00:00:00`);
    d.setMonth(d.getMonth() - months);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  /**
   * A customer's earlier orders up to a date: live orders count;
   * Drafts and Cancelled orders do not.
   */
  customerPastOrders(customerCode: string, onOrBeforeDate: string, excludeSoNumber?: string): SalesOrder[] {
    return this.salesOrders().filter(so =>
      so.customerCode === customerCode &&
      so.soNumber !== excludeSoNumber &&
      so.orderDate <= onOrBeforeDate &&
      isLiveOrder(so.status)
    );
  }

  private meetsHistory(c: SchemeCondition, scheme: DiscountScheme, ctx: DiscountContext, past: SalesOrder[]): boolean {
    if (c.historyMetric === 'Customer Since') {
      const first = past.reduce<string | null>((min, so) => (!min || so.orderDate < min ? so.orderDate : min), null);
      return !!first && first <= this.monthsBefore(ctx.orderDate, c.threshold);
    }

    const window = c.windowMonths ?? 0;
    const from = window > 0 ? this.monthsBefore(ctx.orderDate, window) : '';
    const inWindow = past.filter(so => !from || so.orderDate >= from);

    switch (c.historyMetric) {
      case 'Total Spend':
        return inWindow.reduce((sum, so) => sum + this.orderNetTotal(so), 0) >= c.threshold;
      case 'Order Count':
        return inWindow.length >= c.threshold;
      case 'Returning Customer':
        return inWindow.length > 0;
      case 'Bought Products': {
        const skus = scheme.productSkus;
        return inWindow.some(so => so.items.some(i => !skus.length || skus.includes(i.productSku)));
      }
      default:
        return false;
    }
  }

  /** Which order lines a scheme discounts (empty when it does not apply). */
  private schemeLineIndexes(scheme: DiscountScheme, ctx: DiscountContext, past: SalesOrder[]): number[] {
    if (!this.isSchemeApplicable(scheme, ctx.orderDate)) return [];

    const eligible = ctx.lines
      .map((line, idx) => ({ line, idx }))
      .filter(({ line }) =>
        line.quantity > 0 && (!scheme.productSkus.length || scheme.productSkus.includes(line.sku))
      );
    if (!eligible.length) return [];

    const scopeTotal = eligible.reduce((sum, { line }) => sum + line.quantity * line.unitPrice, 0);
    const scopeUnits = eligible.reduce((sum, { line }) => sum + line.quantity, 0);

    const allMet = scheme.conditions.every(c => {
      switch (c.type) {
        case 'Order Total':      return scopeTotal >= c.threshold;
        case 'Item Quantity':    return scopeUnits >= c.threshold;
        case 'Customer History': return this.meetsHistory(c, scheme, ctx, past);
      }
    });
    return allMet ? eligible.map(e => e.idx) : [];
  }

  /**
   * Discounts for an order: each line receives the single best scheme that
   * covers it (highest %; on a tie, the product-specific scheme).
   */
  evaluateDiscounts(ctx: DiscountContext): DiscountResult {
    const past = this.customerPastOrders(ctx.customerCode, ctx.orderDate, ctx.soNumber);
    const best: LineDiscount[] = ctx.lines.map(() => ({ percent: 0 }));

    for (const scheme of this.discountSchemes()) {
      for (const idx of this.schemeLineIndexes(scheme, ctx, past)) {
        const current = best[idx];
        const better =
          scheme.percent > current.percent ||
          (scheme.percent === current.percent && !!current.scheme &&
            scheme.productSkus.length > 0 && current.scheme.productSkus.length === 0);
        if (better) {
          best[idx] = { percent: scheme.percent, scheme };
        }
      }
    }

    const subtotal = this.round2(ctx.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0));
    const discount = this.round2(
      ctx.lines.reduce((sum, l, i) => sum + l.quantity * l.unitPrice * best[i].percent / 100, 0)
    );
    const schemes = [...new Set(best.map(b => b.scheme).filter((s): s is DiscountScheme => !!s))]
      .sort((a, b) => b.percent - a.percent);

    return {
      lines: best,
      subtotal,
      discount,
      effectivePercent: subtotal > 0 ? this.round2((discount / subtotal) * 100) : 0,
      schemes
    };
  }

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
      status: 'Packed',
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

  orderSubtotal(so: SalesOrder): number {
    return this.round2(so.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0));
  }

  /**
   * Discount amount of an order. Orders saved with per-line discounts use
   * them; older orders use their single order-level discount %.
   */
  orderDiscountAmount(so: SalesOrder): number {
    if (so.items.some(i => i.discountPercent !== undefined)) {
      return this.round2(
        so.items.reduce((sum, i) => sum + i.quantity * i.unitPrice * (i.discountPercent ?? 0) / 100, 0)
      );
    }
    return this.round2(this.orderSubtotal(so) * (so.discountPercent || 0) / 100);
  }

  orderNetTotal(so: SalesOrder): number {
    return this.round2(this.orderSubtotal(so) - this.orderDiscountAmount(so));
  }

  /** Names of every scheme an order received (order-level or per line). */
  orderSchemeNames(so: SalesOrder): string[] {
    const names = new Set<string>();
    if (so.items.some(i => i.discountPercent !== undefined)) {
      so.items.forEach(i => i.discountScheme && names.add(i.discountScheme));
    } else if (so.discountScheme) {
      names.add(so.discountScheme);
    }
    return [...names];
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
