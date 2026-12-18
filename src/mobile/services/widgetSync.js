import {
  consumePendingPublishedAyahs,
  refreshWidgetNow,
  syncWidgetState,
} from '../../../modules/balaghu-widget/index.js';
import { publishedAyahs } from '../storage/publishedAyahs.js';
import { publishedHistory } from '../storage/publishedHistory.js';
import { createWidgetSyncService } from './createWidgetSync.js';

export const widgetSync = createWidgetSyncService({
  bridge: {
    syncWidgetState,
    refreshWidgetNow,
    consumePendingPublishedAyahs,
  },
  publishedStore: publishedAyahs,
  historyStore: publishedHistory,
});
