import type Koa from 'koa';
import { parseCookie } from 'cookie';
import cookieParser from 'cookie-parser';

declare module 'koa' {
  interface Request {
    token?: string;
  }
}

export type CookieOptions = (
  | {
      signed?: true;
      secret: string | string[];
    }
  | {
      signed?: false;
      secret?: string | string[];
    }
) & { key?: string };

export type Options = {
  queryKey?: string;
  bodyKey?: string;
  headerKey?: string;
  reqKey?: string;
  cookie?: CookieOptions | false;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

type Empty = '' | 0 | 0n | false | null | undefined;

const emptyValues: readonly unknown[] = [
  '',
  0,
  0n,
  Number.NaN,
  false,
  null,
  undefined,
];

// An empty value counts as no token at all, and not as an invalid one.
const isEmpty = (value: unknown): value is Empty => emptyValues.includes(value);

// `cookieParser.signedCookie` returns a value without the `s:` prefix unchanged,
// so an unsigned cookie has to be rejected before calling it.
const getSignedValue = (value: string, secret: string | string[]) =>
  value.startsWith('s:') && cookieParser.signedCookie(value, secret);

const getCookieToken = (
  serializedCookies: string | undefined,
  { key, secret = [], signed }: CookieOptions,
) => {
  const cookies = parseCookie(serializedCookies ?? '');
  const value = cookies[isEmpty(key) ? 'access_token' : key];

  return isEmpty(value) || isEmpty(signed)
    ? value
    : getSignedValue(value, secret);
};

// An empty token after the scheme still counts as one.
const getHeaderTokens = (authorization: string | undefined, scheme: string) => {
  const parts = authorization?.split(' ') ?? [];
  return parts.length === 2 && parts[0] === scheme ? parts.slice(1) : [];
};

export function bearerToken<
  StateT = Koa.DefaultState,
  ContextT = Koa.DefaultContext,
>(opts: Options = {}): Koa.Middleware<StateT, ContextT> {
  const queryKey = opts.queryKey ?? 'access_token';
  const bodyKey = opts.bodyKey ?? 'access_token';
  const headerKey = opts.headerKey ?? 'Bearer';
  const reqKey = opts.reqKey ?? 'token';
  const { cookie } = opts;

  if (!isEmpty(cookie) && !isEmpty(cookie.signed) && isEmpty(cookie.secret)) {
    throw new Error(
      '[koa-bearer-token]: You must provide a secret token to cookie attribute, or disable signed property',
    );
  }

  const getTokens = ({ body, header, query }: Koa.Request): unknown[] => [
    ...[
      query[queryKey],
      isRecord(body) ? body[bodyKey] : undefined,
      isEmpty(cookie) ? undefined : getCookieToken(header.cookie, cookie),
    ].filter((token) => !isEmpty(token)),
    ...getHeaderTokens(header.authorization, headerKey),
  ];

  return (ctx, next) => {
    const [token, ...others] = getTokens(ctx.request);

    // RFC6750 states the access_token MUST NOT be provided
    // in more than one place in a single request.
    if (others.length > 0) {
      ctx.throw(400, 'token_invalid', {
        message: `token MUST NOT be provided in more than one place`,
      });
      return;
    }

    // A repeated query parameter is an array, and a JSON body can hold any type.
    if (token !== undefined && typeof token !== 'string') {
      ctx.throw(400, 'token_invalid', {
        message: `token MUST be a string`,
      });
      return;
    }

    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore if `reqKey` isn't `token`, the users must do module augmentation on their own
    ctx.request[reqKey] = token;

    return next();
  };
}
