import { briefPlugin } from "./assistant.mjs";
import { viteSingleFile } from "vite-plugin-singlefile";
export default { base: "./", plugins: [viteSingleFile(), briefPlugin()] };
