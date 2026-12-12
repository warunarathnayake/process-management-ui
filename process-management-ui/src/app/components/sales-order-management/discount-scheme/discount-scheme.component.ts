import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AutoPageSizeDirective } from '../../../shared/directives/auto-page-size.directive';
import {
  CatalogProduct,
  ConditionType,
  DiscountScheme,
  DiscountSchemeStatus,
  HistoryMetric,
  SalesOrderStoreService,
  SchemeCondition
} from '../sales-order-store.service';
import { pageWindow } from '../../../shared/utils/pagination';

/** Editable copy of a condition (all fields present for form binding). */
export interface ConditionForm {
  type: ConditionType;
  threshold: number;
  historyMetric: HistoryMetric;
  windowMonths: number;
}

export interface DiscountSchemeFormData {
  name: string;
  code: string;
  description: string;
  conditions: ConditionForm[];
  productSkus: string[];
  percent: number;
  validFrom: string;
  validTo: string;
  status: DiscountSchemeStatus;
}

/** Where today falls relative to a scheme's validity period. */
export type SchemeValidity = 'Current' | 'Scheduled' | 'Expired';

/** Table filter: schemes using a condition type, or product-specific schemes. */
export type SchemeFilter = 'All' | ConditionType | 'Selected Products';

@Component({
  selector: 'app-discount-scheme',
  standalone: true,
  imports: [CommonModule, FormsModule, AutoPageSizeDirective],
  providers: [CurrencyPipe, DecimalPipe],
  templateUrl: './discount-scheme.component.html',
  styleUrls: ['./discount-scheme.component.scss']
})
export class DiscountSchemeComponent {
  private readonly orderStore = inject(SalesOrderStoreService);
  private readonly currency = inject(CurrencyPipe);
  private readonly decimal = inject(DecimalPipe);

  // ── Shared Dataset (used by Sales Orders for automatic discounts) ────────
  readonly schemes = this.orderStore.discountSchemes;
  readonly products: CatalogProduct[] = this.orderStore.productsCatalog;

  readonly conditionTypes: ConditionType[] = ['Order Total', 'Item Quantity', 'Customer History'];
  readonly historyMetrics: { value: HistoryMetric; label: string }[] = [
    { value: 'Total Spend',        label: 'Total spend' },
    { value: 'Order Count',        label: 'No. of orders' },
    { value: 'Returning Customer', label: 'Returning customer' },
    { value: 'Bought Products',    label: 'Bought these products before' },
    { value: 'Customer Since',     label: 'Customer since' }
  ];
  readonly windowOptions: { value: number; label: string }[] = [
    { value: 0,  label: 'All time' },
    { value: 3,  label: 'Last 3 months' },
    { value: 6,  label: 'Last 6 months' },
    { value: 12, label: 'Last 12 months' },
    { value: 24, label: 'Last 24 months' }
  ];
  readonly filters: SchemeFilter[] = ['All', 'Order Total', 'Item Quantity', 'Customer History', 'Selected Products'];

  // ── State ────────────────────────────────────────────────────────────────
  searchQuery    = signal('');
  typeFilter     = signal<SchemeFilter>('All');
  statusFilter   = signal<string>('All');
  showModal      = signal(false);
  isEditMode     = signal(false);
  selectedScheme = signal<DiscountScheme | null>(null);

  formData: DiscountSchemeFormData = this.emptyForm();

  // ── Pagination State ──────────────────────────────────────────────────────
  currentPage = signal(1);
  pageSize    = signal(5);

  // ── Computed ──────────────────────────────────────────────────────────────
  /** Number of sales orders that received each scheme, keyed by scheme name. */
  private readonly usageByName = computed(() => {
    const counts = new Map<string, number>();
    for (const so of this.orderStore.salesOrders()) {
      for (const name of this.orderStore.orderSchemeNames(so)) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }
    return counts;
  });

  /** General schemes first, then product-specific; highest discount first within each. */
  filteredSchemes = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const type = this.typeFilter();
    const status = this.statusFilter();

