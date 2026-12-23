import { Locator, Page } from '@playwright/test';

export class LoginPage {
  private readonly page: Page;

  // Locators
  private readonly emailInput: Locator;
  private readonly passwordInput: Locator;
  private readonly submitButton: Locator;
  private readonly warning: Locator;

  constructor(page: Page) {
    this.page = page;

    // Initialize locators with CSS selectors
    this.emailInput = page.locator('#input-email');
    this.passwordInput = page.locator('#input-password');
    this.submitButton = page.locator(
      '#content form button[type="submit"], #content form input[type="submit"]',
    );
    this.warning = page.locator('.alert-danger');
  }

  /**
   * Submits the provided login credentials.
   * @param email - Customer email address.
   * @param password - Customer password.
   */
  async login(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  /**
   * Checks whether the login page is displayed.
   * @returns True when the Account Login heading is visible.
   */
  async isLoginPageVisible(): Promise<boolean> {
    const [emailVisible, passwordVisible] = await Promise.all([
      this.emailInput.isVisible(),
      this.passwordInput.isVisible(),
    ]);
    return emailVisible && passwordVisible;
  }

  /**
   * Checks whether a login warning is displayed.
   * @returns True when an alert is visible.
   */
  async isWarningVisible(): Promise<boolean> {
    return this.warning.isVisible();
  }

  /**
   * Reads the login warning text.
   * @returns Warning text.
   */
  async getWarningMessage(): Promise<string> {
    return (await this.warning.innerText()).trim();
  }

  /**
   * Checks whether the login form currently has native validation errors.
   * @returns True when either field is invalid.
   */
  async hasNativeValidationError(): Promise<boolean> {
    const emailInvalid = await this.emailInput.evaluate(
      (element: HTMLInputElement) => !element.validity.valid,
    );
    const passwordInvalid = await this.passwordInput.evaluate(
      (element: HTMLInputElement) => !element.validity.valid,
    );
    return emailInvalid || passwordInvalid;
  }
}
