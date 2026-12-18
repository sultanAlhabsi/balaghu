import { registerRootComponent } from 'expo';
import { registerBackgroundNotificationHandler } from './src/mobile/notifications/registerBackgroundHandler';
import App from './App';

registerBackgroundNotificationHandler();
registerRootComponent(App);
