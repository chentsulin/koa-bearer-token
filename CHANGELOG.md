# 3.0.0 / 2026.12.31

- [breaking] require node `>= 22.12`
- [breaking] respond with 400 when the token is not a string, such as a repeated `access_token` in the query string, or a number or an object in a JSON body. Before this version `ctx.request.token` was set to that value
- [breaking] keep the double quotes around a cookie value: `access_token="abc"` now gives `"abc"` with the quotes, not `abc`. A signed cookie inside quotes is ignored
- [deps] upgrade `cookie` to v2

# 2.0.3 / 2026.12.31

- [security] ignore cookies without a signature when `cookie.signed` is `true`. Before this version they were accepted as the token, so anyone could forge one

# 2.0.2 / 2021.08.30

- [fix] Move dev deps to devDependencies

# 2.0.1 / 2021.08.21

- [fix] fix wrong `files` setting in the `package.json` file

# 2.0.0 / 2021.08.21

- [new] add TypeScript support
- [new] support `access_token` in signed or non-signed cookie
- [breaking] support node `>= 12`
- [breaking] use named export instead of `module.export`:

Before:

```js
const bearerToken = require('koa-bearer-token');
```

After:

```js
const { bearerToken } = require('koa-bearer-token');
```

# 1.0.0 / 2018.01.21

- Compatibility with Koa@2 was added
- Dependencies were updated
- A little refactoring was made
- Makefile was replaced with npm scripts

# 0.1.2 / 2015.04.27

- **Fix tests config**
- **Test coverage**

# 0.1.1 / 2015.04.27

- **Add tests**
- **Update Readme**

# 0.1.0 / 2015.04.25

## Features

- **Implement:** for query, body, header.
