const {
  openMainActivity,
  retargetIconAliases,
} = require('../../plugins/withAlternateIconActivity');

const manifest = (aliases: object[]) => ({
  manifest: {
    application: [
      {
        $: { 'android:name': '.MainApplication' },
        activity: [
          {
            $: {
              'android:name': '.MainActivity',
              'android:configChanges': 'uiMode|locale',
              'android:exported': 'true',
            },
            'intent-filter': [{}],
          },
        ],
        'activity-alias': aliases,
      },
    ],
  },
});
const alias = (name: string) => ({
  $: { 'android:name': name, 'android:targetActivity': '.MainActivity' },
});

describe('withAlternateIconActivity', () => {
  test('icon aliases run an activity that stays enabled and handles the same config changes', () => {
    const once = retargetIconAliases(
      manifest([alias('.MainActivityNeonLight'), alias('.MainActivityNeonDark')]),
    );
    const [application] = retargetIconAliases(once).manifest.application;

    expect(application.activity).toHaveLength(2);
    expect(application.activity[0].$['android:name']).toBe('.MainActivity');
    expect(application.activity[1]).toEqual({
      $: {
        'android:name': '.AlternateIconActivity',
        'android:configChanges': 'uiMode|locale',
        'android:exported': 'false',
      },
    });
    for (const item of application['activity-alias']) {
      expect(item.$['android:targetActivity']).toBe('.AlternateIconActivity');
    }
  });

  test('fails when it runs before the icon aliases exist', () => {
    expect(() => retargetIconAliases(manifest([]))).toThrow('expo-alternate-app-icons');
  });

  test('makes MainActivity extendable once', () => {
    const opened = openMainActivity('package a\n\nclass MainActivity : ReactActivity() {\n}');
    expect(opened).toContain('\nopen class MainActivity : ReactActivity()');
    expect(openMainActivity(opened)).toBe(opened);
    expect(() => openMainActivity('class Other')).toThrow('not found');
  });
});
