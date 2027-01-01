import { expect, it } from 'vitest';
import Koa from 'koa';
import bodyParser from 'koa-bodyparser';
import request from 'supertest';
import cookie from 'cookie-signature';

import { bearerToken, type Options } from '..';

const token = '1234567890abcdefghijk';
const secret = 'SUPER_SECRET';

function setup(options: Options = {}) {
  const app = new Koa();

  app.use(bodyParser());
  app.use(bearerToken(options));

  return app;
}

it('token should be undefined when no token provided', async () => {
  const app = setup();

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback()).get('/');

  expect(requestToken).toBeUndefined();
});

it('finds a bearer token in post body under "access_token" and sets it to request.token', async () => {
  const app = setup();

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback()).post('/').send({ access_token: token });

  expect(requestToken).toBe(token);
});

it('finds a bearer token in query string under "access_token" and sets it to request.token', async () => {
  const app = setup();

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback()).get('/').query({ access_token: token });

  expect(requestToken).toBe(token);
});

it('finds a bearer token in headers under "authorization: bearer" and sets it to request.token', async () => {
  const app = setup();

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback())
    .get('/')
    .set('Authorization', `Bearer ${token}`);

  expect(requestToken).toBe(token);
});

it('finds a bearer token in post body under an arbitrary key and sets it to request.token', async () => {
  const app = setup({ bodyKey: 'test' });

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback()).post('/').send({ test: token });

  expect(requestToken).toBe(token);
});

it('finds a bearer token in query string under an arbitrary key and sets it to request.token', async () => {
  const app = setup({ queryKey: 'test' });

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback()).get('/').query({ test: token });

  expect(requestToken).toBe(token);
});

it('finds a bearer token in headers under "authorization: <anykey>" and sets it to request.token', async () => {
  const app = setup({ headerKey: 'test' });

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback()).get('/').set('Authorization', `test ${token}`);

  expect(requestToken).toBe(token);
});

it('finds a bearer token in header SIGNED cookies[<anykey>] and sets it to req.token', async () => {
  const app = setup({ cookie: { key: 'test', signed: true, secret } });

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  // simulate the res.cookie signed prefix 's:'
  const signedCookie = encodeURI(`s:${cookie.sign(token, secret)}`);

  await request(app.callback()).get('/').set('Cookie', `test=${signedCookie};`);

  expect(requestToken).toBe(token);
});

it('ignores a cookie without a signature when signed is true', async () => {
  const app = setup({ cookie: { key: 'test', signed: true, secret } });

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback()).get('/').set('Cookie', `test=${token};`);

  expect(requestToken).toBeUndefined();
});

it('ignores a cookie signed with another secret when signed is true', async () => {
  const app = setup({ cookie: { key: 'test', signed: true, secret } });

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  const signedCookie = encodeURI(`s:${cookie.sign(token, 'OTHER_SECRET')}`);

  await request(app.callback()).get('/').set('Cookie', `test=${signedCookie};`);

  expect(requestToken).toBeUndefined();
});

it('finds a bearer token in header NON SIGNED cookies[<anykey>] and sets it to request.token', async () => {
  const app = setup({ cookie: { key: 'test' } });

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback()).get('/').set('Cookie', `test=${token};`);

  expect(requestToken).toBe(token);
});

// for testing reqKey
declare module 'koa' {
  interface Request {
    test?: string;
  }
}

it('finds a bearer token and sets it to request[<anykey>]', async () => {
  const app = setup({ reqKey: 'test' });

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.test;
  });

  await request(app.callback()).post('/').send({ access_token: token });

  expect(requestToken).toBe(token);
});

it('aborts with 400 if token is provided in more than one location', async () => {
  const app = setup();

  const res = await request(app.callback())
    .post('/')
    .query({ access_token: 'query-token' })
    .send({ access_token: 'body-token' })
    .set('Authorization', `Bearer header-token`);

  expect(res.status).toBe(400);
});

it('aborts with 400 if token is repeated in query string', async () => {
  const app = setup();

  const res = await request(app.callback()).get(
    '/?access_token=first&access_token=second',
  );

  expect(res.status).toBe(400);
  expect(res.text).toBe('token MUST be a string');
});

it.each([
  ['a number', 123],
  ['a boolean', true],
  ['an array', [token]],
  ['an object', { token }],
])('aborts with 400 if token in post body is %s', async (_, value) => {
  const app = setup();

  const res = await request(app.callback())
    .post('/')
    .send({ access_token: value });

  expect(res.status).toBe(400);
  expect(res.text).toBe('token MUST be a string');
});

it.each([
  ['an empty string', ''],
  ['zero', 0],
  ['false', false],
  ['null', null],
])('ignores a token in post body that is %s', async (_, value) => {
  const app = setup();

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback())
    .post('/')
    .query({ access_token: token })
    .send({ access_token: value });

  expect(requestToken).toBe(token);
});

it.each([
  ['query string', '/?access_token=', {}],
  ['cookie', '/', { Cookie: 'access_token=' }],
])('ignores an empty token in %s', async (_, url, headers) => {
  const app = setup({ cookie: {} });

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback())
    .get(url)
    .set({ ...headers, Authorization: `Bearer ${token}` });

  expect(requestToken).toBe(token);
});

it.each(['Bearer', `Basic ${token}`, `Bearer ${token} more`])(
  'ignores the authorization header "%s"',
  async (authorization) => {
    const app = setup();

    let requestToken;
    app.use((ctx) => {
      requestToken = ctx.request.token;
    });

    await request(app.callback()).get('/').set('Authorization', authorization);

    expect(requestToken).toBeUndefined();
  },
);

it.each([
  ['no key', {}],
  ['an empty key', { key: '' }],
])('reads the cookie "access_token" with %s', async (_, options) => {
  const app = setup({ cookie: options });

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback()).get('/').set('Cookie', `access_token=${token}`);

  expect(requestToken).toBe(token);
});

it('does not read cookies by default', async () => {
  const app = setup();

  let requestToken;
  app.use((ctx) => {
    requestToken = ctx.request.token;
  });

  await request(app.callback()).get('/').set('Cookie', `access_token=${token}`);

  expect(requestToken).toBeUndefined();
});

it('aborts with 400 if token is provided in both a cookie and a header', async () => {
  const app = setup({ cookie: {} });

  const res = await request(app.callback())
    .get('/')
    .set('Cookie', `access_token=${token}`)
    .set('Authorization', `Bearer ${token}`);

  expect(res.status).toBe(400);
  expect(res.text).toBe('token MUST NOT be provided in more than one place');
});

it('throws when signed is true and the secret is empty', () => {
  expect(() => bearerToken({ cookie: { signed: true, secret: '' } })).toThrow(
    'You must provide a secret token',
  );
});

it.each([Number.NaN, 0n])(
  'ignores a token of %s that another middleware put in the body',
  async (value) => {
    const app = new Koa();
    app.use(async (ctx, next) => {
      ctx.request.body = { access_token: value };
      await next();
    });
    app.use(bearerToken());

    let requestToken;
    app.use((ctx) => {
      requestToken = ctx.request.token;
    });

    await request(app.callback()).get('/').query({ access_token: token });

    expect(requestToken).toBe(token);
  },
);

it('counts an empty token in the authorization header as a token', async () => {
  const app = new Koa();
  app.use(async (ctx, next) => {
    ctx.request.header.authorization = 'Bearer ';
    await next();
  });
  app.use(bearerToken());

  const res = await request(app.callback())
    .get('/')
    .query({ access_token: token });

  expect(res.status).toBe(400);
  expect(res.text).toBe('token MUST NOT be provided in more than one place');
});
