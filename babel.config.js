require('dotenv').config();

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    'react-native-worklets/plugin',
    // Bakes .env values into process.env.EXPO_PUBLIC_* references at bundle
    // time — same mechanism Expo's CLI used, so src/lib/supabase.ts and
    // friends didn't need to change how they read config.
    'babel-plugin-transform-inline-environment-variables',
    // Resolves the '@/*' path alias used throughout src/ — Metro's own
    // resolver.extraNodeModules doesn't reliably handle multi-segment
    // specifiers like '@/src/foo/bar', so this handles it at the Babel level
    // instead (also keeps tsconfig's "@/*" paths and this in sync).
    ['module-resolver', {
      root: ['.'],
      alias: { '@': '.' },
    }],
  ],
};
