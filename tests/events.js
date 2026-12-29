// Run with node tests/events.js. No network access or credentials required.
const assert = require('node:assert/strict');
const { ethers } = require('ethers');
const { listen } = require('../lib/events');
const abi = require('../contracts/abi/Beanstalk.json');

const NAMES = ['Sunrise', 'Soil', 'StalkBalanceChanged(address,int256,int256)'];
const address = '0x' + '1'.repeat(40);
const iface = new ethers.utils.Interface(abi);
const settle = () => new Promise(resolve => setTimeout(resolve, 20));
console.debug = () => {};

// Stands in for the browser WebSocket and the node behind it.
class Socket {
  constructor() {
    this.readyState = 0;
    this.sent = [];
  }
  open() {
    this.readyState = 1;
    this.onopen();
  }
  send(payload) {
    assert.equal(this.readyState, 1, 'sent on a socket that is not open');
    const { id, method } = JSON.parse(payload);
    this.sent.push(method);
    const result = method === 'eth_subscribe' ? '0x' + id.toString(16) : method === 'eth_chainId' ? '0x2105' : true;
    if (method === 'eth_subscribe') this.subscription ??= result;
    queueMicrotask(() => this.onmessage({ data: JSON.stringify({ id, result }) }));
  }
  sunrise(season) {
    this.onmessage({ data: JSON.stringify({
      method: 'eth_subscription',
      params: { subscription: this.subscription, result: {
        ...iface.encodeEventLog('Sunrise', [season]), address, blockNumber: '0x1', transactionIndex: '0x0',
        logIndex: '0x0', blockHash: ethers.constants.HashZero, transactionHash: ethers.constants.HashZero,
      } },
    }) });
  }
  close(code) {
    this.readyState = 3;
    this.closed = code;
  }
  count(method) {
    return this.sent.filter(name => name === method).length;
  }
}

function start(events) {
  const socket = new Socket();
  const provider = new ethers.providers.WebSocketProvider(socket, { name: 'base', chainId: 8453 });
  const contract = new ethers.Contract(address, abi, provider);
  return { socket, provider, stop: listen(contract, NAMES, event => events.push(event)) };
}

async function test() {
  const events = [];
  const first = start(events);
  first.socket.open();
  await settle();
  assert.equal(first.socket.count('eth_subscribe'), NAMES.length);
  first.socket.sunrise(10);
  await settle();
  assert.deepEqual(events.map(({ event, args }) => [event, args.season.toNumber()]), [['Sunrise', 10]]);

  // Stop ends every subscription and closes the connection.
  await first.stop();
  assert.equal(first.provider.listenerCount(), 0);
  assert.equal(first.socket.count('eth_unsubscribe'), NAMES.length);
  assert.equal(first.socket.closed, 1000);
  first.socket.sunrise(11);
  await settle();
  assert.equal(events.length, 1);

  // A restart uses a new connection, and each event arrives once.
  const second = start(events);
  second.socket.open();
  await settle();
  second.socket.sunrise(12);
  await settle();
  assert.deepEqual(events.map(({ args }) => args.season.toNumber()), [10, 12]);
  await second.stop();
  assert.equal(second.socket.closed, 1000);

  // Leaving the page before the connection opens must not leave it open.
  const early = start(events);
  const stopped = early.stop();
  early.socket.open();
  await stopped;
  assert.equal(early.socket.closed, 1000);
  assert.deepEqual(early.socket.sent, []);
}

// The provider keeps an internal timer, so end the process explicitly.
test().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
