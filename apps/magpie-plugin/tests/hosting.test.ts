import { type Server, createServer } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { version } from '../package.json';
import { startForMagpie } from '../src/hosting';
import { start } from '../src/index';

const health = `magpie-nowcoding/${version}`;
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const close of cleanup.splice(0).reverse()) close();
});

async function occupy(name = health) {
  const peer = createServer((_req, res) => res.end(name));
  await new Promise<void>((resolve) => peer.listen(0, '127.0.0.1', resolve));
  cleanup.push(() => peer.close());
  const addr = peer.address();
  if (!addr || typeof addr === 'string') throw new Error('missing test port');
  const port = addr.port;
  const read = async () => (await fetch(`http://127.0.0.1:${port}/health`)).text();
  return { port, peer, read };
}

describe('Magpie service lifecycle', () => {
  it('survives a listing host that exits while the regular host starts', async () => {
    const { peer, port, read } = await occupy();
    const open = vi.fn(start);
    const release = setTimeout(() => peer.close(), 140);
    cleanup.push(() => clearTimeout(release));
    cleanup.push(await startForMagpie(port, health, open));
    expect(open.mock.calls.length).toBeGreaterThan(1);
    expect(await read()).toBe(health);
  });

  it('takes over after a long-lived peer quits without restarting Magpie', async () => {
    const { peer, port, read } = await occupy();
    cleanup.push(await startForMagpie(port, health, start));
    expect(peer.listening).toBe(true);
    await new Promise<void>((done) => peer.close(() => done()));
    await vi.waitFor(async () => expect(await read()).toBe(health), {
      timeout: 3500,
      interval: 100,
    });
  }, 8000);

  it('rejects a different service and leaves its port alone', async () => {
    const { port, read } = await occupy('another application');
    await expect(startForMagpie(port, health, start)).rejects.toMatchObject({
      code: 'EADDRINUSE',
    });
    expect(await read()).toBe('another application');
  });

  it('does not retry unrelated errors', async () => {
    const open = vi.fn<(port: number) => Promise<Server>>().mockRejectedValue(new Error('invalid'));
    await expect(startForMagpie(0, health, open)).rejects.toThrow('invalid');
    expect(open).toHaveBeenCalledTimes(1);
  });
});
