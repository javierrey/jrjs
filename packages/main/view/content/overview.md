# jrjs template project

The template for all `jrjs` derived projects.

# Package main

The main `jrjs` package.

A runnable consumer application depending on the `jrjs-lib` and `jrjs-imports` projects.

## Build

From the repo's top level:

`pnpm clean:build`

Ensures the imported dependencies are up to date and not cached.

If dependencies are already up to date:

`pnpm build`

## Run

From the repo's top level:

`pnpm start`

It will clone shared source code and run `main/drive/index.js`, launching a server, as configured in `main/drive/config.js` by default.

Running the source code directly, not using the built `dist` folder:

`pnpm start:dev`

When running from source, shared content code is copied into the client target folder, `view/imported`, via the `sync-source` command.

A portable standalone server is also available, with default arguments (port `55555`, publicDir `../view`, servicesDir `./services`):

`pnpm start:server`
