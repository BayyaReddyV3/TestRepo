import { Locator, Page } from '@playwright/test';

export class CartPage {
  private readonly page: Page;

  // Locators
  private readonly productRows: Locator;
  private readonly totalsTable: Locator;

  constructor(page: Page) {
    this.page = page;

    // Initialize locators with CSS selectors
    this.productRows = page.locator('#content table.table-bordered tbody tr');
    this.totalsTable = page.locator('#content table.table-bordered').last();
  }

  /**
   * Checks whether the named product is in the cart.
   * @param productName - Product name to find.
   * @returns True when the product row is visible.
   */
  async isProductInCart(productName: string): Promise<boolean> {
    return this.productRows.filter({ hasText: productName }).isVisible();
  }

  /**
   * Reads the selected quantity from a product row.
   * @param productName - Product name whose quantity to read.
   * @returns Quantity displayed in the cart.
   */
  async getProductQuantity(productName: string): Promise<string> {
    const row = this.productRows.filter({ hasText: productName });
    return row.locator('input[name^="quantity"]').inputValue();
  }

  /**
   * Reads the product row text.
   * @param productName - Product name whose row to read.
   * @returns Row text.
   */
  async getProductRowText(productName: string): Promise<string> {
    return this.productRows.filter({ hasText: productName }).innerText();
  }

  /**
   * Reads the cart totals text.
   * @returns Cart totals text.
   */
  async getTotalsText(): Promise<string> {
    return this.totalsTable.innerText();
  }
}
