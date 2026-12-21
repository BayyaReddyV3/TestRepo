import { Locator, Page } from '@playwright/test';

export class AdminCustomersPage {
  private readonly page: Page;

  // Locators
  private readonly customerMenu: Locator;
  private readonly customersLink: Locator;
  private readonly emailFilter: Locator;
  private readonly filterButton: Locator;
  private readonly customerRows: Locator;

  constructor(page: Page) {
    this.page = page;

    // Initialize locators with CSS selectors
    this.customerMenu = page.locator('#menu-customer > a');
    this.customersLink = page.locator('#menu-customer').getByRole('link', {
      name: 'Customers',
      exact: true,
    });
    this.emailFilter = page.locator('#input-email');
    this.filterButton = page.locator('#button-filter');
    this.customerRows = page.locator('#form-customer tbody tr');
  }

  /**
   * Opens the customer list and filters by email.
   * @param email - Unique email address to search for.
   */
  async searchByEmail(email: string): Promise<void> {
    await this.customerMenu.click();
    await this.customersLink.click();
    await this.emailFilter.fill(email);
    await this.filterButton.click();
  }

  /**
   * Checks whether a matching customer row is displayed.
   * @param email - Email address to locate.
   * @returns True when the customer row is visible.
   */
  async isCustomerVisible(email: string): Promise<boolean> {
    return this.customerRows.filter({ hasText: email }).isVisible();
  }

  /**
   * Reads the matching customer row.
   * @param email - Email address identifying the row.
   * @returns Customer row text.
   */
  async getCustomerRowText(email: string): Promise<string> {
    return this.customerRows.filter({ hasText: email }).innerText();
  }
}
