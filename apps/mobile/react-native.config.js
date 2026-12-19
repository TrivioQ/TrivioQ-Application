// react-native-math-view is used through its pure-JS renderer (react-native-math-view/src/fallback), so its
// native modules are not linked. They rely on React Native's removed legacy UI manager and fail to compile on 0.83.
module.exports = {
  dependencies: {
    'react-native-math-view': { platforms: { android: null, ios: null } },
  },
};
