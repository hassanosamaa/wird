const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

const config = getDefaultConfig(__dirname)

// Block undici (Node.js HTTP client) from being bundled into React Native
const originalResolveRequest = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'undici' || moduleName.startsWith('undici/')) {
    return {
      filePath: path.resolve(__dirname, 'empty-module.js'),
      type: 'sourceFile',
    }
  }
  // Block node: protocol imports that don't exist in RN
  if (moduleName.startsWith('node:')) {
    return {
      filePath: path.resolve(__dirname, 'empty-module.js'),
      type: 'sourceFile',
    }
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform)
  }
  return context.resolveRequest(context, moduleName, platform)
}

// The very-simple tafsir ships as one `.tfs` file per surah (JSON inside).
// As an asset rather than a `.json` module it stays out of the JS bundle, and
// only the surah being read is ever opened.
config.resolver.assetExts = [...config.resolver.assetExts, 'tfs']

// Inject polyfills at the very start of the bundle
config.serializer = config.serializer || {}
const originalGetPolyfills = config.serializer.getPolyfills
config.serializer.getPolyfills = (ctx) => {
  const basePolyfills = originalGetPolyfills ? originalGetPolyfills(ctx) : []
  return [path.resolve(__dirname, 'polyfills.js'), ...basePolyfills]
}

module.exports = config
