// Lets Node 24 run this workspace's TypeScript directly (Node strips the types itself):
// relative imports without an extension ("./canonical") resolve to the matching .ts file.
import { register } from "node:module";

register(new URL("./resolve-ts.mjs", import.meta.url));
