import React from 'react';
import {registerRootComponent} from 'expo';
import Constants, {ExecutionEnvironment} from 'expo-constants';
import {Platform} from 'react-native';
import SmokeApp from './smoke/checks';

function App() {
  const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  return <SmokeApp expectNativeAndroid={Platform.OS === 'android' && !inExpoGo} />;
}

registerRootComponent(App);
