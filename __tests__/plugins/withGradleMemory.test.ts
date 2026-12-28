const { setGradleMemory } = require('../../plugins/withGradleMemory');

describe('withGradleMemory', () => {
  test('replaces the template memory limits and keeps other properties', () => {
    const other = { type: 'property', key: 'android.useAndroidX', value: 'true' };
    const comment = { type: 'comment', value: 'org.gradle.jvmargs' };

    expect(
      setGradleMemory([
        comment,
        {
          type: 'property',
          key: 'org.gradle.jvmargs',
          value: '-Xmx2048m -XX:MaxMetaspaceSize=512m',
        },
        other,
      ]),
    ).toEqual([
      comment,
      other,
      {
        type: 'property',
        key: 'org.gradle.jvmargs',
        value: '-Xmx4096m -XX:MaxMetaspaceSize=1024m',
      },
    ]);
  });
});
