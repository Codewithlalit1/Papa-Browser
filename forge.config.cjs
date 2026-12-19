module.exports = {
  packagerConfig: {
    asar: true,
    executableName: 'Papa Browser',
    ignore: (file) => Boolean(file) && !/^\/(dist|node_modules|package\.json)(\/|$)/.test(file),
  },
};
