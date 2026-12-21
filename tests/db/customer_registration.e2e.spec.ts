import dotenv from 'dotenv';
import { ResultSetHeader } from 'mysql2';
import { test, expect } from '@playwright/test';
import { AdminCustomersPage } from '../../pages/AdminCustomersPage';
import { AdminLoginPage } from '../../pages/AdminLoginPage';
import { HomePage } from '../../pages/HomePage';
import { RegisterPage } from '../../pages/RegisterPage';
import { executeQuery } from '../../utils/dbClient';
import { RandomDataUtil } from '../../utils/dataGenerator';

dotenv.config();

const FRONTEND_URL = process.env.DB_E2E_FRONTEND_URL
  ?? 'http://localhost/opencart/upload/';
const ADMIN_URL = process.env.ADMIN_PORTAL_URL
  ?? 'http://localhost/opencart/upload/admin/index.php';

interface CustomerRow {
  firstname: string;
  lastname: string;
  email: string;
  status: number;
  date_added?: string | Date;
}

interface ColumnRow {
  Field: string;
}

test('Register customer and verify in Admin and MySQL @master @regression @db @web', async ({
  page,
}) => {
  const firstName = RandomDataUtil.getFirstName();
  const lastName = RandomDataUtil.getLastName();
  const email = `customer.${Date.now()}.${RandomDataUtil.getEmail()}`;
  const telephone = RandomDataUtil.getPhoneNumber();
  const password = RandomDataUtil.getPassword(12);
  const adminUsername = process.env.ADMIN_USERNAME;
  const adminPassword = process.env.ADMIN_PASSWORD;
  let registrationSucceeded = false;

  expect(adminUsername, 'ADMIN_USERNAME must be configured in .env').toBeTruthy();
  expect(adminPassword, 'ADMIN_PASSWORD must be configured in .env').toBeTruthy();

  try {
    await test.step('1) Register a unique customer through the frontend', async () => {
      await page.goto(FRONTEND_URL);
      const homePage = new HomePage(page);
      const registerPage: RegisterPage = await homePage.clickRegister();

      expect(await registerPage.isRegistrationPageVisible()).toBeTruthy();
      await registerPage.completeRegistration({
        firstName,
        lastName,
        email,
        telephone,
        password,
      });

      await expect.poll(() => registerPage.isRegistrationSuccessVisible())
        .toBeTruthy();
      registrationSucceeded = true;
    });

    await test.step('2) Find the new customer in the Admin Portal', async () => {
      await page.goto(ADMIN_URL);
      const adminLoginPage = new AdminLoginPage(page);
      await adminLoginPage.login(adminUsername!, adminPassword!);
      await expect.poll(() => adminLoginPage.isDashboardVisible())
        .toBeTruthy();

      const adminCustomersPage = new AdminCustomersPage(page);
      await adminCustomersPage.searchByEmail(email);

      await expect.poll(() => adminCustomersPage.isCustomerVisible(email))
        .toBeTruthy();
      const customerRow = await adminCustomersPage.getCustomerRowText(email);

      expect(customerRow, 'Admin record should contain the registered first name')
        .toContain(firstName);
      expect(customerRow, 'Admin record should contain the registered last name')
        .toContain(lastName);
      expect(customerRow, 'Admin record should contain the registered email')
        .toContain(email);
      expect(customerRow, 'A newly registered customer should be enabled')
        .toContain('Enabled');
    });

    await test.step('3) Verify the registered customer in MySQL', async () => {
      const columnResult = await executeQuery('SHOW COLUMNS FROM `oc_customer`');
      const columns = columnResult as ColumnRow[];
      const columnNames = columns.map((column) => column.Field);
      const requiredColumns = ['firstname', 'lastname', 'email', 'status'];

      requiredColumns.forEach((column) => {
        expect(columnNames, `oc_customer should contain the ${column} column`)
          .toContain(column);
      });

      const includesDateAdded = columnNames.includes('date_added');
      const selectedColumns = includesDateAdded
        ? 'firstname, lastname, email, status, date_added'
        : 'firstname, lastname, email, status';
      const rowsResult = await executeQuery(
        `SELECT ${selectedColumns} FROM \`oc_customer\` WHERE email = ?`,
        [email],
      );
      const customers = rowsResult as CustomerRow[];

      expect(customers.length, 'Exactly one matching customer should be stored in MySQL')
        .toBe(1);

      const customer = customers[0];
      expect(customer.firstname, 'Database first name should match the registered value')
        .toBe(firstName);
      expect(customer.lastname, 'Database last name should match the registered value')
        .toBe(lastName);
      expect(customer.email, 'Database email should match the registered value')
        .toBe(email);
      expect(Number(customer.status), 'New customer status should be enabled in MySQL')
        .toBe(1);

      if (includesDateAdded) {
        expect(customer.date_added, 'The available date_added value should be populated')
          .toBeTruthy();
      }
    });
  } finally {
    if (registrationSucceeded) {
      const cleanupResult = await executeQuery(
        'DELETE FROM `oc_customer` WHERE email = ?',
        [email],
      ) as ResultSetHeader;

      expect(cleanupResult.affectedRows, 'Cleanup should remove no more than this test customer')
        .toBeLessThanOrEqual(1);
    }
  }
});
