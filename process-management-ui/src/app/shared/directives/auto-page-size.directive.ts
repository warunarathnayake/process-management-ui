import {
  AfterViewInit,
  Directive,
  ElementRef,
  Input,
  NgZone,
  OnDestroy,
  WritableSignal,
  inject
} from '@angular/core';

/**
 * Auto Page Size
 * ----------------------------------------------------------------------------
 * Place on the scrollable table wrapper (`.table-responsive`) of a page that
 * uses the `page-fill` layout. It measures the available height and the height
 * of a table row, then updates the page-size signal so that exactly the number
 * of rows that fit in the window are shown — no vertical scrolling.
 *
 * Re-calculates automatically when the window / panel is resized.
 *
 * Usage:
 *   <div class="table-responsive"
 *        [appAutoPageSize]="pageSize"
 *        [autoPageSizeCurrentPage]="currentPage">
 */
@Directive({
  selector: '[appAutoPageSize]',
  standalone: true
})
export class AutoPageSizeDirective implements AfterViewInit, OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);

  /** Page-size signal to update. */
  @Input({ required: true, alias: 'appAutoPageSize' }) pageSize!: WritableSignal<number>;

  /** Optional current-page signal; kept in range so the first visible row stays visible. */
  @Input('autoPageSizeCurrentPage') currentPage?: WritableSignal<number>;

  /** Row height used until a real data row has been rendered and measured. */
  @Input('autoPageSizeRowHeight') fallbackRowHeight = 56;

  /** Lower bound for the number of rows per page. */
  @Input('autoPageSizeMin') minRows = 1;

  private resizeObserver?: ResizeObserver;
  private mutationObserver?: MutationObserver;
  private observedTable: HTMLTableElement | null = null;
  private frame = 0;
  private lastAvgRowHeight = 0;

  /** Largest row count that fitted without overflow at the current host size (prevents grow/shrink loops). */
  private ceiling = Infinity;
  private lastHostSize = '';

  /**
   * Once the user moves to another page (or a filter resets the page), the
   * page size only shrinks on overflow and never grows until the table area is
   * resized. Otherwise a short last page would enlarge the page size and jump
   * the user back to an earlier page.
   */
  private growLocked = false;
  private lastPage?: number;

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.resizeObserver = new ResizeObserver(() => this.schedule());
      this.resizeObserver.observe(this.host.nativeElement);
      this.observeTable();

      // Rows (and whole tables under *ngIf, e.g. tab switches) are added/removed
      // without the host changing size, so watch the DOM as well.
      this.mutationObserver = new MutationObserver(() => {
        this.observeTable();
        this.schedule();
      });
      this.mutationObserver.observe(this.host.nativeElement, { childList: true, subtree: true });

      this.schedule();
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.mutationObserver?.disconnect();
    cancelAnimationFrame(this.frame);
  }

  /** Observe the current table so a change in rendered row heights is picked up. */
  private observeTable(): void {
    const table = this.host.nativeElement.querySelector('table');
    if (table === this.observedTable) return;
    if (this.observedTable) {
      this.resizeObserver?.unobserve(this.observedTable);
    }
    this.observedTable = table;
    if (table) {
      this.resizeObserver?.observe(table);
    }
  }

  private schedule(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.recalculate());
  }

  private recalculate(): void {
    const el = this.host.nativeElement;
    const available = el.clientHeight;
    if (available <= 0) return;

    // A new window/panel size may fit more rows again: lift the overflow ceiling.
    const hostSize = `${el.clientWidth}x${available}`;
    const page = this.currentPage?.();
    if (hostSize !== this.lastHostSize) {
      this.lastHostSize = hostSize;
      this.ceiling = Infinity;
      this.growLocked = false;
    } else if (page !== this.lastPage) {
      this.growLocked = true;
    }
    this.lastPage = page;

    const thead = el.querySelector('thead') as HTMLElement | null;
    const headerHeight = thead ? thead.getBoundingClientRect().height : 0;
    // Small tolerance (1px) to avoid sub-pixel rounding causing an overflow.
    const bodySpace = available - headerHeight - 1;

    const heights = this.dataRowHeights();
    const used = heights.reduce((sum, h) => sum + h, 0);
    if (heights.length) {
      this.lastAvgRowHeight = used / heights.length;
    }
    const avgRowHeight = this.lastAvgRowHeight || this.fallbackRowHeight;

    let rows: number;
    if (used > bodySpace) {
      // Rendered rows overflow: keep only those that fully fit.
      let fitted = 0;
      let total = 0;
      for (const h of heights) {
        if (total + h > bodySpace) break;
        total += h;
        fitted++;
      }
      rows = fitted;
      this.ceiling = Math.max(this.minRows, fitted);
    } else if (this.growLocked) {
      // Rows fit and the user has navigated: keep the page size stable.
      return;
    } else {
      // Fill the free space below the rendered rows with rows of average height.
      rows = heights.length + Math.floor((bodySpace - used) / avgRowHeight);
    }

    rows = Math.max(this.minRows, Math.min(rows, this.ceiling));
    if (rows === this.pageSize()) return;

    this.zone.run(() => {
      const oldSize = this.pageSize();
      if (this.currentPage) {
        // Keep the first visible record on screen after the page size changes.
        const firstIndex = (this.currentPage() - 1) * oldSize;
        this.currentPage.set(Math.floor(firstIndex / rows) + 1);
        this.lastPage = this.currentPage();
      }
      this.pageSize.set(rows);
    });
  }

  /** Heights of the rendered data rows (ignores the empty-state row with colspan). */
  private dataRowHeights(): number[] {
    return Array.from(
      this.host.nativeElement.querySelectorAll<HTMLTableRowElement>('tbody > tr')
    )
      .filter(tr => !tr.querySelector('td[colspan]'))
      .map(tr => tr.getBoundingClientRect().height);
  }
}
