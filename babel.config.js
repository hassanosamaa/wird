module.exports = function (api) {
  api.cache(true)
  return {
    presets: [['babel-preset-expo', { unstable_transformProfile: 'hermes-v0' }]],
    plugins: [
      // react-native-reanimated MUST be last
      'react-native-reanimated/plugin',
    ],
  }
}
