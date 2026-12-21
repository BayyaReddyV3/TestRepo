import { Locator, Page } from '@playwright/test';

export class AdminLoginPage {
  private readonly page: Page;

  // Locators
  private readonly usernameInput: Locator;
  private readonly passwordInput: Locator;
  private readonly loginButton: Locator;
  private readonly customerMenu: Locator;

  constructor(page: Page) {
    this.page = page;

    // Initialize locators with CSS selectors
    this.usernameInput = page.locator('#input-username');
    this.passwordInput = page.locator('#input-password');
    this.loginButton = page.locator('button[type="submit"]');
    this.customerMenu = page.locator('#menu-customer');
  }

  /**
   * Signs in to the OpenCart Admin Portal.
   * @param username - Configured administrator username.
   * @param password - Configured administrator password.
   */
  async login(username: string, password: string): Promise<void> {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }

  /**
   * Checks whether the Admin Portal dashboard is displayed.
   * @returns True when the customer navigation menu is visible.
   */
  async isDashboardVisible(): Promise<boolean> {
    return this.customerMenu.isVisible();
  }
}
