module.exports = function (api) {
  api.cache(true);
  // babel-preset-expo wires up the Reanimated / Worklets plugin automatically when
  // react-native-worklets is installed (required by sonner-native's toasts).
  return { presets: ['babel-preset-expo'] };
};
