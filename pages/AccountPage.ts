import { Locator, Page } from '@playwright/test';

export class AccountPage {
  private readonly page: Page;

  // Locators
  private readonly accountHeading: Locator;

  constructor(page: Page) {
    this.page = page;

    // Initialize locators with CSS selectors
    this.accountHeading = page.locator('#content h2').filter({ hasText: /^My Account$/ });
  }

  /**
   * Checks whether the customer account dashboard is displayed.
   * @returns True when the My Account heading is visible.
   */
  async isDashboardVisible(): Promise<boolean> {
    return this.accountHeading.isVisible();
  }
}
