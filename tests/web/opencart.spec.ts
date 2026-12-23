import path from 'node:path';
import { test, expect } from '../../fixtures/pageFixtures';
import { AccountPage } from '../../pages/AccountPage';
import { LoginPage } from '../../pages/LoginPage';
import { LogoutPage } from '../../pages/LogoutPage';
import { RegisterPage } from '../../pages/RegisterPage';
import { DataProvider } from '../../utils/DataReader';
import { RandomDataUtil } from '../../utils/dataGenerator';
import { Helper } from '../../utils/helper';

interface LoginDataRow {
  testName: string;
  email: string;
  password: string;
  expected: 'success' | 'failure';
}

const loginDataPath = path.resolve(process.cwd(), 'testdata/opencart_logindata.json');
const loginRows: LoginDataRow[] = DataProvider.readJson(loginDataPath);
const noMatchWarning = 'Warning: No match for E-Mail Address and/or Password.';
const rateLimitWarning =
  'Warning: Your account has exceeded allowed number of login attempts.';

function createCustomer() {
  return {
    firstName: RandomDataUtil.getFirstName(),
    lastName: RandomDataUtil.getLastName(),
    email: `opencart.${Date.now()}.${RandomDataUtil.getEmail()}`,
    telephone: RandomDataUtil.getPhoneNumber(),
    password: RandomDataUtil.getPassword(12),
  };
}

test('Customer registration succeeds @master @sanity @regression @web', async ({
  homePage,
  registerPage,
  accountPage,
}) => {
  const customer = createCustomer();

  await test.step('1) Open and verify the registration page', async () => {
    const page = await homePage.clickRegister();
    expect(await page.isRegistrationPageVisible()).toBeTruthy();
  });

  await test.step('2) Submit valid customer details and accept the privacy policy', async () => {
    await registerPage.completeRegistration(customer);
  });

  await test.step('3) Verify account creation and authenticated account access', async () => {
    expect(await registerPage.isRegistrationSuccessVisible()).toBeTruthy();
    await registerPage.continue();
    await expect.poll(() => accountPage.isDashboardVisible()).toBeTruthy();
  });

  console.log('Customer registration completed successfully.');
});

test('Customer can log in with valid credentials @master @sanity @regression @web', async ({
  homePage,
  loginPage,
  accountPage,
}) => {
  const credentials = Helper.getLoginDetails();

  await test.step('1) Open and verify the login page', async () => {
    const page = await homePage.clickLogin();
    expect(await page.isLoginPageVisible()).toBeTruthy();
  });

  await test.step('2) Authenticate with configured customer credentials', async () => {
    await loginPage.login(credentials.email, credentials.password);
    await expect.poll(() => accountPage.isDashboardVisible()).toBeTruthy();
  });

  console.log('Valid customer login completed successfully.');
});
// new modifications done by BayyaReddy on 21/12/2026
test('Invalid customer login is rejected @master @sanity @regression @web', async ({
  homePage,
  loginPage,
}) => {
  const credentials = {
    email: `${RandomDataUtil.getUsername()}@example.test`,
    password: RandomDataUtil.getPassword(),
  };

  await test.step('1) Open the login page and submit invalid credentials', async () => {
    const page = await homePage.clickLogin();
    expect(await page.isLoginPageVisible()).toBeTruthy();
    await loginPage.login(credentials.email, credentials.password);
  });

  await test.step('2) Verify the expected authentication warning', async () => {
    await expect.poll(() => loginPage.isWarningVisible()).toBeTruthy();
    const warning = await loginPage.getWarningMessage();
    expect(
      warning.includes(noMatchWarning) || warning.includes(rateLimitWarning),
    ).toBeTruthy();
  });

  console.log('Invalid customer login was rejected as expected.');
});

test('Customer can log out @master @sanity @regression @web', async ({
  homePage,
  loginPage,
  accountPage,
  logoutPage,
}) => {
  const credentials = Helper.getLoginDetails();

  await test.step('1) Log in to the customer account', async () => {
    await homePage.clickLogin();
    await loginPage.login(credentials.email, credentials.password);
    await expect.poll(() => accountPage.isDashboardVisible()).toBeTruthy();
  });

  await test.step('2) Open logout and verify the confirmation page', async () => {
    const page = await homePage.clickLogout();
    expect(await page.isLogoutConfirmationVisible()).toBeTruthy();
  });

  await test.step('3) Continue to the home page and verify logged-out navigation', async () => {
    const page = await logoutPage.continue();
    expect(await page.isHomePageVisible()).toBeTruthy();
    expect(await page.isLogoutOptionVisible()).toBeFalsy();
  });

  console.log('Customer logout completed successfully.');
});

