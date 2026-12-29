// Pass every named event of the contract to handler. The contract must have a
// WebSocket provider of its own: the returned function closes that connection.
function listen(contract, names, handler) {
  names.forEach((name) => {
    contract.on(contract.filters[name](), (...args) => {
      console.debug(`handle: ${name}`, args);
      handler(args[args.length - 1]);
    });
  });
  return async () => {
    contract.removeAllListeners();
    // Removing listeners queues their eth_unsubscribe messages. Let those go
    // out before closing the socket.
    await null;
    await contract.provider.destroy();
  };
}

module.exports = { listen };
