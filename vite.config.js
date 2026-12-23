import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    // Use the same Three.js modules as the globe so Rollup can split them by route.
    alias: [{ find: /^three$/, replacement: "three/src/Three.js" }],
  },
  assetsInclude: ["**/*.glb"],
});
