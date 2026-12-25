const config = {
  plugins: {
    tailwindcss: {},
    // La lista por defecto ya no cuenta los iPhone con iOS 17 o anterior, y sin
    // sus prefijos las barras pierden el desenfoque.
    autoprefixer: { overrideBrowserslist: ["defaults", "iOS >= 15", "Safari >= 15"] },
  },
};

export default config;
