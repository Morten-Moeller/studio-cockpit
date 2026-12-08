import { createServer } from 'node:net';

const server = createServer();

server.on('error', (error) => {
  process.stderr.write(`free-port: ${error.message}\n`);
  process.exitCode = 1;
});

server.listen(0, 'localhost', () => {
  const address = server.address();
  if (address === null || typeof address === 'string') {
    process.stderr.write('free-port: the server has no port.\n');
    process.exitCode = 1;
  } else {
    process.stdout.write(`${address.port}\n`);
  }
  server.close();
});
