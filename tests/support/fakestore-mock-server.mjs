import { createServer } from 'node:http';
import dotenv from 'dotenv';

const env = dotenv.config({ processEnv: {} }).parsed ?? {};
const username = env.FAKESTORE_USERNAME ?? env.USERNAME ?? 'mor_2314';
const password = env.FAKESTORE_PASSWORD ?? env.PASSWORD ?? '83r5^_';
const port = Number(process.env.MOCK_API_PORT ?? 3000);

const products = [
  {
    id: 1,
    title: 'Mock product one',
    price: 10,
    description: 'First mock product',
    category: 'men\'s clothing',
    image: 'https://example.test/product-1.png',
    rating: { rate: 4, count: 10 },
  },
  {
    id: 2,
    title: 'Mock product two',
    price: 20,
    description: 'Second mock product',
    category: 'electronics',
    image: 'https://example.test/product-2.png',
    rating: { rate: 4.5, count: 12 },
  },
  {
    id: 3,
    title: 'Mock product three',
    price: 30,
    description: 'Third mock product',
    category: 'jewelery',
    image: 'https://example.test/product-3.png',
    rating: { rate: 3.5, count: 8 },
  },
];

const users = [
  {
    id: 1,
    email: 'mor_2314@example.com',
    username: 'mor_2314',
    password: '83r5^_',
    name: { firstname: 'Morgan', lastname: 'Smith' },
    address: {
      geolocation: { lat: '-37.3159', long: '81.1496' },
      city: 'Mock City',
      street: 'Mock Street',
      number: 1,
      zipcode: '12345',
    },
    phone: '555-0101',
    __v: 0,
  },
  {
    id: 2,
    email: 'user2@example.com',
    username: 'mock_user_2',
    password: 'mock-password',
    name: { firstname: 'Taylor', lastname: 'Jones' },
    address: {
      geolocation: { lat: '40.7128', long: '-74.0060' },
      city: 'Sample City',
      street: 'Sample Street',
      number: 2,
      zipcode: '23456',
    },
    phone: '555-0102',
    __v: 0,
  },
  {
    id: 3,
    email: 'user3@example.com',
    username: 'mock_user_3',
    password: 'mock-password',
    name: { firstname: 'Jamie', lastname: 'Brown' },
    address: {
      geolocation: { lat: '34.0522', long: '-118.2437' },
      city: 'Example City',
      street: 'Example Street',
      number: 3,
      zipcode: '34567',
    },
    phone: '555-0103',
    __v: 0,
  },
];

const carts = [
  {
    id: 1,
    userId: 1,
    date: '2020-01-01',
    products: [{ productId: 1, quantity: 2 }],
    __v: 0,
  },
  {
    id: 2,
    userId: 2,
    date: '2020-06-15',
    products: [{ productId: 2, quantity: 1 }],
    __v: 0,
  },
  {
    id: 3,
    userId: 1,
    date: '2020-10-10',
    products: [{ productId: 3, quantity: 3 }],
    __v: 0,
  },
];

const collections = { products, users, carts };
const resourceNames = new Map([
  ['/products', 'products'],
  ['/users', 'users'],
  ['/carts', 'carts'],
]);

function sendJson(response, status, value) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
    });
    request.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
    request.on('error', reject);
  });
}

function listItems(items, searchParams) {
  let result = [...items];
  const limitValue = searchParams.get('limit');
  const limit = limitValue === null ? Number.NaN : Number(limitValue);
  const sort = searchParams.get('sort');

  if (sort === 'asc' || sort === 'desc') {
    result.sort((first, second) =>
      sort === 'asc' ? first.id - second.id : second.id - first.id,
    );
  }

  if (Number.isInteger(limit) && limit >= 0) {
    result = result.slice(0, limit);
  }

  return result;
}

async function handleRequest(request, response) {
  const requestUrl = new URL(request.url, 'http://127.0.0.1');
  const { pathname, searchParams } = requestUrl;
  const method = request.method ?? 'GET';

  if (method === 'GET' && pathname === '/health') {
    sendJson(response, 200, { status: 'ok' });
    return;
  }

  if (method === 'POST' && pathname === '/auth/login') {
    const body = await readJson(request);
    if (body.username === username && body.password === password) {
      sendJson(response, 201, { token: 'mock-auth-token' });
    } else {
      response.writeHead(401, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('username or password is incorrect');
    }
    return;
  }

  if (method === 'GET' && pathname === '/products/categories') {
    sendJson(response, 200, [...new Set(products.map((product) => product.category))]);
    return;
  }

  const categoryMatch = pathname.match(/^\/products\/category\/([^/]+)$/);
  if (method === 'GET' && categoryMatch) {
    const category = decodeURIComponent(categoryMatch[1]);
    sendJson(
      response,
      200,
      products.filter((product) => product.category === category),
    );
    return;
  }

  const userCartMatch = pathname.match(/^\/carts\/user\/(\d+)$/);
  if (method === 'GET' && userCartMatch) {
    const userId = Number(userCartMatch[1]);
    sendJson(response, 200, carts.filter((cart) => cart.userId === userId));
    return;
  }

  if (method === 'GET' && pathname === '/carts') {
    const startDate = searchParams.get('startdate');
    const endDate = searchParams.get('enddate');
    if (startDate || endDate) {
      sendJson(
        response,
        200,
        carts.filter((cart) =>
          (!startDate || cart.date >= startDate) && (!endDate || cart.date <= endDate),
        ),
      );
      return;
    }
  }

  const collectionName = resourceNames.get(pathname);
  if (collectionName && method === 'GET') {
    sendJson(response, 200, listItems(collections[collectionName], searchParams));
    return;
  }

  const itemMatch = pathname.match(/^\/(products|users|carts)\/(\d+)$/);
  if (itemMatch) {
    const collection = collections[itemMatch[1]];
    const id = Number(itemMatch[2]);
    const existing = collection.find((item) => item.id === id);

    if (method === 'GET') {
      sendJson(response, existing ? 200 : 404, existing ?? {});
      return;
    }

    if (method === 'PUT') {
      const body = await readJson(request);
      const updated = { ...(existing ?? {}), ...body, id };
      if (existing) {
        Object.assign(existing, updated);
      } else {
        collection.push(updated);
      }
      sendJson(response, 200, updated);
      return;
    }

    if (method === 'DELETE') {
      sendJson(response, 200, existing ?? { id });
      return;
    }
  }

  if (collectionName && method === 'POST') {
    const body = await readJson(request);
    const collection = collections[collectionName];
    const id = Math.max(0, ...collection.map((item) => item.id)) + 1;
    const created = { ...body, id };
    collection.push(created);
    sendJson(response, 201, created);
    return;
  }

  sendJson(response, 404, { error: 'Route not found' });
}

const server = createServer((request, response) => {
  handleRequest(request, response).catch((error) => {
    console.error('Mock API request failed:', error);
    if (!response.headersSent) {
      sendJson(response, 500, { error: 'Mock API request failed' });
    } else {
      response.destroy(error);
    }
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`FakeStore mock API listening on http://127.0.0.1:${port}`);
});
