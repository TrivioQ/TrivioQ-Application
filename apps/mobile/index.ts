import { registerRootComponent } from 'expo';
import App from './App';

// registerRootComponent also calls AppRegistry.registerComponent('main', ...) and sets up the
// environment for Expo Go / native builds. (The old "node_modules/expo/AppEntry.js" main breaks
// in a pnpm monorepo because it resolves ../../App relative to the symlinked package.)
registerRootComponent(App);