    return this.schemes()
      .filter(sc => {
        const matchSearch = !q ||
          sc.name.toLowerCase().includes(q) ||
          sc.code.toLowerCase().includes(q) ||
          sc.description.toLowerCase().includes(q) ||
          sc.productSkus.some(sku => this.productName(sku).toLowerCase().includes(q) || sku.toLowerCase().includes(q));
        const matchType =
          type === 'All' ||
          (type === 'Selected Products' && sc.productSkus.length > 0) ||
          sc.conditions.some(c => c.type === type);
        const matchStatus = status === 'All' || sc.status === status;
        return matchSearch && matchType && matchStatus;
      })
      .sort((a, b) =>
        Number(a.productSkus.length > 0) - Number(b.productSkus.length > 0) ||
        b.percent - a.percent ||
        a.name.localeCompare(b.name)
      );
  });

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredSchemes().length / this.pageSize()))
  );

  pageNumbers = computed(() => pageWindow(this.currentPage(), this.totalPages()));

  paginatedSchemes = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredSchemes().slice(start, start + this.pageSize());
  });

  showingFrom = computed(() =>
    this.filteredSchemes().length === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1
  );

  showingTo = computed(() =>
    Math.min(this.currentPage() * this.pageSize(), this.filteredSchemes().length)
  );

  // ── Helpers ───────────────────────────────────────────────────────────────
  private todayIso(): string {
    return new Date().toISOString().split('T')[0];
  }

  private round2(v: number): number {
    return Math.round(v * 100) / 100;
  }

  private rs(v: number): string {
    return this.currency.transform(v, 'Rs. ', 'symbol', '1.2-2') ?? `Rs. ${v}`;
  }

  private num(v: number): string {
    return this.decimal.transform(v, '1.0-0') ?? String(v);
  }

  private newCondition(type: ConditionType = 'Order Total'): ConditionForm {
    switch (type) {
      case 'Order Total':      return { type, threshold: 1000, historyMetric: 'Total Spend', windowMonths: 0 };
      case 'Item Quantity':    return { type, threshold: 100, historyMetric: 'Total Spend', windowMonths: 0 };
      case 'Customer History': return { type, threshold: 0, historyMetric: 'Returning Customer', windowMonths: 12 };
    }
  }

  private emptyForm(): DiscountSchemeFormData {
    return {
      name: '',
      code: '',
      description: '',
      conditions: [this.newCondition('Order Total')],
      productSkus: [],
      percent: 5,
      validFrom: this.todayIso(),
      validTo: '',
      status: 'Active'
    };
  }

  private formFromScheme(scheme: DiscountScheme): DiscountSchemeFormData {
    return {
      name: scheme.name,
      code: scheme.code,
      description: scheme.description,
      conditions: scheme.conditions.map(c => ({
        type: c.type,
        threshold: c.threshold,
        historyMetric: c.historyMetric ?? 'Total Spend',
        windowMonths: c.windowMonths ?? 0
      })),
      productSkus: [...scheme.productSkus],
      percent: scheme.percent,
      validFrom: scheme.validFrom,
      validTo: scheme.validTo,
      status: scheme.status
    };
  }

  productName(sku: string): string {
    return this.products.find(p => p.sku === sku)?.name ?? sku;
  }

  ordersApplied(scheme: DiscountScheme): number {
    return this.usageByName().get(scheme.name) ?? 0;
  }

  validity(scheme: DiscountScheme): SchemeValidity {
    const today = this.todayIso();
    if (scheme.validFrom && scheme.validFrom > today) return 'Scheduled';
    if (scheme.validTo && scheme.validTo < today) return 'Expired';
    return 'Current';
  }

  /** Status shown in the table: Active schemes outside their dates show Scheduled / Expired. */
  statusLabel(scheme: DiscountScheme): string {
    if (scheme.status === 'Inactive') return 'Inactive';
    const v = this.validity(scheme);
    return v === 'Current' ? 'Active' : v;
  }

  statusIcon(scheme: DiscountScheme): string {
    switch (this.statusLabel(scheme)) {
      case 'Active':    return 'bi-check-circle-fill';
      case 'Scheduled': return 'bi-clock-fill';
      case 'Expired':   return 'bi-calendar-x-fill';
      default:          return 'bi-x-circle-fill';
    }
  }

  statusTitle(scheme: DiscountScheme): string {
    const label = this.statusLabel(scheme);
    const hint = scheme.status === 'Active' ? 'Click to deactivate' : 'Click to activate';
    if (label === 'Scheduled') return `Active, starts ${scheme.validFrom}. ${hint}`;
    if (label === 'Expired') return `Active, ended ${scheme.validTo}. ${hint}`;
    return hint;
  }

  // ── Condition Wording ─────────────────────────────────────────────────────
  private windowText(months?: number): string {
    return months ? ` (last ${months} mo)` : '';
  }

  /** e.g. "≥ 150 units", "Returning customer (last 12 mo)". */
  conditionText(c: Pick<SchemeCondition, 'type' | 'threshold' | 'historyMetric' | 'windowMonths'>, productScoped = false): string {
    const t = Number(c.threshold) || 0;
    switch (c.type) {
      case 'Order Total':
        return `${productScoped ? 'Product total' : 'Order total'} ≥ ${this.rs(t)}`;
      case 'Item Quantity':
        return `≥ ${this.num(t)} ${productScoped ? 'product units' : 'units'}`;
      case 'Customer History':
        switch (c.historyMetric) {
          case 'Total Spend':        return `Past spend ≥ ${this.rs(t)}${this.windowText(c.windowMonths)}`;
          case 'Order Count':        return `≥ ${this.num(t)} past orders${this.windowText(c.windowMonths)}`;
          case 'Returning Customer': return `Returning customer${this.windowText(c.windowMonths)}`;
          case 'Bought Products':    return `Bought ${productScoped ? 'these products' : 'from us'} before${this.windowText(c.windowMonths)}`;
          case 'Customer Since':     return `Customer for ≥ ${this.num(t)} months`;
          default:                   return 'Customer history';
        }
    }
  }

  /** Every condition of a scheme joined with "+" (all must be met). */
  conditionsSummary(scheme: Pick<DiscountScheme, 'conditions' | 'productSkus'>): string {
    const scoped = scheme.productSkus.length > 0;
    const parts = scheme.conditions.map(c => this.conditionText(c, scoped));
    return parts.length ? parts.join(' + ') : 'Any order';
  }

  productsSummary(scheme: Pick<DiscountScheme, 'productSkus'>): string {
    const n = scheme.productSkus.length;
    if (n === 0) return 'All products';
    return n === 1 ? this.productName(scheme.productSkus[0]) : `${n} products`;
  }

  productsTitle(scheme: Pick<DiscountScheme, 'productSkus'>): string {
    return scheme.productSkus.map(sku => this.productName(sku)).join('\n');
  }

  // ── Table Condition Navigation ────────────────────────────────────────────
  /** Condition currently shown in the table for each scheme (by scheme id). */
  private readonly shownConditionIndex = signal<Record<number, number>>({});

  conditionIndex(scheme: DiscountScheme): number {
    const i = this.shownConditionIndex()[scheme.id] ?? 0;
    return Math.min(i, Math.max(0, scheme.conditions.length - 1));
  }

  shownCondition(scheme: DiscountScheme): SchemeCondition {
    return scheme.conditions[this.conditionIndex(scheme)];
  }

  stepCondition(scheme: DiscountScheme, delta: number): void {
    const next = Math.min(scheme.conditions.length - 1, Math.max(0, this.conditionIndex(scheme) + delta));
    this.shownConditionIndex.update(m => ({ ...m, [scheme.id]: next }));
  }

  conditionIcon(type: ConditionType): string {
    switch (type) {
      case 'Order Total':      return 'bi-cash-stack';
      case 'Item Quantity':    return 'bi-boxes';
      case 'Customer History': return 'bi-person-check';
    }
  }

  // ── Condition Form Helpers ────────────────────────────────────────────────
  /** Metrics that need a number (others are yes/no). */
  metricHasThreshold(m: HistoryMetric): boolean {
    return m === 'Total Spend' || m === 'Order Count' || m === 'Customer Since';
  }

  /** Metrics that can be limited to a recent window. */
  metricHasWindow(m: HistoryMetric): boolean {
    return m !== 'Customer Since';
  }

  conditionHasThreshold(c: ConditionForm): boolean {
    return c.type !== 'Customer History' || this.metricHasThreshold(c.historyMetric);
  }

  thresholdPrefix(c: ConditionForm): string {
    if (c.type === 'Order Total' || (c.type === 'Customer History' && c.historyMetric === 'Total Spend')) return 'Rs.';
    return '≥';
  }

  thresholdSuffix(c: ConditionForm): string {
    if (c.type === 'Item Quantity') return 'units';
    if (c.type === 'Customer History' && c.historyMetric === 'Order Count') return 'orders';
    if (c.type === 'Customer History' && c.historyMetric === 'Customer Since') return 'months';
    return '';
  }

  /** Condition types not yet used (Customer History may repeat with different measures). */
  canAddCondition(): boolean {
    return this.formData.conditions.length < 4;
  }

  /** Index of the condition open in the form's single editor row (-1 = none). */
  editingIndex = -1;

  get editingCondition(): ConditionForm | null {
    return this.formData.conditions[this.editingIndex] ?? null;
  }

  editCondition(index: number): void {
    this.editingIndex = index;
  }

  addCondition(): void {
    const used = new Set(this.formData.conditions.map(c => c.type));
    const next = this.conditionTypes.find(t => !used.has(t)) ?? 'Customer History';
    this.formData.conditions = [...this.formData.conditions, this.newCondition(next)];
    this.editingIndex = this.formData.conditions.length - 1;
  }

  removeCondition(index: number): void {
    this.formData.conditions = this.formData.conditions.filter((_, i) => i !== index);
    // Keep the editor on a nearby condition, or close it when none are left.
    if (this.editingIndex >= index) {
      this.editingIndex = Math.max(0, this.editingIndex - 1);
    }
    this.editingIndex = Math.min(this.editingIndex, this.formData.conditions.length - 1);
  }

  onConditionTypeChange(index: number, type: ConditionType): void {
    const fresh = this.newCondition(type);
    this.formData.conditions = this.formData.conditions.map((c, i) => (i === index ? fresh : c));
  }

  onHistoryMetricChange(c: ConditionForm, metric: HistoryMetric): void {
    c.historyMetric = metric;
    switch (metric) {
      case 'Total Spend':    c.threshold = 5000; break;
      case 'Order Count':    c.threshold = 3; break;
      case 'Customer Since': c.threshold = 6; c.windowMonths = 0; break;
      default:               c.threshold = 0;
    }
  }

  // ── Product Scope Helpers ─────────────────────────────────────────────────
  get productScope(): 'All' | 'Selected' {
    return this.formData.productSkus.length || this.productScopeSelected ? 'Selected' : 'All';
  }
  /** True after choosing "Selected products" even before any product is added. */
  private productScopeSelected = false;

  setProductScope(scope: 'All' | 'Selected'): void {
    this.productScopeSelected = scope === 'Selected';
    if (scope === 'All') {
      this.formData.productSkus = [];
      this.productMenuOpen = false;
    }
  }

  /** Whether the product suggestions list is open. */
  productMenuOpen = false;

  /** Text typed in the product search field. */
  productSearch = '';

  /** Whether the list of products hidden behind "+N" is open. */
  moreProductsOpen = false;

  /** Highlighted suggestion (keyboard / hover). */
  activeSuggestion = 0;

  /** Up to five products matching the search (all products when empty); never needs a scrollbar. */
  productSuggestions(): CatalogProduct[] {
    const q = this.productSearch.toLowerCase().trim();
    const matches = q
      ? this.products.filter(p => p.name.toLowerCase().includes(q) || p.pack.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      : // Nothing typed: suggest products not chosen yet.
        this.products.filter(p => !this.formData.productSkus.includes(p.sku));
    return matches.slice(0, 5);
  }

  /** Adds (or removes, if already chosen) a suggested product and clears the search. */
  pickProduct(sku: string): void {
    this.toggleProduct(sku);
    this.productSearch = '';
    this.activeSuggestion = 0;
  }

  onProductKey(event: KeyboardEvent): void {
    const list = this.productSuggestions();
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.productMenuOpen = true;
        this.activeSuggestion = Math.min(list.length - 1, this.activeSuggestion + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.activeSuggestion = Math.max(0, this.activeSuggestion - 1);
        break;
      case 'Enter':
        event.preventDefault();
        if (list[this.activeSuggestion]) this.pickProduct(list[this.activeSuggestion].sku);
        break;
      case 'Escape':
        if (this.productMenuOpen) {
          event.stopPropagation();
          this.productMenuOpen = false;
        }
        break;
      case 'Backspace':
        // Empty field: remove the last chosen product.
        if (!this.productSearch && this.formData.productSkus.length) {
          this.formData.productSkus = this.formData.productSkus.slice(0, -1);
        }
        break;
    }
  }

  /** Adds or removes a product, keeping catalogue order. */
  toggleProduct(sku: string): void {
    const selected = new Set(this.formData.productSkus);
    if (selected.has(sku)) {
      selected.delete(sku);
    } else {
      selected.add(sku);
    }
    this.formData.productSkus = this.products.map(p => p.sku).filter(s => selected.has(s));
  }

  /** True when the form would discount every order: no conditions and all products. */
  needsEndDate(): boolean {
    return this.formData.conditions.length === 0 && this.productScope === 'All';
  }

  /** Preview line shown in the form, e.g. "9% off when: ≥ 150 units + Returning customer". */
  formPreview(): string {
    const scope = this.formData.productSkus.length
      ? ` on ${this.productsSummary(this.formData)}`
      : '';
    return `${this.formData.percent || 0}% off${scope} when: ${this.conditionsSummary(this.formData)}`;
  }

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

  setTypeFilter(type: SchemeFilter): void {
    this.typeFilter.set(type);
    this.currentPage.set(1);
  }

  setStatusFilter(status: string): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
  }

  // ── CRUD Actions ──────────────────────────────────────────────────────────
  openAddModal(): void {
    this.isEditMode.set(false);
    this.selectedScheme.set(null);
    this.formData = this.emptyForm();
    this.productScopeSelected = false;
    this.productMenuOpen = false;
    this.moreProductsOpen = false;
    this.editingIndex = 0;
    this.showModal.set(true);
  }

  openEditModal(scheme: DiscountScheme): void {
    this.isEditMode.set(true);
    this.selectedScheme.set(scheme);
    this.formData = this.formFromScheme(scheme);
    this.productScopeSelected = scheme.productSkus.length > 0;
    this.productMenuOpen = false;
    this.moreProductsOpen = false;
    this.editingIndex = this.formData.conditions.length ? 0 : -1;
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  resetForm(): void {
    const scheme = this.selectedScheme();
    this.formData = this.isEditMode() && scheme ? this.formFromScheme(scheme) : this.emptyForm();
    this.productScopeSelected = this.formData.productSkus.length > 0;
    this.editingIndex = this.formData.conditions.length ? 0 : -1;
  }

  adjustPercent(delta: number): void {
    const next = this.round2((Number(this.formData.percent) || 0) + delta);
    this.formData.percent = Math.min(100, Math.max(0, next));
  }

  /** Validates and normalises the form's conditions; returns null (after alerting) when invalid. */
  private buildConditions(): SchemeCondition[] | null {
    const result: SchemeCondition[] = [];
    for (const c of this.formData.conditions) {
      const raw = Number(c.threshold);
      if (c.type === 'Customer History') {
        const metric = c.historyMetric;
        const needsNumber = this.metricHasThreshold(metric);
        const threshold = metric === 'Total Spend' ? this.round2(raw) : Math.round(raw);
        if (needsNumber && (isNaN(raw) || threshold < 1)) {
          alert(`"${this.historyMetrics.find(m => m.value === metric)?.label}" needs a value of at least 1.`);
          return null;
        }
        const cond: SchemeCondition = { type: c.type, historyMetric: metric, threshold: needsNumber ? threshold : 0 };
        if (this.metricHasWindow(metric)) {
          cond.windowMonths = Number(c.windowMonths) || 0;
        }
        result.push(cond);
      } else {
        const threshold = c.type === 'Item Quantity' ? Math.round(raw) : this.round2(raw);
        if (isNaN(raw) || threshold < (c.type === 'Item Quantity' ? 1 : 0)) {
          alert(`${c.type} must be ${c.type === 'Item Quantity' ? 'at least 1 unit' : '0 or more'}.`);
          return null;
        }
        result.push({ type: c.type, threshold });
      }
    }

    // The same rule twice is a mistake (Customer History may repeat with different measures).
    const keys = result.map(c => `${c.type}|${c.historyMetric ?? ''}`);
    if (new Set(keys).size !== keys.length) {
      alert('Each condition can only be used once. Remove the duplicate condition.');
      return null;
    }
    return result;
  }

  saveScheme(): void {
    const name = this.formData.name.trim();
    const code = this.formData.code.trim().toUpperCase();
    const description = this.formData.description.trim();
    const percent = this.round2(Number(this.formData.percent));
    const { validFrom, validTo, status } = this.formData;
    const productSkus = [...this.formData.productSkus];
    const editing = this.isEditMode() ? this.selectedScheme() : null;

    if (!name) {
      alert('Scheme name is required.');
      return;
    }
    if (!code) {
      alert('Scheme code is required.');
      return;
    }
    if (!(percent > 0) || percent > 100) {
      alert('Discount must be greater than 0% and at most 100%.');
      return;
    }
    if (this.productScope === 'Selected' && productSkus.length === 0) {
      alert('Select at least one product, or choose "All products".');
      return;
    }

    const conditions = this.buildConditions();
    if (!conditions) return;

    if (!validFrom) {
      alert('Valid from date is required.');
      return;
    }
    // A scheme with no conditions for all products discounts every order, so it must end.
    if (this.needsEndDate() && !validTo) {
      alert('This scheme discounts every order (no conditions, all products), so it needs a Valid To date. Add a condition or select products to make the end date optional.');
      return;
    }
    if (validTo && validTo < validFrom) {
      alert('Valid to date cannot be before the valid from date.');
      return;
    }

    const others = this.schemes().filter(s => s.id !== editing?.id);
    if (others.some(s => s.name.toLowerCase() === name.toLowerCase() || s.code.toUpperCase() === code)) {
      alert('A discount scheme with this name or code already exists.');
      return;
    }

    const payload: Omit<DiscountScheme, 'id'> = {
      name, code, description, conditions, productSkus, percent, validFrom, validTo, status
    };

    if (status === 'Active' && this.alertIfClash(payload, editing?.id)) {
      return;
    }

    if (editing) {
      this.schemes.update(list => list.map(s => (s.id === editing.id ? { ...s, ...payload } : s)));
      // Keep orders that received this scheme pointing at its current name.
      if (editing.name !== name) {
        this.orderStore.salesOrders.update(list =>
          list.map(so => ({
            ...so,
            discountScheme: so.discountScheme
              ?.split(', ')
              .map(n => (n === editing.name ? name : n))
              .join(', '),
            items: so.items.map(i => (i.discountScheme === editing.name ? { ...i, discountScheme: name } : i))
          }))
        );
      }
    } else {
      const newId = Math.max(0, ...this.schemes().map(s => s.id)) + 1;
      this.schemes.update(list => [...list, { id: newId, ...payload }]);
      this.currentPage.set(1);
    }

    this.closeModal();
  }

  /** Comparable signature of what a scheme requires and covers. */
  private signature(s: Pick<DiscountScheme, 'conditions' | 'productSkus'>): string {
    const conds = s.conditions
      .map(c => `${c.type}|${c.historyMetric ?? ''}|${c.threshold}|${c.windowMonths ?? 0}`)
      .sort()
      .join(';');
    return `${conds}#${[...s.productSkus].sort().join(',')}`;
  }

  /**
   * Two active schemes with identical conditions and products in overlapping
   * periods would duplicate each other, so only one may be active. Returns
   * true (and warns) when activating these settings would clash.
   */
  private alertIfClash(scheme: Omit<DiscountScheme, 'id'>, excludeId?: number): boolean {
    const sig = this.signature(scheme);
    const clash = this.schemes().find(s =>
      s.id !== excludeId &&
      s.status === 'Active' &&
      this.signature(s) === sig &&
      (!s.validTo || s.validTo >= scheme.validFrom) &&
      (!scheme.validTo || scheme.validTo >= s.validFrom)
    );
    if (!clash) return false;
    alert(
      `"${clash.name}" (${clash.code}) is already active with the same conditions and products ` +
      'in an overlapping period. Change the conditions or validity dates, or deactivate one of the schemes.'
    );
    return true;
  }

  deleteScheme(scheme: DiscountScheme): void {
    const used = this.ordersApplied(scheme);
    const message = used > 0
      ? `"${scheme.name} (${scheme.code})" was applied to ${used} sales order(s). Those orders keep their recorded discount, ` +
        'but new orders will no longer receive this scheme.\nAre you sure you want to delete it?'
      : `Are you sure you want to delete discount scheme "${scheme.name} (${scheme.code})"?`;
    if (!confirm(message)) return;

    this.schemes.update(list => list.filter(s => s.id !== scheme.id));
    if (this.currentPage() > this.totalPages()) {
      this.currentPage.set(this.totalPages());
    }
  }

  toggleStatus(scheme: DiscountScheme): void {
    if (scheme.status === 'Inactive' && this.alertIfClash(scheme, scheme.id)) {
      return;
    }
    this.schemes.update(list =>
      list.map(s =>
        s.id === scheme.id
          ? { ...s, status: s.status === 'Active' ? 'Inactive' : 'Active' }
          : s
      )
    );
  }
}
