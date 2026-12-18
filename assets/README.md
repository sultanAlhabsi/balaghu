# assets

## Overview

يضم هذا المجلد جميع الأصول الثابتة للتطبيق (الخطوط والصور) التي يعتمد عليها `../app.json` وشيفرة واجهة React Native للعرض على Android وiOS والويب، كما تُستخدم هذه الأصول أثناء `expo prebuild` أو البناء السحابي عبر EAS لتوليد موارد Android الأصلية وأصول الويدجت.

## Subdirectories & Boundaries

- `fonts`: [`./fonts/README.md`](./fonts/README.md) — ملفات خطوط `.ttf` الخمسة (`AmiriQuran-Regular` للقرآن، وثلاثة أوزان `IBMPlexSansArabic` للواجهة، وخط الأيقونات المخصص `BalaghuIcons` المولَّد عبر `scripts/generate_icon_font.py`) وربطها بالثيم والويب والويدجت.
- `images`: [`./images/README.md`](./images/README.md) — صور PNG الأربع (`app-icon.png`، `adaptive-icon.png`، `splash.png`، `notification-icon.png`) وربطها في `app.json` وإضافة `react-native-notify-kit`.
