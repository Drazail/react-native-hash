import {AppRegistry} from 'react-native';
import {name} from './app.json';
import SmokeApp from './smoke/checks';

AppRegistry.registerComponent(name, () => SmokeApp);
