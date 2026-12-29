// Pass every named event of the contract to handler. The contract must have a
// WebSocket provider of its own: the returned function closes that connection.
function listen(contract, names, handler, onClose) {
  let active = true;
  const socket = contract.provider.websocket;
  if (onClose) socket.onclose = onClose;
  names.forEach((name) => {
    contract.on(contract.filters[name](), (...args) => {
      // Ethers queues callbacks before Stop can remove the listeners.
      if (active) handler(args[args.length - 1]);
    });
  });
  return async () => {
    if (!active) return;
    active = false;
    if (onClose) socket.onclose = null;
    contract.removeAllListeners();
    // Removing listeners queues their eth_unsubscribe messages. Let those go
    // out before closing the socket.
    await null;
    await contract.provider.destroy();
  };
}

module.exports = { listen };
