import React from 'react';
import {AppRegistry} from 'react-native';
import {name} from './app.json';
import SmokeApp from './smoke/checks';
import {installSecureRandom} from 'react-native-hash/native/entropy';
import * as files from 'react-native-hash/files';
import {runFileJourney} from './smoke/file-journey';
const fileFixture=root=>runFileJourney(files,root);

function App() {
  return <SmokeApp installEntropy={installSecureRandom} fileFixture={fileFixture} />;
}

AppRegistry.registerComponent(name, () => App);
