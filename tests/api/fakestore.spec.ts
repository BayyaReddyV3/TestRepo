import Ajv from 'ajv';
import dotenv from 'dotenv';
import path from 'node:path';
import { test, expect, APIResponse } from '@playwright/test';
import { Routes } from '../../api/endpoints/routes';
import { DataProvider } from '../../utils/DataReader';
import { RandomDataUtil } from '../../utils/dataGenerator';

dotenv.config();

const dotenvValues = dotenv.config({ processEnv: {} }).parsed ?? {};

interface Product {
  id: number;
  title: string;
  price: number;
  description: string;
  category: string;
  image: string;
  rating?: {
    rate: number;
    count: number;
  };
}

interface User {
  id: number;
  email: string;
  username: string;
  name: {
    firstname: string;
    lastname: string;
  };
  address: {
    geolocation: {
      lat: string;
      long: string;
    };
    city: string;
    street: string;
    number: number;
    zipcode: string;
  };
  phone: string;
}

interface CartProduct {
  productId: number;
  quantity: number;
}

interface Cart {
  id: number;
  userId: number;
  date: string;
  products: CartProduct[];
}

const BASE_URL = process.env.API_BASE_URL || Routes.BASE_URL;
const PRODUCT_ID = Number(process.env.PRODUCT_ID ?? 1);
const USER_ID = Number(process.env.USER_ID ?? 1);
const CART_ID = Number(process.env.CART_ID ?? 1);
const LIMIT = Number(process.env.LIMIT ?? 3);
const START_DATE = process.env.START_DATE ?? '2019-12-10';
const END_DATE = process.env.END_DATE ?? '2020-10-10';
const LOGIN_USERNAME = dotenvValues.FAKESTORE_USERNAME ?? dotenvValues.USERNAME;
const LOGIN_PASSWORD = dotenvValues.FAKESTORE_PASSWORD ?? dotenvValues.PASSWORD;
const NO_MATCH_ERROR = 'username or password is incorrect';

if (!LOGIN_USERNAME || !LOGIN_PASSWORD) {
  throw new Error('FakeStore login credentials must be configured in .env.');
}

const ajv = new Ajv({ allErrors: true });
const productSchema = DataProvider.readJson(
  path.resolve(process.cwd(), 'api/schemas/product_api_schema.json'),
);
const userSchema = DataProvider.readJson(
  path.resolve(process.cwd(), 'api/schemas/user_api_schema.json'),
);
const cartSchema = DataProvider.readJson(
  path.resolve(process.cwd(), 'api/schemas/cart_api_schema.json'),
);

function url(route: string): string {
  return `${BASE_URL}${route}`;
}

function expectProductFields(product: Product, description: string): void {
  expect(typeof product.id, `${description}: id should be numeric`).toBe('number');
  expect(typeof product.title, `${description}: title should be a string`).toBe('string');
  expect(typeof product.price, `${description}: price should be numeric`).toBe('number');
  expect(typeof product.category, `${description}: category should be a string`).toBe('string');
  expect(typeof product.image, `${description}: image should be a string`).toBe('string');
}

function expectSortedIds(ids: number[], order: 'asc' | 'desc', description: string): void {
  const sortedIds = [...ids].sort((first, second) =>
    order === 'asc' ? first - second : second - first,
  );
  expect(ids, `${description}: IDs should be in ${order}ending order`).toEqual(sortedIds);
}

async function expectSuccessfulDelete(response: APIResponse, description: string): Promise<void> {
  expect(response.status(), `${description}: delete should return HTTP 200`).toBe(200);
  const body = (await response.text()).trim();

  if (body.length > 0) {
    const responseBody: unknown = JSON.parse(body);
    const isDeletedResource =
      typeof responseBody === 'object'
      && responseBody !== null
      && !Array.isArray(responseBody)
      && 'id' in responseBody
      && typeof responseBody.id === 'number';

    expect(
      responseBody === null || isDeletedResource,
      `${description}: response should be null or contain a resource ID`,
    ).toBeTruthy();
  }
}

