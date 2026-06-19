// Configuration Truffle — LibrarySystem dApp
module.exports = {
  networks: {
    // Réseau de développement local (Ganache)
    development: {
      host:       "127.0.0.1",
      port:       7545,
      network_id: "*",
    },
  },

  mocha: {
    timeout: 100000,
  },

  compilers: {
    solc: {
      version: "0.8.19",
      settings: {
        optimizer: {
          enabled: true,
          runs:    200,
        },
      },
    },
  },
};
