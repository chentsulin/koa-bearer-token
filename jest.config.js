module.exports = {
  // `cookie` is published as ES modules only, which Jest cannot require before Node.js 24.9.
  transformIgnorePatterns: ['/node_modules/(?!cookie/)'],
};
