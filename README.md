# People Directory

A small server-rendered React app with a caching fetch library.

## Getting started

Needs Node 20 (see `.nvmrc`).

```bash
nvm use
npm ci
npm start
```

Then open [http://localhost:3000](http://localhost:3000).

## Scripts

| Script              | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm start`         | Builds the app and starts the server on 3000   |
| `npm run build`     | Builds the server and client with esbuild      |
| `npm run typecheck` | Type-checks the project with `tsc`             |
| `npm run lint`      | Runs ESLint                                    |
| `npm test`          | Runs the unit tests with Vitest                |

## What I added and why

- **TypeScript and `typecheck`.** There was a `tsconfig.json` but no `typescript`, and esbuild never checks types. Now the types are actually checked.
- **ESLint** with the recommended rules and the React hooks rules. The library is built on hooks, and a wrong hook dependency is easy to miss.
- **Vitest tests** for the caching library: one request for many callers, preloaded data, and the serialize/restore round trip. Vitest runs TypeScript and JSX with no extra setup. `fetch` is stubbed, so no network is needed.
- **CI with GitHub Actions.** Every pull request runs install, typecheck, lint, tests and build.
- **`package-lock.json`** so every install gets the same versions.
- **`.npmrc`** pointing at the public npm registry, so the lockfile works on any machine and in CI.
- **`.nvmrc`** to pin Node 20. The server needs the built-in `fetch`.
- **`.gitignore`** for `node_modules/`, `dist/` and the `mockServer/` folder MSW creates on install.

## What I would add next

- Browser tests (Playwright) for the two pages, with JavaScript on and off, counting requests to the people API.
- Prettier, so formatting is never a review topic.
- A dev mode with watch and restart.
- Dependabot for dependency updates.

## Known issues

- A failed request stays in the cache. The page does not try again until a reload.
- Cached data does not expire. It stays until `wipeCache` runs.
- On the server, all requests share one cache. Two requests at the same time can mix their data.
- The data sent to the browser is not escaped. A `'` or `</script>` in the data can break the page.
- `JSON.parse` in `initializeCache` has no `try/catch`. A `\` in the data can make it throw. Then the app never starts in the browser.
