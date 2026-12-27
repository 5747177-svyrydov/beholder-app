const { spawn } = require('node:child_process');
const path = require('path');

const getKeyCode = process.platform === 'win32'
  ? require('../../Interface/NativeDrivers/Utils/WinKeyMap.js')
  : require('../../Interface/NativeDrivers/Utils/MacKeyMap.js');

let keyThread;

function pressKey(key) {
  const hex = getKeyCode(key);
  if (!hex) {
    throw new Error(`Unknown key: ${key}`);
  }

  keyThread.stdin.cork();
  keyThread.stdin.write(`P:${hex}\r\n`);
  keyThread.stdin.uncork();
}

function releaseKey(key) {
  const hex = getKeyCode(key);
  if (!hex) {
    throw new Error(`Unknown key: ${key}`);
  }

  keyThread.stdin.cork();
  keyThread.stdin.write(`R:${hex}\r\n`);
  keyThread.stdin.uncork();
}

function init() {
  const executable = path.join(
    __dirname,
    `./build/keyboardEmulation${process.platform === 'win32' ? '.exe' : ''}`
  );

  keyThread = spawn(executable);
  keyThread.stdin.setDefaultEncoding('utf-8');
  keyThread.stdout.on('data', (rawData) => {
    console.log(`stdout: ${rawData}`);
  });

  process.on('SIGINT', () => { process.exit(0); });
  process.on('SIGTERM', () => { process.exit(0); });
  process.on('exit', () => {
    console.log('Killing child process');
    keyThread.kill();
  });

  pressKey('UP');
  releaseKey('UP');
}

init();

module.exports = { init };
