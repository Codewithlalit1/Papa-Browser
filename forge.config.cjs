const { FuseV1Options, FuseVersion } = require('@electron/fuses');
const { FusesPlugin } = require('@electron-forge/plugin-fuses');

module.exports = {
  hooks: {
    prePackage: async () => {
      const { origin } = require('./dist/main/license-config.json');
      if (!origin.startsWith('https://')) throw new Error('Build with an HTTPS PAPA_LICENSE_URL before packaging.');
    },
  },
  packagerConfig: {
    asar: true,
    executableName: 'PapaBrowser',
    ignore: (file) => Boolean(file) && !/^\/(dist|node_modules|package\.json)(\/|$)/.test(file),
  },
  makers: [{
    name: '@electron-forge/maker-squirrel',
    config: {
      name: 'PapaBrowser',
      exe: 'PapaBrowser.exe',
      setupExe: 'Papa Browser Setup.exe',
      noMsi: true,
    },
  }],
  plugins: [
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};
