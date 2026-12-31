# jrjs

The `jrjs` template project.

Dependent on `jrjs-lib` and `jrjs-imports` repositories.

## Install and build

Install and build from the repo's root: `pnpm clean:build`

## Run

From the repo's root: `pnpm start`. It will start the defined application, `pnpm start:main` by default.

A portable standalone server is also available, with default arguments (port `55555`, publicDir `../view`, servicesDir `./services`):

`pnpm start:server`
