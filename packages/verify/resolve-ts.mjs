// Module resolve hook: try "<specifier>.ts" when a relative import has no extension.
// https://nodejs.org/api/module.html#customization-hooks
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (err) {
    const relative = specifier.startsWith("./") || specifier.startsWith("../");
    if (relative && !/\.[cm]?[jt]s$/.test(specifier) && err?.code === "ERR_MODULE_NOT_FOUND") {
      return next(`${specifier}.ts`, context);
    }
    throw err;
  }
}
