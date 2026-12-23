import { Locator, Page } from '@playwright/test';

export class ProductPage {
  private readonly page: Page;

  // Locators
  private readonly quantityInput: Locator;
  private readonly addToCartButton: Locator;
  private readonly successMessage: Locator;

  constructor(page: Page) {
    this.page = page;

    // Initialize locators with CSS selectors
    this.quantityInput = page.locator('#input-quantity');
    this.addToCartButton = page.locator('#button-cart');
    this.successMessage = page.locator('.alert-success');
  }

  private productLink(productName: string): Locator {
    return this.page.getByRole('link', { name: productName, exact: true }).last();
  }

  /**
   * Checks whether the named product is listed in search results.
   * @param productName - Product name to find.
   * @returns True when a matching product link is visible.
   */
  async isProductListed(productName: string): Promise<boolean> {
    return this.productLink(productName).isVisible();
  }

  /**
   * Opens the matching product from the search results.
   * @param productName - Product name to open.
   */
  async openProduct(productName: string): Promise<void> {
    await this.productLink(productName).click();
    await this.page.waitForURL((url) => url.searchParams.get('route') === 'product/product');
    await this.page.getByRole('heading', {
      name: productName,
      exact: true,
    }).waitFor({ state: 'visible' });
    await this.quantityInput.waitFor({ state: 'visible' });
  }

  /**
   * Checks whether the named product details are displayed.
   * @param productName - Expected product heading.
   * @returns True when the matching heading is visible.
   */
  async isProductDetailsVisible(productName: string): Promise<boolean> {
    const productHeading = this.page.getByRole('heading', {
      name: productName,
      exact: true,
    });
    const [headingVisible, quantityVisible] = await Promise.all([
      productHeading.isVisible(),
      this.quantityInput.isVisible(),
    ]);
    return headingVisible && quantityVisible;
  }

  /**
   * Sets a quantity and adds the product to the cart.
   * @param quantity - Number of items to add.
   */
  async addToCart(quantity: number): Promise<void> {
    await this.quantityInput.fill(String(quantity));
    await this.addToCartButton.click();
  }

  /**
   * Reads the product-added confirmation.
   * @returns Success message text.
   */
  async getAddToCartMessage(): Promise<string> {
    return (await this.successMessage.innerText()).trim();
  }
}
