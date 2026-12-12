import React from 'react';
import {registerRootComponent} from 'expo';
import SmokeApp from './smoke/checks';

function App() {
  return <SmokeApp expectNativeAndroid={process.env.EXPO_PUBLIC_SMOKE_NATIVE_ANDROID === '1'} />;
}

registerRootComponent(App);
