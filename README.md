# jrjs-template project

The `jrjs-template` repository is the source that can be cloned into a specific application.

Dependent on `jrjs-core` and `jrjs-imports` repositories.

## Install and build

Template derived repositories need to be refactored first thing, replacing all code occurrences of `jrjs-template` into the new repo's name. 

Install and build from the repo's root: `pnpm clean:build`

## Run

From the repo's root: `pnpm start`. It will start the defined application, `pnpm start:main` by default.

To run the source code directly: `pnpm start:dev`

Both commands call `sync-view` first, then run `main/drive/index.js`, launching a server, as configured in `main/drive/config.js`.

The difference is that `start` runs the `dist` code, requiring a build before, and `start:dev` runs the `packages` code, without building.

A portable standalone server is also available, with default arguments (port `55555`, publicDir `../view`, servicesDir `./services`):

`pnpm start:server`

# Package main

The main `jrjs-template` package.

A runnable consumer application depending on the `jrjs-core` and `jrjs-imports` projects.
