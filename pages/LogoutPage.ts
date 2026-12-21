import { Locator, Page } from '@playwright/test';
import { HomePage } from './HomePage';

export class LogoutPage {
  private readonly page: Page;

  // Locators
  private readonly heading: Locator;
  private readonly continueButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // Initialize locators with CSS selectors
    this.heading = page.locator('#content h1');
    this.continueButton = page.locator('#content a.btn-primary');
  }

  /**
   * Checks whether the logout confirmation is displayed.
   * @returns True when Account Logout is visible.
   */
  async isLogoutConfirmationVisible(): Promise<boolean> {
    return this.heading.filter({ hasText: 'Account Logout' }).isVisible();
  }

  /**
   * Continues from the logout confirmation page.
   * @returns Home page object.
   */
  async continue(): Promise<HomePage> {
    await this.continueButton.click();
    return new HomePage(this.page);
  }
}
