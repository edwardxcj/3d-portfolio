module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    "eslint:recommended",
    "plugin:react/recommended",
    "plugin:react/jsx-runtime",
    "plugin:react-hooks/recommended",
  ],
  ignorePatterns: ["dist", ".eslintrc.cjs"],
  parserOptions: { ecmaVersion: "latest", sourceType: "module" },
  settings: { react: { version: "18.2" } },
  plugins: ["react-refresh"],
  overrides: [
    // React Three Fiber applies these props to Three.js objects.
    {
      files: ["src/models/*.jsx"],
      rules: {
        "react/no-unknown-property": [
          "error",
          { ignore: ["dispose", "geometry", "material", "object", "position"] },
        ],
      },
    },
    {
      files: ["src/components/HomeScene.jsx"],
      rules: {
        "react/no-unknown-property": [
          "error",
          { ignore: ["groundColor", "intensity", "position", "skyColor"] },
        ],
      },
    },
    // The installed React plugin doesn't recognize this iframe attribute.
    {
      files: ["src/components/ProjectPreview.jsx"],
      rules: {
        "react/no-unknown-property": ["error", { ignore: ["credentialless"] }],
      },
    },
  ],
  rules: {
    "react-refresh/only-export-components": [
      "warn",
      { allowConstantExport: true },
    ],
  },
};
