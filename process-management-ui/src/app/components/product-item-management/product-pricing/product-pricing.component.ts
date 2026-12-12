import { Component, signal, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AutoPageSizeDirective } from '../../../shared/directives/auto-page-size.directive';
import { pageWindow } from '../../../shared/utils/pagination';

export type CustomerType = 'Retail' | 'Wholesale' | 'Distributor' | 'Export';
export type PricingTab = 'catalog' | 'private-label';

export interface PricingProductOption {
  id: number;
  name: string;
  sku: string;
  category: string;
  unit: string;
  unitCost: number;
}

export interface PrivateLabelOption {
  id: number;
  productId: number;
  customerId: number;
  customerName: string;
  customerCode: string;
  brandName: string;
}

export interface ProductPrice {
  id: number;
  productId: number;
  customerType: CustomerType;
  price: number;
  effectiveDate: string;
  status: 'Active' | 'Inactive';
}

export interface PrivateLabelPrice {
  id: number;
  privateLabelProductId: number;
  price: number;
  effectiveFrom: string;
  status: 'Active' | 'Inactive';
}

export type PriceChangeAction = 'Created' | 'Price Updated' | 'Status Changed';

export interface PriceHistoryEntry {
  id: number;
  priceId: number;
  price: number;
  effectiveDate: string;
  status: 'Active' | 'Inactive';
  action: PriceChangeAction;
  changedOn: string;
}

export interface PriceHistoryRow extends PriceHistoryEntry {
  change: number | null;
  changePercent: number | null;
  margin: number;
}

export interface ProductPriceFormData {
  productId: number;
  customerType: CustomerType;
  price: number;
  effectiveDate: string;
  status: 'Active' | 'Inactive';
}

export interface PrivateLabelPriceFormData {
  privateLabelProductId: number;
  price: number;
  effectiveFrom: string;
  status: 'Active' | 'Inactive';
}

@Component({
  selector: 'app-product-pricing',
  standalone: true,
  imports: [CommonModule, FormsModule, AutoPageSizeDirective],
  templateUrl: './product-pricing.component.html',
  styleUrls: ['./product-pricing.component.scss']
})
export class ProductPricingComponent implements OnInit {

  private route = inject(ActivatedRoute);

  // ── Catalog Products (product_id reference) ─────────────────────────────────
  productsList: PricingProductOption[] = [
    { id: 1,  name: 'Rosewater Hydrating Face Mist',          sku: 'PRD-SKN-001', category: 'Facial Skincare', unit: 'Bottle (100ml)',        unitCost: 4.80 },
    { id: 2,  name: 'Niacinamide 10% + Zinc Serum',           sku: 'PRD-SKN-002', category: 'Facial Skincare', unit: 'Dropper Bottle (30ml)', unitCost: 7.10 },
    { id: 3,  name: 'Botanical Ceramide Barrier Cream',       sku: 'PRD-SKN-003', category: 'Facial Skincare', unit: 'Jar (50g)',             unitCost: 6.40 },
    { id: 4,  name: 'Whipped Shea & Cocoa Body Butter',       sku: 'PRD-BDY-004', category: 'Body Care',       unit: 'Tub (200ml)',           unitCost: 5.40 },
    { id: 5,  name: 'Exfoliating Himalayan Salt Scrub',       sku: 'PRD-BDY-005', category: 'Body Care',       unit: 'Jar (200ml)',           unitCost: 4.95 },
    { id: 6,  name: 'Keratin Nourishing Hair Mask',           sku: 'PRD-HAR-006', category: 'Hair Care',       unit: 'Jar (200ml)',           unitCost: 5.60 },
    { id: 7,  name: 'Argan & Rosemary Scalp Oil',             sku: 'PRD-HAR-007', category: 'Hair Care',       unit: 'Dropper Bottle (50ml)', unitCost: 6.20 },
    { id: 8,  name: 'Tinted Peptide Overnight Lip Mask',      sku: 'PRD-LIP-008', category: 'Lip Care',        unit: 'Pot (15g)',             unitCost: 3.10 },
    { id: 9,  name: 'Velvet Matte Weightless Foundation',     sku: 'PRD-MAK-009', category: 'Color Cosmetics', unit: 'Pump Bottle (30ml)',    unitCost: 8.30 },
    { id: 10, name: 'Eau de Parfum - Jasmine & Oud',          sku: 'PRD-FRG-010', category: 'Fragrances',      unit: 'Bottle (50ml)',         unitCost: 14.50 }
  ];

