const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
  withMainActivity,
} = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const ACTIVITY = 'AlternateIconActivity';

function openMainActivity(contents) {
  if (contents.includes('open class MainActivity')) return contents;
  const updated = contents.replace(/^class MainActivity\b/m, 'open class MainActivity');
  if (updated === contents) {
    throw new Error('withAlternateIconActivity: MainActivity class declaration not found.');
  }
  return updated;
}

function retargetIconAliases(androidManifest) {
  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(androidManifest);
  const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(androidManifest);
  const aliases = application['activity-alias'] ?? [];
  if (aliases.length === 0) {
    throw new Error(
      'withAlternateIconActivity: no icon aliases found. ' +
        'Register this plugin before expo-alternate-app-icons in app.json.',
    );
  }

  application.activity = [
    ...application.activity.filter((item) => item.$['android:name'] !== `.${ACTIVITY}`),
    {
      $: { ...mainActivity.$, 'android:name': `.${ACTIVITY}`, 'android:exported': 'false' },
    },
  ];
  for (const alias of aliases) {
    alias.$['android:targetActivity'] = `.${ACTIVITY}`;
  }
  return androidManifest;
}

/**
 * expo-alternate-app-icons disables MainActivity while an alternate icon is active. AppCompat looks
 * up the running activity class to learn that it handles uiMode changes, does not find a disabled
 * one, and recreates the activity on every theme change. The icon aliases therefore run a subclass
 * that is never disabled.
 *
 * Mods run in reverse order: this must be listed before expo-alternate-app-icons.
 */
const withAlternateIconActivity = (config) => {
  config = withAndroidManifest(config, (manifestConfig) => {
    manifestConfig.modResults = retargetIconAliases(manifestConfig.modResults);
    return manifestConfig;
  });
  config = withMainActivity(config, (activityConfig) => {
    activityConfig.modResults.contents = openMainActivity(activityConfig.modResults.contents);
    return activityConfig;
  });
  return withDangerousMod(config, [
    'android',
    async (androidConfig) => {
      const packageName = AndroidConfig.Package.getPackage(androidConfig);
      const directory = path.join(
        androidConfig.modRequest.platformProjectRoot,
        'app/src/main/java',
        ...packageName.split('.'),
      );
      await fs.promises.mkdir(directory, { recursive: true });
      await fs.promises.writeFile(
        path.join(directory, `${ACTIVITY}.kt`),
        `package ${packageName}\n\nclass ${ACTIVITY} : MainActivity()\n`,
      );
      return androidConfig;
    },
  ]);
};

module.exports = withAlternateIconActivity;
module.exports.openMainActivity = openMainActivity;
module.exports.retargetIconAliases = retargetIconAliases;
