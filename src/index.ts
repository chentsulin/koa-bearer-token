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

const getCookie = (serializedCookies: string, key: string) =>
  parseCookie(serializedCookies)[key] ?? false;

type Empty = '' | 0 | false | null | undefined;

const emptyValues: readonly unknown[] = ['', 0, false, null, undefined];

// An empty value counts as no token at all, and not as an invalid one.
const isEmpty = (value: unknown): value is Empty => emptyValues.includes(value);

// `cookieParser.signedCookie` returns a value without the `s:` prefix unchanged,
// so an unsigned cookie has to be rejected before calling it.
const getSignedValue = (value: string, secret: string | string[]) =>
  value.startsWith('s:') && cookieParser.signedCookie(value, secret);

export function bearerToken<
  StateT = Koa.DefaultState,
  ContextT = Koa.DefaultContext,
>(opts: Options = {}): Koa.Middleware<StateT, ContextT> {
  const queryKey = opts.queryKey ?? 'access_token';
  const bodyKey = opts.bodyKey ?? 'access_token';
  const headerKey = opts.headerKey ?? 'Bearer';
  const reqKey = opts.reqKey ?? 'token';
  const { cookie } = opts;
  const cookieKey =
    isEmpty(cookie) || isEmpty(cookie.key) ? 'access_token' : cookie.key;

  if (!isEmpty(cookie) && !isEmpty(cookie.signed) && isEmpty(cookie.secret)) {
    throw new Error(
      '[koa-bearer-token]: You must provide a secret token to cookie attribute, or disable signed property',
    );
  }

  return (ctx, next) => {
    const { body, header, query } = ctx.request;

    let count = 0;
    let token;

    if (!isEmpty(query[queryKey])) {
      token = query[queryKey];
      count += 1;
    }

    if (isRecord(body) && !isEmpty(body[bodyKey])) {
      token = body[bodyKey];
      count += 1;
    }

    if (header.authorization) {
      const parts = header.authorization.split(' ');
      if (parts.length === 2 && parts[0] === headerKey) {
        [, token] = parts;
        count += 1;
      }
    }

    // cookie
    if (!isEmpty(cookie) && header.cookie) {
      const plainCookie = getCookie(header.cookie, cookieKey); // seeks the key
      if (!isEmpty(plainCookie)) {
        const cookieToken = isEmpty(cookie.signed)
          ? plainCookie
          : getSignedValue(plainCookie, cookie.secret ?? []);

        if (!isEmpty(cookieToken)) {
          token = cookieToken;
          count += 1;
        }
      }
    }

    // RFC6750 states the access_token MUST NOT be provided
    // in more than one place in a single request.
    if (count > 1) {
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