  // ── Private Label Products (private_label_product_id reference) ─────────────
  readonly privateLabelOptions: PrivateLabelOption[] = [
    { id: 1,  productId: 1,  customerId: 1, customerName: 'Ceylon Luxe Spa & Wellness',     customerCode: 'CUS-001', brandName: 'Ceylon Dew Botanics' },
    { id: 2,  productId: 2,  customerId: 5, customerName: 'PureGlow Aesthetics Clinic',     customerCode: 'CUS-005', brandName: 'PureGlow DermaLab' },
    { id: 3,  productId: 3,  customerId: 3, customerName: 'Aura Botanics Retail Ltd.',      customerCode: 'CUS-003', brandName: 'Aura Skin Essentials' },
    { id: 4,  productId: 4,  customerId: 2, customerName: 'Serene Grand Hotels & Resorts',  customerCode: 'CUS-002', brandName: 'Serene Sanctuary Spa' },
    { id: 5,  productId: 5,  customerId: 1, customerName: 'Ceylon Luxe Spa & Wellness',     customerCode: 'CUS-001', brandName: 'Ceylon Luxe Rituals' },
    { id: 6,  productId: 6,  customerId: 4, customerName: 'Velvet & Vine Beauty Boutiques', customerCode: 'CUS-004', brandName: 'Velvet Mane Studio' },
    { id: 7,  productId: 7,  customerId: 3, customerName: 'Aura Botanics Retail Ltd.',      customerCode: 'CUS-003', brandName: 'Aura Botanical Hair' },
    { id: 8,  productId: 8,  customerId: 4, customerName: 'Velvet & Vine Beauty Boutiques', customerCode: 'CUS-004', brandName: 'Vine & Petal Beauty' },
    { id: 9,  productId: 9,  customerId: 4, customerName: 'Velvet & Vine Beauty Boutiques', customerCode: 'CUS-004', brandName: 'Velvet Atelier' },
    { id: 10, productId: 10, customerId: 2, customerName: 'Serene Grand Hotels & Resorts',  customerCode: 'CUS-002', brandName: 'Maison Serene Privé' }
  ];

  readonly customerTypes: CustomerType[] = ['Retail', 'Wholesale', 'Distributor', 'Export'];

  readonly customersList = [
    { id: 1, name: 'Ceylon Luxe Spa & Wellness',     code: 'CUS-001' },
    { id: 2, name: 'Serene Grand Hotels & Resorts',  code: 'CUS-002' },
    { id: 3, name: 'Aura Botanics Retail Ltd.',      code: 'CUS-003' },
    { id: 4, name: 'Velvet & Vine Beauty Boutiques', code: 'CUS-004' },
    { id: 5, name: 'PureGlow Aesthetics Clinic',     code: 'CUS-005' }
  ];

  // ── Active Tab, Filters & Search ────────────────────────────────────────────
  activeTab = signal<PricingTab>('catalog');
  searchQuery = signal('');
  customerTypeFilter = signal<string>('All');
  customerFilter = signal<string>('All');
  statusFilter = signal<string>('All');

  // ── Pagination State ────────────────────────────────────────────────────────
  currentPage = signal(1);
  pageSize = signal(5);

  // ── Modal State ─────────────────────────────────────────────────────────────
  showModal = signal(false);
  isEditMode = signal(false);
  selectedCatalogItem = signal<ProductPrice | null>(null);
  selectedPrivateLabelItem = signal<PrivateLabelPrice | null>(null);

