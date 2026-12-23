import { Locator, Page } from '@playwright/test';
import { CartPage } from './CartPage';
import { LoginPage } from './LoginPage';
import { LogoutPage } from './LogoutPage';
import { ProductPage } from './ProductPage';
import { RegisterPage } from './RegisterPage';

export class HomePage {
  private readonly page: Page;

  // Locators
  private readonly myAccountLink: Locator;
  private readonly registerLink: Locator;
  private readonly loginLink: Locator;
  private readonly logoutLink: Locator;
  private readonly searchInput: Locator;
  private readonly searchButton: Locator;
  private readonly shoppingCartLink: Locator;
  private readonly logo: Locator;

  constructor(page: Page) {
    this.page = page;

    // Initialize locators with CSS selectors
    this.myAccountLink = page.locator('#top-links a[title="My Account"]');
    this.registerLink = page.locator('#top-links').getByRole('link', { name: 'Register' });
    this.loginLink = page.locator('#top-links').getByRole('link', { name: 'Login' });
    this.logoutLink = page.locator('#top-links').getByRole('link', { name: 'Logout' });
    this.searchInput = page.locator('#search input[name="search"]');
    this.searchButton = page.locator('#search button');
    this.shoppingCartLink = page.locator('#top-links a[title="Shopping Cart"]');
    this.logo = page.locator('#logo a');
  }

  /**
   * Opens the My Account menu.
   */
  async openMyAccountMenu(): Promise<void> {
    await this.myAccountLink.click();
  }

  /**
   * Opens the registration page.
   * @returns Registration page object.
   */
  async clickRegister(): Promise<RegisterPage> {
    await this.openMyAccountMenu();
    await this.registerLink.click();
    await this.page.waitForURL((url) => url.searchParams.get('route') === 'account/register');
    await this.page.getByRole('heading', {
      name: 'Register Account',
      exact: true,
    }).waitFor({ state: 'visible' });
    return new RegisterPage(this.page);
  }

  /**
   * Opens the login page.
   * @returns Login page object.
   */
  async clickLogin(): Promise<LoginPage> {
    await this.openMyAccountMenu();
    await this.loginLink.click();
    await this.page.waitForURL((url) => url.searchParams.get('route') === 'account/login');
    await this.page.locator('#input-email').waitFor({ state: 'visible' });
    await this.page.locator('#input-password').waitFor({ state: 'visible' });
    return new LoginPage(this.page);
  }

  /**
   * Opens the logout confirmation page.
   * @returns Logout page object.
   */
  async clickLogout(): Promise<LogoutPage> {
    await this.openMyAccountMenu();
    await this.logoutLink.click();
    return new LogoutPage(this.page);
  }

  /**
   * Searches the product catalog.
   * @param productName - Product name to search for.
   * @returns Product page object.
   */
  async searchForProduct(productName: string): Promise<ProductPage> {
    await this.searchInput.fill(productName);
    await this.searchButton.click();
    await this.page.waitForURL((url) => url.searchParams.get('route') === 'product/search');
    await this.page.getByRole('heading', {
      name: `Search - ${productName}`,
      exact: true,
    }).waitFor({ state: 'visible' });
    return new ProductPage(this.page);
  }

  /**
   * Opens the shopping cart.
   * @returns Cart page object.
   */
  async openShoppingCart(): Promise<CartPage> {
    await this.shoppingCartLink.click();
    await this.page.waitForURL((url) => url.searchParams.get('route') === 'checkout/cart');
    await this.page.getByRole('heading', {
      name: /Shopping Cart/,
    }).waitFor({ state: 'visible' });
    return new CartPage(this.page);
  }

  /**
   * Checks whether the home page logo is visible.
   * @returns True when the logo is visible.
   */
  async isHomePageVisible(): Promise<boolean> {
    return this.logo.isVisible();
  }

  /**
   * Checks whether Logout is available from the account menu.
   * @returns True when Logout is visible.
   */
  async isLogoutOptionVisible(): Promise<boolean> {
    await this.openMyAccountMenu();
    return this.logoutLink.isVisible();
  }
}
