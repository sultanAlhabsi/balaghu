const fs = require('fs');
const path = require('path');
const {
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
} = require('expo/config-plugins');

const KEEP_XML_CONTENT = `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools"
    tools:keep="@drawable/notification_ayah,@drawable/ic_widget_*,@layout/balaghu_widget_*,@xml/balaghu_ayah_widget_info" />
`;

function upsertGradleProperty(properties, key, value) {
  const next = properties.filter((item) => !(item.type === 'property' && item.key === key));
  next.push({ type: 'property', key, value: String(value) });
  return next;
}

function addResourceConfigurations(buildGradle) {
  if (buildGradle.includes('resourceConfigurations')) {
    return buildGradle;
  }

  return buildGradle.replace(
    /defaultConfig\s*\{/,
    `defaultConfig {\n        resourceConfigurations += ["ar", "en"]`
  );
}

function withBalaghuOptimization(config) {
  config = withGradleProperties(config, (modConfig) => {
    let props = modConfig.modResults;
    props = upsertGradleProperty(props, 'expo.webp.enabled', 'false');
    props = upsertGradleProperty(props, 'expo.webp.animated', 'false');
    props = upsertGradleProperty(props, 'expo.gif.enabled', 'false');
    props = upsertGradleProperty(props, 'android.enableMinifyInReleaseBuilds', 'true');
    props = upsertGradleProperty(props, 'android.enableShrinkResourcesInReleaseBuilds', 'true');
    props = upsertGradleProperty(props, 'android.enableBundleCompression', 'true');
    modConfig.modResults = props;
    return modConfig;
  });

  config = withAppBuildGradle(config, (modConfig) => {
    modConfig.modResults.contents = addResourceConfigurations(modConfig.modResults.contents);
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const rawDir = path.join(modConfig.modRequest.platformProjectRoot, 'app/src/main/res/raw');
      await fs.promises.mkdir(rawDir, { recursive: true });
      await fs.promises.writeFile(path.join(rawDir, 'keep.xml'), KEEP_XML_CONTENT, 'utf8');
      return modConfig;
    },
  ]);

  return config;
}

module.exports = withBalaghuOptimization;
