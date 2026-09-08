const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

config.resolver.blockList = [
  ...config.resolver.blockList,
  /[\\/]android[\\/](?:\.cxx(?:\.veyro-cache)?|build)[\\/]/
];

module.exports = config;
