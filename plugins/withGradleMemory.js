const { withGradleProperties } = require('@expo/config-plugins');

const JVM_ARGS_KEY = 'org.gradle.jvmargs';
const JVM_ARGS = '-Xmx4096m -XX:MaxMetaspaceSize=1024m';

function setGradleMemory(properties) {
  return [
    ...properties.filter((item) => item.type !== 'property' || item.key !== JVM_ARGS_KEY),
    { type: 'property', key: JVM_ARGS_KEY, value: JVM_ARGS },
  ];
}

/**
 * Raises Gradle's memory limits above the Expo template defaults (2 GB heap, 512 MB metaspace),
 * which release builds exhaust. expo-build-properties has no option for this.
 */
const withGradleMemory = (config) =>
  withGradleProperties(config, (gradleConfig) => {
    gradleConfig.modResults = setGradleMemory(gradleConfig.modResults);
    return gradleConfig;
  });

module.exports = withGradleMemory;
module.exports.setGradleMemory = setGradleMemory;
