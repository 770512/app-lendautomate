module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      'react-native-reanimated/plugin',
      [
        'module-resolver',
        {
          alias: {
            '@': './src',
            '@components': './src/components',
            '@screens': './src/screens',
            '@hooks': './src/hooks',
            '@services': './src/services',
            '@utils': './src/utils',
            '@types': './src/types',
            '@db': './src/db',
            '@sync': './src/sync',
            '@theme': './src/theme',
          },
        },
      ],
      [
        'nativewind/babel',
        {
          input: 'global.css',
        },
      ],
    ],
  };
};
