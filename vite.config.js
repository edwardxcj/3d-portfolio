import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import pageMetadata from "./scripts/metadata.mjs";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), pageMetadata()],
  resolve: {
    // Use the same Three.js modules as the globe so Rollup can split them by route.
    alias: [{ find: /^three$/, replacement: "three/src/Three.js" }],
  },
  assetsInclude: ["**/*.glb"],
});