test.describe('FakeStore API Tests', () => {
  // ---------------------------------------------------------
  // Configuration
  // ---------------------------------------------------------

  // ---------------------------------------------------------
  // Authentication
  // ---------------------------------------------------------

  test('POST - Successful login returns a token @master @sanity @api', async ({ request }) => {
    const response = await request.post(url(Routes.AUTH_LOGIN), {
      data: { username: LOGIN_USERNAME, password: LOGIN_PASSWORD },
    });

    expect(response.status(), 'Valid credentials should return HTTP 201').toBe(201);
    const body = await response.json();

    expect(typeof body.token, 'The login response should contain a token string').toBe('string');
    expect(body.token.length, 'The authentication token should not be empty').toBeGreaterThan(0);
  });

  test('POST - Invalid login returns the expected error @master @regression @api', async ({
    request,
  }) => {
    const credentials = RandomDataUtil.generateInvalidLoginPayload();
    const response = await request.post(url(Routes.AUTH_LOGIN), { data: credentials });

    expect(response.status(), 'Invalid credentials should return HTTP 401').toBe(401);
    expect((await response.text()).trim(), 'The API should explain why authentication failed')
      .toBe(NO_MATCH_ERROR);
  });

  // ---------------------------------------------------------
  // Products - GET
  // ---------------------------------------------------------

  test('GET - All products @master @sanity @api', async ({ request }) => {
    const response = await request.get(url(Routes.GET_ALL_PRODUCTS));

    expect(response.status(), 'The products endpoint should return HTTP 200').toBe(200);
    const products = (await response.json()) as Product[];

    expect(Array.isArray(products), 'The products response should be an array').toBeTruthy();
    expect(products.length, 'At least one product should be returned').toBeGreaterThan(0);
    products.forEach((product, index) => {
      expectProductFields(product, `Product at index ${index}`);
    });
  });

  test('GET - Product by ID @master @sanity @api', async ({ request }) => {
    const route = Routes.GET_PRODUCT_BY_ID.replace('{id}', String(PRODUCT_ID));
    const response = await request.get(url(route));

    expect(response.status(), 'The product lookup should return HTTP 200').toBe(200);
    const product = (await response.json()) as Product;

    expect(product.id, 'The returned product ID should match the requested ID').toBe(PRODUCT_ID);
    expectProductFields(product, 'Requested product');
  });

  test('GET - Products with limit @master @sanity @api', async ({ request }) => {
    const route = Routes.GET_PRODUCTS_WITH_LIMIT.replace('{limit}', String(LIMIT));
    const response = await request.get(url(route));

    expect(response.status(), 'The limited products request should return HTTP 200').toBe(200);
    const products = (await response.json()) as Product[];

    expect(Array.isArray(products), 'The limited products response should be an array').toBeTruthy();
    expect(products.length, 'The response should contain the requested number of products')
      .toBe(LIMIT);
  });

  test('GET - Products sorted ascending @master @regression @api', async ({ request }) => {
    const route = Routes.GET_PRODUCTS_SORTED.replace('{order}', 'asc');
    const response = await request.get(url(route));

    expect(response.status(), 'The ascending products request should return HTTP 200').toBe(200);
    const products = (await response.json()) as Product[];

    expectSortedIds(products.map((product) => product.id), 'asc', 'Product list');
  });

  test('GET - Products sorted descending @master @regression @api', async ({ request }) => {
    const route = Routes.GET_PRODUCTS_SORTED.replace('{order}', 'desc');
    const response = await request.get(url(route));

    expect(response.status(), 'The descending products request should return HTTP 200').toBe(200);
    const products = (await response.json()) as Product[];

    expectSortedIds(products.map((product) => product.id), 'desc', 'Product list');
  });

  test('GET - All product categories @master @sanity @api', async ({ request }) => {
    const response = await request.get(url(Routes.GET_ALL_CATEGORIES));

    expect(response.status(), 'The categories endpoint should return HTTP 200').toBe(200);
    const categories = (await response.json()) as string[];

    expect(Array.isArray(categories), 'The categories response should be an array').toBeTruthy();
    expect(categories.length, 'At least one category should be returned').toBeGreaterThan(0);
  });

  test('GET - Products by category @master @sanity @api', async ({ request }) => {
    const category = 'electronics';
    const route = Routes.GET_PRODUCTS_BY_CATEGORY.replace(
      '{category}',
      encodeURIComponent(category),
    );
    const response = await request.get(url(route));

    expect(response.status(), 'The category lookup should return HTTP 200').toBe(200);
    const products = (await response.json()) as Product[];

    expect(Array.isArray(products), 'The category response should be an array').toBeTruthy();
    expect(products.length, 'The selected category should contain products').toBeGreaterThan(0);
    products.forEach((product) => {
      expect(product.category, 'Each result should belong to the requested category').toBe(category);
    });
  });

  // ---------------------------------------------------------
  // Products - POST / PUT / DELETE
  // ---------------------------------------------------------

  test('POST - Create product @master @regression @api', async ({ request }) => {
    const payload = RandomDataUtil.generateProductPayload();
    const response = await request.post(url(Routes.CREATE_PRODUCT), { data: payload });

    expect(response.status(), 'Product creation should return HTTP 201').toBe(201);
    const created = (await response.json()) as Product;

    expect(typeof created.id, 'The create response should contain a numeric product ID')
      .toBe('number');
    expect(created).toMatchObject(payload);

    const deleteRoute = Routes.DELETE_PRODUCT.replace('{id}', String(created.id));
    const cleanupResponse = await request.delete(url(deleteRoute));
    await expectSuccessfulDelete(cleanupResponse, 'Created product cleanup');
  });

  test('PUT - Update product @master @regression @api', async ({ request }) => {
    const payload = RandomDataUtil.generateUpdatedProductPayload();
    const route = Routes.UPDATE_PRODUCT.replace('{id}', String(PRODUCT_ID));
    const response = await request.put(url(route), { data: payload });

    expect(response.status(), 'Product update should return HTTP 200').toBe(200);
    const updated = (await response.json()) as Product;

    expect(updated.id, 'The update response should retain the requested product ID')
      .toBe(PRODUCT_ID);
    expect(updated).toMatchObject(payload);
  });

  test('DELETE - Product @master @regression @api', async ({ request }) => {
    const route = Routes.DELETE_PRODUCT.replace('{id}', String(PRODUCT_ID));
    const response = await request.delete(url(route));

    await expectSuccessfulDelete(response, 'Product');
  });

  // ---------------------------------------------------------
  // Users - GET
  // ---------------------------------------------------------

  test('GET - All users @master @sanity @api', async ({ request }) => {
    const response = await request.get(url(Routes.GET_ALL_USERS));

    expect(response.status(), 'The users endpoint should return HTTP 200').toBe(200);
    const users = (await response.json()) as User[];

    expect(Array.isArray(users), 'The users response should be an array').toBeTruthy();
    expect(users.length, 'At least one user should be returned').toBeGreaterThan(0);
    users.forEach((user) => {
      expect(typeof user.id, 'Each user should have a numeric ID').toBe('number');
      expect(typeof user.username, 'Each user should have a username').toBe('string');
    });
  });

  test('GET - User by ID @master @sanity @api', async ({ request }) => {
    const route = Routes.GET_USER_BY_ID.replace('{id}', String(USER_ID));
    const response = await request.get(url(route));

    expect(response.status(), 'The user lookup should return HTTP 200').toBe(200);
    const user = (await response.json()) as User;

    expect(user.id, 'The returned user ID should match the requested ID').toBe(USER_ID);
    expect(typeof user.username, 'The requested user should have a username').toBe('string');
    expect(typeof user.email, 'The requested user should have an email').toBe('string');
  });

  test('GET - Users with limit @master @sanity @api', async ({ request }) => {
    const route = Routes.GET_USERS_WITH_LIMIT.replace('{limit}', String(LIMIT));
    const response = await request.get(url(route));

    expect(response.status(), 'The limited users request should return HTTP 200').toBe(200);
    const users = (await response.json()) as User[];

    expect(Array.isArray(users), 'The limited users response should be an array').toBeTruthy();
    expect(users.length, 'The response should contain the requested number of users').toBe(LIMIT);
  });

  test('GET - Users sorted ascending @master @regression @api', async ({ request }) => {
    const route = Routes.GET_USERS_SORTED.replace('{order}', 'asc');
    const response = await request.get(url(route));

    expect(response.status(), 'The ascending users request should return HTTP 200').toBe(200);
    const users = (await response.json()) as User[];

    expectSortedIds(users.map((user) => user.id), 'asc', 'User list');
  });

  test('GET - Users sorted descending @master @regression @api', async ({ request }) => {
    const route = Routes.GET_USERS_SORTED.replace('{order}', 'desc');
    const response = await request.get(url(route));

    expect(response.status(), 'The descending users request should return HTTP 200').toBe(200);
    const users = (await response.json()) as User[];

    expectSortedIds(users.map((user) => user.id), 'desc', 'User list');
  });

  // ---------------------------------------------------------
  // Users - POST / PUT / DELETE
  // ---------------------------------------------------------

  test('POST - Create user @master @regression @api', async ({ request }) => {
    const payload = RandomDataUtil.generateUserPayload();
    const response = await request.post(url(Routes.CREATE_USER), { data: payload });

    expect(response.status(), 'User creation should return HTTP 201').toBe(201);
    const created = (await response.json()) as { id: number };

    expect(typeof created.id, 'The user create response should contain a numeric ID')
      .toBe('number');
    expect(created.id, 'The generated user ID should be positive').toBeGreaterThan(0);

    const deleteRoute = Routes.DELETE_USER.replace('{id}', String(created.id));
    const cleanupResponse = await request.delete(url(deleteRoute));
    await expectSuccessfulDelete(cleanupResponse, 'Created user cleanup');
  });

  test('PUT - Update user @master @regression @api', async ({ request }) => {
    const payload = RandomDataUtil.generateUserUpdatePayload();
    const route = Routes.UPDATE_USER.replace('{id}', String(USER_ID));
    const response = await request.put(url(route), { data: payload });

    expect(response.status(), 'User update should return HTTP 200').toBe(200);
    const updated = (await response.json()) as Omit<User, 'id'>;

    expect(updated).toMatchObject(payload);
  });

  test('DELETE - User @master @regression @api', async ({ request }) => {
    const route = Routes.DELETE_USER.replace('{id}', String(USER_ID));
    const response = await request.delete(url(route));

    await expectSuccessfulDelete(response, 'User');
  });

  // ---------------------------------------------------------
  // Carts - GET
  // ---------------------------------------------------------

  test('GET - All carts @master @sanity @api', async ({ request }) => {
    const response = await request.get(url(Routes.GET_ALL_CARTS));

    expect(response.status(), 'The carts endpoint should return HTTP 200').toBe(200);
    const carts = (await response.json()) as Cart[];

    expect(Array.isArray(carts), 'The carts response should be an array').toBeTruthy();
    expect(carts.length, 'At least one cart should be returned').toBeGreaterThan(0);
    carts.forEach((cart) => {
      expect(typeof cart.id, 'Each cart should have a numeric ID').toBe('number');
      expect(typeof cart.userId, 'Each cart should have a numeric user ID').toBe('number');
      expect(Array.isArray(cart.products), 'Each cart should contain a products array').toBeTruthy();
    });
  });

  test('GET - Cart by ID @master @sanity @api', async ({ request }) => {
    const route = Routes.GET_CART_BY_ID.replace('{id}', String(CART_ID));
    const response = await request.get(url(route));

    expect(response.status(), 'The cart lookup should return HTTP 200').toBe(200);
    const cart = (await response.json()) as Cart;

    expect(cart.id, 'The returned cart ID should match the requested ID').toBe(CART_ID);
    expect(typeof cart.userId, 'The cart should contain a numeric user ID').toBe('number');
    expect(Array.isArray(cart.products), 'The cart should contain a products array').toBeTruthy();
  });

  test('GET - Carts by date range @master @sanity @api', async ({ request }) => {
    const route = Routes.GET_CARTS_BY_DATE_RANGE
      .replace('{startdate}', encodeURIComponent(START_DATE))
      .replace('{enddate}', encodeURIComponent(END_DATE));
    const response = await request.get(url(route));

    expect(response.status(), 'The date-filtered carts request should return HTTP 200').toBe(200);
    const carts = (await response.json()) as Cart[];
    const start = Date.parse(START_DATE);
    const end = Date.parse(END_DATE);

    expect(Array.isArray(carts), 'The date-filtered carts response should be an array').toBeTruthy();
    expect(Number.isNaN(start), 'The configured start date should be valid').toBeFalsy();
    expect(Number.isNaN(end), 'The configured end date should be valid').toBeFalsy();
    carts.forEach((cart) => {
      const cartDate = Date.parse(cart.date);
      expect(Number.isNaN(cartDate), 'Each cart should contain a valid date').toBeFalsy();
      expect(cartDate, 'Cart date should not precede the requested start date').toBeGreaterThanOrEqual(start);
      expect(cartDate, 'Cart date should not exceed the requested end date').toBeLessThanOrEqual(end);
    });
  });

  test('GET - Carts for a user @master @sanity @api', async ({ request }) => {
    const route = Routes.GET_USER_CART.replace('{userId}', String(USER_ID));
    const response = await request.get(url(route));

    expect(response.status(), 'The user cart lookup should return HTTP 200').toBe(200);
    const carts = (await response.json()) as Cart[];

    expect(Array.isArray(carts), 'The user cart response should be an array').toBeTruthy();
    carts.forEach((cart) => {
      expect(cart.userId, 'Each returned cart should belong to the requested user').toBe(USER_ID);
    });
  });

  test('GET - Carts with limit @master @sanity @api', async ({ request }) => {
    const route = Routes.GET_CARTS_WITH_LIMIT.replace('{limit}', String(LIMIT));
    const response = await request.get(url(route));

    expect(response.status(), 'The limited carts request should return HTTP 200').toBe(200);
    const carts = (await response.json()) as Cart[];

    expect(Array.isArray(carts), 'The limited carts response should be an array').toBeTruthy();
    expect(carts.length, 'The response should contain the requested number of carts').toBe(LIMIT);
  });

  test('GET - Carts sorted ascending @master @regression @api', async ({ request }) => {
    const route = Routes.GET_CARTS_SORTED.replace('{order}', 'asc');
    const response = await request.get(url(route));

    expect(response.status(), 'The ascending carts request should return HTTP 200').toBe(200);
    const carts = (await response.json()) as Cart[];

    expectSortedIds(carts.map((cart) => cart.id), 'asc', 'Cart list');
  });

  test('GET - Carts sorted descending @master @regression @api', async ({ request }) => {
    const route = Routes.GET_CARTS_SORTED.replace('{order}', 'desc');
    const response = await request.get(url(route));

    expect(response.status(), 'The descending carts request should return HTTP 200').toBe(200);
    const carts = (await response.json()) as Cart[];

    expectSortedIds(carts.map((cart) => cart.id), 'desc', 'Cart list');
  });

  // ---------------------------------------------------------
  // Carts - POST / PUT / DELETE
  // ---------------------------------------------------------

  test('POST - Create cart @master @regression @api', async ({ request }) => {
    const payload = RandomDataUtil.generateCartPayload(USER_ID);
    const response = await request.post(url(Routes.CREATE_CART), { data: payload });

    expect(response.status(), 'Cart creation should return HTTP 201').toBe(201);
    const created = (await response.json()) as Cart;

    expect(typeof created.id, 'The create response should contain a numeric cart ID').toBe('number');
    expect(created.userId, 'The new cart should use the submitted user ID').toBe(payload.userId);
    expect(created.products, 'The new cart should contain the submitted products')
      .toEqual(payload.products);

    const deleteRoute = Routes.DELETE_CART.replace('{id}', String(created.id));
    const cleanupResponse = await request.delete(url(deleteRoute));
    await expectSuccessfulDelete(cleanupResponse, 'Created cart cleanup');
  });

  test('PUT - Update cart @master @regression @api', async ({ request }) => {
    const payload = RandomDataUtil.generateUpdatedCartPayload(USER_ID);
    const route = Routes.UPDATE_CART.replace('{id}', String(CART_ID));
    const response = await request.put(url(route), { data: payload });

    expect(response.status(), 'Cart update should return HTTP 200').toBe(200);
    const updated = (await response.json()) as Cart;

    expect(updated.id, 'The update response should retain the requested cart ID').toBe(CART_ID);
    expect(updated.userId, 'The cart should retain the submitted user ID').toBe(payload.userId);
    expect(updated.products, 'The cart response should reflect the submitted product quantities')
      .toEqual(payload.products);
  });

  test('DELETE - Cart @master @regression @api', async ({ request }) => {
    const route = Routes.DELETE_CART.replace('{id}', String(CART_ID));
    const response = await request.delete(url(route));

    await expectSuccessfulDelete(response, 'Cart');
  });

  // ---------------------------------------------------------
  // JSON Schema Validation
  // ---------------------------------------------------------

  test('GET - Product response matches schema @master @regression @api', async ({ request }) => {
    const route = Routes.GET_PRODUCT_BY_ID.replace('{id}', String(PRODUCT_ID));
    const response = await request.get(url(route));

    expect(response.status(), 'The product schema request should return HTTP 200').toBe(200);
    const product = await response.json();
    const validate = ajv.compile(productSchema);
    const isValid = validate(product);

    expect(isValid, `Product schema validation failed: ${ajv.errorsText(validate.errors)}`)
      .toBeTruthy();
  });

  test('GET - User response matches schema @master @regression @api', async ({ request }) => {
    const route = Routes.GET_USER_BY_ID.replace('{id}', String(USER_ID));
    const response = await request.get(url(route));

    expect(response.status(), 'The user schema request should return HTTP 200').toBe(200);
    const user = await response.json();
    const validate = ajv.compile(userSchema);
    const isValid = validate(user);

    expect(isValid, `User schema validation failed: ${ajv.errorsText(validate.errors)}`)
      .toBeTruthy();
  });

  test('GET - Cart response matches schema @master @regression @api', async ({ request }) => {
    const route = Routes.GET_CART_BY_ID.replace('{id}', String(CART_ID));
    const response = await request.get(url(route));

    expect(response.status(), 'The cart schema request should return HTTP 200').toBe(200);
    const cart = await response.json();
    const validate = ajv.compile(cartSchema);
    const isValid = validate(cart);

    expect(isValid, `Cart schema validation failed: ${ajv.errorsText(validate.errors)}`)
      .toBeTruthy();
  });

  // ---------------------------------------------------------
  // End-to-End API Workflows
  // ---------------------------------------------------------

  test.describe.serial('Product CRUD Workflow', () => {
    test('Create, update, and delete the same product @master @regression @api', async ({
      request,
    }) => {
      const createPayload = RandomDataUtil.generateProductPayload();
      const createResponse = await request.post(url(Routes.CREATE_PRODUCT), {
        data: createPayload,
      });

      expect(createResponse.status(), 'Workflow product creation should return HTTP 201').toBe(201);
      const created = (await createResponse.json()) as Product;

      expect(typeof created.id, 'The workflow should receive a product ID').toBe('number');
      expect(created).toMatchObject(createPayload);

      const updatePayload = RandomDataUtil.generateUpdatedProductPayload();
      const updateRoute = Routes.UPDATE_PRODUCT.replace('{id}', String(created.id));
      const updateResponse = await request.put(url(updateRoute), { data: updatePayload });

      expect(updateResponse.status(), 'Workflow product update should return HTTP 200').toBe(200);
      const updated = (await updateResponse.json()) as Product;

      expect(updated.id, 'The workflow update should use the created product ID').toBe(created.id);
      expect(updated).toMatchObject(updatePayload);

      const deleteRoute = Routes.DELETE_PRODUCT.replace('{id}', String(created.id));
      const deleteResponse = await request.delete(url(deleteRoute));
      await expectSuccessfulDelete(deleteResponse, 'Workflow product');
    });
  });

  test.describe.serial('User CRUD Workflow', () => {
    test('Create, update, and delete the same user @master @regression @api', async ({
      request,
    }) => {
      const createPayload = RandomDataUtil.generateUserPayload();
      const createResponse = await request.post(url(Routes.CREATE_USER), {
        data: createPayload,
      });

      expect(createResponse.status(), 'Workflow user creation should return HTTP 201').toBe(201);
      const created = (await createResponse.json()) as { id: number };

      expect(typeof created.id, 'The workflow should receive a user ID').toBe('number');
      expect(created.id, 'The generated user ID should be positive').toBeGreaterThan(0);

      const updatePayload = RandomDataUtil.generateUserUpdatePayload();
      const updateRoute = Routes.UPDATE_USER.replace('{id}', String(created.id));
      const updateResponse = await request.put(url(updateRoute), { data: updatePayload });

      expect(updateResponse.status(), 'Workflow user update should return HTTP 200').toBe(200);
      const updated = await updateResponse.json();

      expect(updated, 'The workflow update should return the requested user data')
        .toMatchObject(updatePayload);

      const deleteRoute = Routes.DELETE_USER.replace('{id}', String(created.id));
      const deleteResponse = await request.delete(url(deleteRoute));
      await expectSuccessfulDelete(deleteResponse, 'Workflow user');
    });
  });

  test.describe.serial('Cart CRUD Workflow', () => {
    test('Create, update, and delete the same cart @master @regression @api', async ({
      request,
    }) => {
      const createPayload = RandomDataUtil.generateCartPayload(USER_ID);
      const createResponse = await request.post(url(Routes.CREATE_CART), {
        data: createPayload,
      });

      expect(createResponse.status(), 'Workflow cart creation should return HTTP 201').toBe(201);
      const created = (await createResponse.json()) as Cart;

      expect(typeof created.id, 'The workflow should receive a cart ID').toBe('number');
      expect(created.userId, 'The created cart should contain the submitted user ID')
        .toBe(createPayload.userId);
      expect(created.products, 'The created cart should contain the submitted products')
        .toEqual(createPayload.products);

      const updatePayload = RandomDataUtil.generateUpdatedCartPayload(USER_ID);
      const currentQuantity = createPayload.products[0].quantity;
      updatePayload.products[0].quantity = currentQuantity + 1;
      const updateRoute = Routes.UPDATE_CART.replace('{id}', String(created.id));
      const updateResponse = await request.put(url(updateRoute), { data: updatePayload });

      expect(updateResponse.status(), 'Workflow cart update should return HTTP 200').toBe(200);
      const updated = (await updateResponse.json()) as Cart;

      expect(updated.id, 'The workflow update should use the created cart ID').toBe(created.id);
      expect(updated.userId, 'The cart should retain its submitted user ID').toBe(USER_ID);
      expect(updated.products[0].quantity, 'The first product quantity should be updated')
        .toBe(currentQuantity + 1);

      const deleteRoute = Routes.DELETE_CART.replace('{id}', String(created.id));
      const deleteResponse = await request.delete(url(deleteRoute));
      await expectSuccessfulDelete(deleteResponse, 'Workflow cart');
    });
  });
});
