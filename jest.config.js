module.exports = {
  // Jest replaces the plain name `babel-jest` with the copy among its own dependencies, which runs
  // Babel 7. The path selects the one installed here, which runs the same Babel 8 as the presets.
  transform: { '\\.[jt]sx?$': require.resolve('babel-jest') },
  // `cookie` is published as ES modules only, which Jest cannot require before Node.js 24.9.
  // `.pnpm/` is let through because pnpm keeps it in `node_modules/.pnpm/<package>/node_modules/`.
  transformIgnorePatterns: ['/node_modules/(?!\\.pnpm/|cookie/)'],
};
