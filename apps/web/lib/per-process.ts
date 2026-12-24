/** The build gives pages and route handlers their own copies of a module, so state that both must see lives on `globalThis`. */
export const perProcess = <T>(name: string, make: () => T): T => {
  const store = globalThis as unknown as Record<symbol, T | undefined>;
  return (store[Symbol.for(`voyage.${name}`)] ??= make());
};
