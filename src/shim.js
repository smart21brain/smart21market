// The storefront config files are plain browser scripts that assign to `window`. Give them a `window` so the Worker can reuse them.
globalThis.window = globalThis;
