/** @type {import('expo/config').ExpoConfig} */
module.exports = ({ config }) => {
  const configuredEnv = process.env.EXPO_PUBLIC_APP_ENV;
  const appEnv = configuredEnv === 'dev'
    ? 'dev'
    : configuredEnv === 'production' || configuredEnv === 'kagoya'
      ? 'production'
      : 'stable';
  const isDevEnv = appEnv === 'dev';
  const isProductionEnv = appEnv === 'production';
  const displayName = isDevEnv ? 'RecAIpt (dev)' : isProductionEnv ? 'RecAIpt (production)' : 'RecAIpt';
  const shortName = isDevEnv ? 'RecAIpt-dev' : isProductionEnv ? 'RecAIpt-production' : 'RecAIpt';

  return {
    ...config,
    name: displayName,
    // Keep the installed KAGOYA development build's scheme so the renamed profile
    // can replace it without making administrators reinstall the app.
    scheme: isProductionEnv ? 'recaipt-kagoya' : config.scheme,
    android: {
      ...config.android,
      // Preserve the existing KAGOYA application ID across the environment rename.
      package: isProductionEnv ? 'jp.yama180sx.recaipt.kagoya' : config.android?.package,
    },
    web: {
      ...config.web,
      name: displayName,
      shortName,
      themeColor: isDevEnv ? '#b45309' : config.web?.themeColor,
    },
  };
};