  formData: ProductPriceFormData = this.emptyCatalogForm();
  plFormData: PrivateLabelPriceFormData = this.emptyPrivateLabelForm();

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const sku = (params['sku'] || '').trim();
      const productId = Number(params['productId']);
      const name = (params['name'] || '').trim();
      const tab = params['tab'] as PricingTab | undefined;
      const openAdd = params['add'] === 'true';

      if (!sku && !productId) return;

      let targetProd = this.productsList.find(p =>
        (sku && p.sku.toUpperCase() === sku.toUpperCase()) ||
        (productId && p.id === productId)
      );

      if (!targetProd && name && sku) {
        targetProd = {
          id: productId || (Math.max(0, ...this.productsList.map(p => p.id)) + 1),
          name,
          sku,
          category: params['category'] || 'Facial Skincare',
          unit: params['unit'] || 'Unit',
          unitCost: Number(params['unitCost']) || 0
        };
        this.productsList = [...this.productsList, targetProd];
      }

      if (sku) {
        this.searchQuery.set(sku);
      }
      this.currentPage.set(1);

      const matchingPl = targetProd
        ? this.privateLabelOptions.find(pl => pl.productId === targetProd!.id)
        : undefined;

      if (tab === 'private-label' && matchingPl) {
        this.activeTab.set('private-label');
        if (openAdd) {
          this.openAddModal();
          this.plFormData.privateLabelProductId = matchingPl.id;
        }
      } else {
        this.activeTab.set('catalog');
        if (openAdd && targetProd) {
          this.openAddModal();
          this.formData.productId = targetProd.id;
        }
      }
    });
  }

  // ── Initial Mock Datasets ───────────────────────────────────────────────────
  prices = signal<ProductPrice[]>([
    { id: 1,  productId: 1,  customerType: 'Retail',      price: 18.50, effectiveDate: '2026-01-01', status: 'Active' },
    { id: 2,  productId: 1,  customerType: 'Wholesale',   price: 14.00, effectiveDate: '2026-01-01', status: 'Active' },
    { id: 3,  productId: 2,  customerType: 'Retail',      price: 28.50, effectiveDate: '2026-01-01', status: 'Active' },
    { id: 4,  productId: 2,  customerType: 'Distributor', price: 19.00, effectiveDate: '2026-02-01', status: 'Active' },
    { id: 5,  productId: 3,  customerType: 'Retail',      price: 24.00, effectiveDate: '2026-01-01', status: 'Active' },
    { id: 6,  productId: 4,  customerType: 'Retail',      price: 22.00, effectiveDate: '2026-01-01', status: 'Active' },
    { id: 7,  productId: 4,  customerType: 'Wholesale',   price: 16.50, effectiveDate: '2026-01-15', status: 'Active' },
    { id: 8,  productId: 6,  customerType: 'Retail',      price: 21.00, effectiveDate: '2026-01-01', status: 'Active' },
    { id: 9,  productId: 9,  customerType: 'Retail',      price: 32.00, effectiveDate: '2026-03-01', status: 'Active' },
    { id: 10, productId: 10, customerType: 'Export',      price: 52.00, effectiveDate: '2026-01-01', status: 'Inactive' }
  ]);

  privateLabelPrices = signal<PrivateLabelPrice[]>([
    { id: 1,  privateLabelProductId: 1,  price: 15.00, effectiveFrom: '2026-01-01', status: 'Active' },
    { id: 2,  privateLabelProductId: 2,  price: 21.50, effectiveFrom: '2026-01-15', status: 'Active' },
    { id: 3,  privateLabelProductId: 3,  price: 18.00, effectiveFrom: '2026-01-01', status: 'Active' },
    { id: 4,  privateLabelProductId: 4,  price: 16.00, effectiveFrom: '2026-02-01', status: 'Active' },
    { id: 5,  privateLabelProductId: 5,  price: 14.50, effectiveFrom: '2026-02-10', status: 'Active' },
    { id: 6,  privateLabelProductId: 6,  price: 17.00, effectiveFrom: '2026-01-01', status: 'Active' },
    { id: 7,  privateLabelProductId: 7,  price: 19.25, effectiveFrom: '2026-03-01', status: 'Active' },
    { id: 8,  privateLabelProductId: 8,  price: 10.50, effectiveFrom: '2026-01-01', status: 'Active' },
    { id: 9,  privateLabelProductId: 9,  price: 24.00, effectiveFrom: '2026-03-05', status: 'Active' },
    { id: 10, privateLabelProductId: 10, price: 42.00, effectiveFrom: '2026-01-01', status: 'Inactive' }
  ]);

  // ── Price History (one entry per change to a price row) ─────────────────────
  catalogHistory = signal<PriceHistoryEntry[]>(this.seedHistory(
    this.prices().map(p => ({ priceId: p.id, price: p.price, effectiveDate: p.effectiveDate, status: p.status })),
    [
      { priceId: 1, price: 16.90, effectiveDate: '2025-06-01' },
      { priceId: 1, price: 17.50, effectiveDate: '2025-09-15' },
      { priceId: 3, price: 26.00, effectiveDate: '2025-08-01' },
      { priceId: 6, price: 23.50, effectiveDate: '2025-10-01' },
      { priceId: 9, price: 29.00, effectiveDate: '2025-07-01' },
      { priceId: 9, price: 30.50, effectiveDate: '2025-11-01' }
    ]
  ));

  privateLabelHistory = signal<PriceHistoryEntry[]>(this.seedHistory(
    this.privateLabelPrices().map(p => ({ priceId: p.id, price: p.price, effectiveDate: p.effectiveFrom, status: p.status })),
    [
      { priceId: 1, price: 13.75, effectiveDate: '2025-07-01' },
      { priceId: 4, price: 15.20, effectiveDate: '2025-09-01' },
      { priceId: 7, price: 18.00, effectiveDate: '2025-08-15' },
      { priceId: 7, price: 18.60, effectiveDate: '2025-12-01' }
    ]
  ));

  historyTarget = signal<{ tab: PricingTab; priceId: number } | null>(null);

  /** History of the selected price row, newest first, with change vs the previous entry. */
  historyRows = computed<PriceHistoryRow[]>(() => {
    const target = this.historyTarget();
    if (!target) return [];
    const source = target.tab === 'catalog' ? this.catalogHistory() : this.privateLabelHistory();
    const productId = this.historyProductId();
    const chronological = source
      .filter(e => e.priceId === target.priceId)
      .sort((a, b) => a.changedOn.localeCompare(b.changedOn) || a.id - b.id);

    return chronological
      .map((entry, i) => {
        const prev = i > 0 ? chronological[i - 1] : null;
        const change = prev ? Math.round((entry.price - prev.price) * 100) / 100 : null;
        return {
          ...entry,
          change,
          changePercent: prev && prev.price > 0 ? ((entry.price - prev.price) / prev.price) * 100 : null,
          margin: productId ? this.marginPercent(productId, entry.price) : 0
        };
      })
      .reverse();
  });

  historyTitle = computed(() => {
    const target = this.historyTarget();
    if (!target) return '';
    if (target.tab === 'catalog') {
      const item = this.prices().find(p => p.id === target.priceId);
      return item ? `${this.getProduct(item.productId)?.name ?? 'Product'} · ${item.customerType}` : '';
    }
    const item = this.privateLabelPrices().find(p => p.id === target.priceId);
    const pl = item ? this.getPrivateLabelOption(item.privateLabelProductId) : undefined;
    return pl ? `${pl.brandName} · ${pl.customerName}` : '';
  });

  historyFirstPrice = computed(() => {
    const rows = this.historyRows();
    return rows.length ? rows[rows.length - 1].price : 0;
  });

  historyCurrentPrice = computed(() => {
    const rows = this.historyRows();
    return rows.length ? rows[0].price : 0;
  });

  historyTotalChangePercent = computed(() => {
    const first = this.historyFirstPrice();
    return first > 0 ? ((this.historyCurrentPrice() - first) / first) * 100 : 0;
  });

  private historyProductId(): number | undefined {
    const target = this.historyTarget();
    if (!target) return undefined;
    if (target.tab === 'catalog') {
      return this.prices().find(p => p.id === target.priceId)?.productId;
    }
    const item = this.privateLabelPrices().find(p => p.id === target.priceId);
    return item ? this.getPrivateLabelOption(item.privateLabelProductId)?.productId : undefined;
  }

  private seedHistory(
    current: { priceId: number; price: number; effectiveDate: string; status: 'Active' | 'Inactive' }[],
    earlier: { priceId: number; price: number; effectiveDate: string }[]
  ): PriceHistoryEntry[] {
    const entries: PriceHistoryEntry[] = [];
    let id = 1;
    for (const row of current) {
      const older = earlier
        .filter(e => e.priceId === row.priceId)
        .sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
      older.forEach((e, i) => entries.push({
        id: id++, priceId: row.priceId, price: e.price, effectiveDate: e.effectiveDate,
        status: 'Active', action: i === 0 ? 'Created' : 'Price Updated', changedOn: `${e.effectiveDate}T09:00:00`
      }));
      entries.push({
        id: id++, priceId: row.priceId, price: row.price, effectiveDate: row.effectiveDate,
        status: row.status, action: older.length ? 'Price Updated' : 'Created',
        changedOn: `${row.effectiveDate}T09:00:00`
      });
    }
    return entries;
  }

  private logHistory(
    tab: PricingTab,
    priceId: number,
    price: number,
    effectiveDate: string,
    status: 'Active' | 'Inactive',
    action: PriceChangeAction
  ): void {
    const history = tab === 'catalog' ? this.catalogHistory : this.privateLabelHistory;
    history.update(list => [
      ...list,
      {
        id: Math.max(0, ...list.map(e => e.id)) + 1,
        priceId, price, effectiveDate, status, action,
        changedOn: new Date().toISOString()
      }
    ]);
  }

  openHistoryModal(tab: PricingTab, priceId: number): void {
    this.historyTarget.set({ tab, priceId });
  }

  closeHistoryModal(): void {
    this.historyTarget.set(null);
  }

  // ── Lookup & Calculation Helpers ────────────────────────────────────────────
  getProduct(productId: number): PricingProductOption | undefined {
    return this.productsList.find(p => p.id === Number(productId));
  }

  getPrivateLabelOption(plId: number): PrivateLabelOption | undefined {
    return this.privateLabelOptions.find(o => o.id === Number(plId));
  }

  getPrivateLabelProduct(plId: number): PricingProductOption | undefined {
    const pl = this.getPrivateLabelOption(plId);
    return pl ? this.getProduct(pl.productId) : undefined;
  }

  marginPercent(productId: number, sellingPrice: number): number {
    const cost = this.getProduct(productId)?.unitCost ?? 0;
    const value = Number(sellingPrice) || 0;
    if (value <= 0) return 0;
    return ((value - cost) / value) * 100;
  }

  get formUnitCost(): number {
    if (this.activeTab() === 'catalog') {
      return this.getProduct(this.formData.productId)?.unitCost ?? 0;
    }
    return this.getPrivateLabelProduct(this.plFormData.privateLabelProductId)?.unitCost ?? 0;
  }

  get formMargin(): number {
    if (this.activeTab() === 'catalog') {
      return this.marginPercent(this.formData.productId, this.formData.price);
    }
    const prod = this.getPrivateLabelProduct(this.plFormData.privateLabelProductId);
    return prod ? this.marginPercent(prod.id, this.plFormData.price) : 0;
  }

  // ── Computed Signals ────────────────────────────────────────────────────────
  filteredCatalogItems = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const tier = this.customerTypeFilter();
    const st = this.statusFilter();

    return this.prices().filter(item => {
      const product = this.getProduct(item.productId);
      const matchSearch = !q ||
        (product?.name.toLowerCase().includes(q) ?? false) ||
        (product?.sku.toLowerCase().includes(q) ?? false) ||
        (product?.category.toLowerCase().includes(q) ?? false) ||
        item.customerType.toLowerCase().includes(q);
      const matchTier = tier === 'All' || item.customerType === tier;
      const matchStatus = st === 'All' || item.status === st;
      return matchSearch && matchTier && matchStatus;
    });
  });

  filteredPrivateLabelItems = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const cust = this.customerFilter();
    const st = this.statusFilter();

    return this.privateLabelPrices().filter(item => {
      const pl = this.getPrivateLabelOption(item.privateLabelProductId);
      const prod = pl ? this.getProduct(pl.productId) : undefined;
      const matchSearch = !q ||
        (pl?.brandName.toLowerCase().includes(q) ?? false) ||
        (pl?.customerName.toLowerCase().includes(q) ?? false) ||
        (pl?.customerCode.toLowerCase().includes(q) ?? false) ||
        (prod?.name.toLowerCase().includes(q) ?? false) ||
        (prod?.sku.toLowerCase().includes(q) ?? false);
      const matchCust = cust === 'All' || pl?.customerId === Number(cust);
      const matchStatus = st === 'All' || item.status === st;
      return matchSearch && matchCust && matchStatus;
    });
  });

  activeTotalCount = computed(() =>
    this.activeTab() === 'catalog'
      ? this.filteredCatalogItems().length
      : this.filteredPrivateLabelItems().length
  );

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.activeTotalCount() / this.pageSize()))
  );

  pageNumbers = computed(() => pageWindow(this.currentPage(), this.totalPages()));

  paginatedCatalogItems = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredCatalogItems().slice(start, start + this.pageSize());
  });

  paginatedPrivateLabelItems = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredPrivateLabelItems().slice(start, start + this.pageSize());
  });

  showingFrom = computed(() =>
    this.activeTotalCount() === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1
  );

  showingTo = computed(() =>
    Math.min(this.currentPage() * this.pageSize(), this.activeTotalCount())
  );

  // ── Tab, Filter & Pagination Actions ────────────────────────────────────────
  setTab(tab: PricingTab): void {
    if (this.activeTab() === tab) return;
    this.activeTab.set(tab);
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  onSearch(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
  }

  setCustomerTypeFilter(tier: string): void {
    this.customerTypeFilter.set(tier);
    this.currentPage.set(1);
  }

  setCustomerFilter(customerId: string): void {
    this.customerFilter.set(customerId);
    this.currentPage.set(1);
  }

  setStatusFilter(status: string): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
  }

  // ── CRUD Actions ────────────────────────────────────────────────────────────
  private emptyCatalogForm(): ProductPriceFormData {
    return {
      productId: 1,
      customerType: 'Retail',
      price: 0,
      effectiveDate: new Date().toISOString().slice(0, 10),
      status: 'Active'
    };
  }

  private emptyPrivateLabelForm(): PrivateLabelPriceFormData {
    return {
      privateLabelProductId: 1,
      price: 0,
      effectiveFrom: new Date().toISOString().slice(0, 10),
      status: 'Active'
    };
  }

  private formFromCatalogItem(item: ProductPrice): ProductPriceFormData {
    return {
      productId: item.productId,
      customerType: item.customerType,
      price: item.price,
      effectiveDate: item.effectiveDate,
      status: item.status
    };
  }

  private formFromPrivateLabelItem(item: PrivateLabelPrice): PrivateLabelPriceFormData {
    return {
      privateLabelProductId: item.privateLabelProductId,
      price: item.price,
      effectiveFrom: item.effectiveFrom,
      status: item.status
    };
  }

  openAddModal(): void {
    this.isEditMode.set(false);
    this.selectedCatalogItem.set(null);
    this.selectedPrivateLabelItem.set(null);
    if (this.activeTab() === 'catalog') {
      this.formData = this.emptyCatalogForm();
      this.formData.productId = this.productsList[0].id;
    } else {
      this.plFormData = this.emptyPrivateLabelForm();
      this.plFormData.privateLabelProductId = this.privateLabelOptions[0].id;
    }
    this.showModal.set(true);
  }

  openEditCatalogModal(item: ProductPrice): void {
    this.isEditMode.set(true);
    this.selectedCatalogItem.set(item);
    this.selectedPrivateLabelItem.set(null);
    this.formData = this.formFromCatalogItem(item);
    this.showModal.set(true);
  }

  openEditPrivateLabelModal(item: PrivateLabelPrice): void {
    this.isEditMode.set(true);
    this.selectedPrivateLabelItem.set(item);
    this.selectedCatalogItem.set(null);
    this.plFormData = this.formFromPrivateLabelItem(item);
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  resetForm(): void {
    if (this.activeTab() === 'catalog') {
      if (this.isEditMode() && this.selectedCatalogItem()) {
        this.formData = this.formFromCatalogItem(this.selectedCatalogItem()!);
      } else {
        this.formData = this.emptyCatalogForm();
        this.formData.productId = this.productsList[0].id;
      }
    } else {
      if (this.isEditMode() && this.selectedPrivateLabelItem()) {
        this.plFormData = this.formFromPrivateLabelItem(this.selectedPrivateLabelItem()!);
      } else {
        this.plFormData = this.emptyPrivateLabelForm();
        this.plFormData.privateLabelProductId = this.privateLabelOptions[0].id;
      }
    }
  }

  adjustPrice(delta: number, event: Event): void {
    event.preventDefault();
    if (this.activeTab() === 'catalog') {
      const next = Math.max(0, (Number(this.formData.price) || 0) + delta);
      this.formData.price = Math.round(next * 100) / 100;
    } else {
      const next = Math.max(0, (Number(this.plFormData.price) || 0) + delta);
      this.plFormData.price = Math.round(next * 100) / 100;
    }
  }

  savePrice(): void {
    if (this.activeTab() === 'catalog') {
      this.saveCatalogPrice();
    } else {
      this.savePrivateLabelPrice();
    }
  }

  private saveCatalogPrice(): void {
    const productId = Number(this.formData.productId);
    const price = Number(this.formData.price);
    const { customerType, effectiveDate } = this.formData;

    if (!(price > 0)) {
      alert('Price must be greater than zero.');
      return;
    }
    if (!effectiveDate) {
      alert('Effective date is required.');
      return;
    }

    const duplicate = this.prices().some(item =>
      (!this.isEditMode() || item.id !== this.selectedCatalogItem()!.id) &&
      item.productId === productId &&
      item.customerType === customerType &&
      item.effectiveDate === effectiveDate
    );
    if (duplicate) {
      alert(`A ${customerType} price for this product effective ${effectiveDate} already exists.`);
      return;
    }

    if (this.isEditMode() && this.selectedCatalogItem()) {
      const before = this.selectedCatalogItem()!;
      const action = this.changeAction(before.price, before.effectiveDate, before.status, price, effectiveDate, this.formData.status);
      if (action) {
        this.logHistory('catalog', before.id, price, effectiveDate, this.formData.status, action);
      }
      this.prices.update(list =>
        list.map(item =>
          item.id === this.selectedCatalogItem()!.id
            ? { ...item, productId, customerType, price, effectiveDate, status: this.formData.status }
            : item
        )
      );
    } else {
      const newId = Math.max(0, ...this.prices().map(i => i.id)) + 1;
      const newItem: ProductPrice = {
        id: newId, productId, customerType, price, effectiveDate, status: this.formData.status
      };
      this.prices.update(list => [newItem, ...list]);
      this.logHistory('catalog', newId, price, effectiveDate, newItem.status, 'Created');
      this.currentPage.set(1);
    }

    this.closeModal();
  }

  private savePrivateLabelPrice(): void {
    const privateLabelProductId = Number(this.plFormData.privateLabelProductId);
    const price = Number(this.plFormData.price);
    const { effectiveFrom } = this.plFormData;

    if (!(price > 0)) {
      alert('Contract price must be greater than zero.');
      return;
    }
    if (!effectiveFrom) {
      alert('Effective from date is required.');
      return;
    }

    const duplicate = this.privateLabelPrices().some(item =>
      (!this.isEditMode() || item.id !== this.selectedPrivateLabelItem()!.id) &&
      item.privateLabelProductId === privateLabelProductId &&
      item.effectiveFrom === effectiveFrom
    );
    if (duplicate) {
      alert(`A private label price for this brand effective ${effectiveFrom} already exists.`);
      return;
    }

    if (this.isEditMode() && this.selectedPrivateLabelItem()) {
      const before = this.selectedPrivateLabelItem()!;
      const action = this.changeAction(before.price, before.effectiveFrom, before.status, price, effectiveFrom, this.plFormData.status);
      if (action) {
        this.logHistory('private-label', before.id, price, effectiveFrom, this.plFormData.status, action);
      }
      this.privateLabelPrices.update(list =>
        list.map(item =>
          item.id === this.selectedPrivateLabelItem()!.id
            ? { ...item, privateLabelProductId, price, effectiveFrom, status: this.plFormData.status }
            : item
        )
      );
    } else {
      const newId = Math.max(0, ...this.privateLabelPrices().map(i => i.id)) + 1;
      const newItem: PrivateLabelPrice = {
        id: newId, privateLabelProductId, price, effectiveFrom, status: this.plFormData.status
      };
      this.privateLabelPrices.update(list => [newItem, ...list]);
      this.logHistory('private-label', newId, price, effectiveFrom, newItem.status, 'Created');
      this.currentPage.set(1);
    }

    this.closeModal();
  }

  deleteCatalogItem(item: ProductPrice): void {
    const product = this.getProduct(item.productId);
    const confirmed = confirm(
      `Are you sure you want to delete the ${item.customerType} price for "${product?.name ?? 'Product'}"?`
    );
    if (!confirmed) return;

    this.prices.update(list => list.filter(i => i.id !== item.id));
    if (this.currentPage() > this.totalPages()) {
      this.currentPage.set(this.totalPages());
    }
  }

  deletePrivateLabelItem(item: PrivateLabelPrice): void {
    const pl = this.getPrivateLabelOption(item.privateLabelProductId);
    const confirmed = confirm(
      `Are you sure you want to delete the contract price for "${pl?.brandName ?? 'Private Label Product'}"?`
    );
    if (!confirmed) return;

    this.privateLabelPrices.update(list => list.filter(i => i.id !== item.id));
    if (this.currentPage() > this.totalPages()) {
      this.currentPage.set(this.totalPages());
    }
  }

  private changeAction(
    oldPrice: number, oldDate: string, oldStatus: 'Active' | 'Inactive',
    newPrice: number, newDate: string, newStatus: 'Active' | 'Inactive'
  ): PriceChangeAction | null {
    if (oldPrice !== newPrice || oldDate !== newDate) return 'Price Updated';
    if (oldStatus !== newStatus) return 'Status Changed';
    return null;
  }

  toggleCatalogStatus(item: ProductPrice): void {
    const status = item.status === 'Active' ? 'Inactive' : 'Active';
    this.logHistory('catalog', item.id, item.price, item.effectiveDate, status, 'Status Changed');
    this.prices.update(list =>
      list.map(i =>
        i.id === item.id
          ? { ...i, status: i.status === 'Active' ? 'Inactive' : 'Active' }
          : i
      )
    );
  }

  togglePrivateLabelStatus(item: PrivateLabelPrice): void {
    const status = item.status === 'Active' ? 'Inactive' : 'Active';
    this.logHistory('private-label', item.id, item.price, item.effectiveFrom, status, 'Status Changed');
    this.privateLabelPrices.update(list =>
      list.map(i =>
        i.id === item.id
          ? { ...i, status: i.status === 'Active' ? 'Inactive' : 'Active' }
          : i
      )
    );
  }

  // ── UI Helpers ──────────────────────────────────────────────────────────────
  typeBadgeClass(tier: CustomerType): string {
    switch (tier) {
      case 'Retail':      return 'tier-retail';
      case 'Wholesale':   return 'tier-wholesale';
      case 'Distributor': return 'tier-distributor';
      case 'Export':      return 'tier-export';
    }
  }

  marginClass(margin: number): string {
    if (margin < 20) return 'margin-low';
    if (margin < 50) return 'margin-mid';
    return 'margin-high';
  }
}