test('Product search returns the expected product @master @sanity @regression @web', async ({
  homePage,
  productPage,
}) => {
  const { productName } = Helper.getProductDetails();

  await test.step('1) Search the catalog for the configured product', async () => {
    await homePage.searchForProduct(productName);
  });

  await test.step('2) Verify that the matching product is listed', async () => {
    expect(await productPage.isProductListed(productName)).toBeTruthy();
  });

  console.log('Product search returned the expected product.');
});

test('Customer can add a product to the cart @master @sanity @regression @web', async ({
  homePage,
  productPage,
  cartPage,
}) => {
  const { productName, productQuantity } = Helper.getProductDetails();

  await test.step('1) Find the product and open its details', async () => {
    await homePage.searchForProduct(productName);
    expect(await productPage.isProductListed(productName)).toBeTruthy();
    await productPage.openProduct(productName);
    expect(await productPage.isProductDetailsVisible(productName)).toBeTruthy();
  });

  await test.step('2) Add the requested quantity to the cart', async () => {
    await productPage.addToCart(Number(productQuantity));
    await expect.poll(() => productPage.getAddToCartMessage()).toContain(
      `Success: You have added ${productName} to your shopping cart!`,
    );
  });

  await test.step('3) Verify the product and quantity in the cart', async () => {
    await homePage.openShoppingCart();
    expect(await cartPage.isProductInCart(productName)).toBeTruthy();
    expect(await cartPage.getProductQuantity(productName)).toBe(productQuantity);
  });

  console.log('Product was added to the cart with the expected quantity.');
});

test('End-to-end registration and shopping journey @master @regression @web', async ({
  homePage,
  registerPage,
  loginPage,
  accountPage,
  logoutPage,
  productPage,
  cartPage,
}) => {
  const customer = createCustomer();
  const { productName, productQuantity, totalPrice } = Helper.getProductDetails();

  await test.step('1) Register a new customer', async () => {
    await homePage.clickRegister();
    await registerPage.completeRegistration(customer);
    expect(await registerPage.isRegistrationSuccessVisible()).toBeTruthy();
  });

  await test.step('2) Log out and re-authenticate with the new customer', async () => {
    await registerPage.continue();
    await expect.poll(() => accountPage.isDashboardVisible()).toBeTruthy();
    await homePage.clickLogout();
    expect(await logoutPage.isLogoutConfirmationVisible()).toBeTruthy();
    await logoutPage.continue();
    await homePage.clickLogin();
    await loginPage.login(customer.email, customer.password);
    await expect.poll(() => accountPage.isDashboardVisible()).toBeTruthy();
  });

  await test.step('3) Search for the configured product and add it to the cart', async () => {
    await homePage.searchForProduct(productName);
    expect(await productPage.isProductListed(productName)).toBeTruthy();
    await productPage.openProduct(productName);
    expect(await productPage.isProductDetailsVisible(productName)).toBeTruthy();
    await productPage.addToCart(Number(productQuantity));
    await expect.poll(() => productPage.getAddToCartMessage()).toContain(
      `Success: You have added ${productName} to your shopping cart!`,
    );
  });

  await test.step('4) Verify product, quantity, and price in the cart', async () => {
    await homePage.openShoppingCart();
    await expect.poll(() => cartPage.isProductInCart(productName)).toBeTruthy();
    expect(await cartPage.getProductQuantity(productName)).toBe(productQuantity);
    expect(await cartPage.getProductRowText(productName)).toContain(totalPrice);
    expect(await cartPage.getTotalsText()).toContain(totalPrice);
  });

  console.log('End-to-end customer shopping journey completed successfully.');
});

for (const [index, row] of loginRows.entries()) {
  test(`${row.testName} data row ${index + 1} @master @regression @web @datadriven`, async ({
    homePage,
    loginPage,
    accountPage,
  }) => {
    await test.step('1) Open login and submit values from the data row', async () => {
      await homePage.clickLogin();
      const email = row.email.trim() ? row.email : '';
      const password = row.password.trim() ? row.password : '';
      await loginPage.login(email, password);
    });

    await test.step('2) Verify the result specified by the data row', async () => {
      if (row.expected === 'success') {
        await expect.poll(() => accountPage.isDashboardVisible()).toBeTruthy();
      } else {
        await expect.poll(async () => {
          if (await loginPage.isWarningVisible()) {
            return true;
          }
          return (
            (await loginPage.isLoginPageVisible())
            && (await loginPage.hasNativeValidationError())
          );
        }).toBeTruthy();

        if (await loginPage.isWarningVisible()) {
          const warning = await loginPage.getWarningMessage();
          expect(
            warning.includes(noMatchWarning) || warning.includes(rateLimitWarning),
          ).toBeTruthy();
        } else {
          expect(await loginPage.hasNativeValidationError()).toBeTruthy();
        }
      }
    });
  });
}
