const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// This fixes the "__extends of undefined" error on Web
// by enabling modern package resolution rules.
config.resolver.unstable_enablePackageExports = true;

// This ensures the bundler doesn't get confused by multiple tslib versions
config.resolver.extraNodeModules = {
  tslib: require.resolve('tslib'),
};

module.exports = config;