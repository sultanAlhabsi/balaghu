# `modules`

## Overview

يضم هذا المجلد وحدات Expo الأصلية المحلية (Local Expo Modules) الخاصة بتطبيق «بلغوا»، والتي توفّر قدرات النظام الأصلية غير المتاحة مباشرة في طبقة JavaScript المشتركة.

## Subdirectories & Boundaries

- **balaghu-widget**: [./balaghu-widget/README.md](./balaghu-widget/README.md) - وحدة Expo المحلية لويدجت الشاشة الرئيسية على أندرويد؛ توفر جسر JavaScript (`syncWidgetState` و`refreshWidgetNow` و`consumePendingPublishedAyahs`) المرتبط بخدمة `src/mobile/services/createWidgetSync.js`، وتغلف حزمة Kotlin الأصلية وتخطيطات XML ومهام `WorkManager`.
