import type { Server } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';

async function isPeer(port: number, health: string) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/health`, {
      signal: AbortSignal.timeout(1500),
      redirect: 'error',
    });
    return response.ok && (await response.text()) === health;
  } catch {
    return false;
  }
}

// During install the short-lived listing host and the regular host can overlap.
// Let the listing host retire before treating an occupied port as a shared service.
export async function startForMagpie(
  port: number,
  health: string,
  listen: (port: number) => Promise<Server>,
) {
  let service: Server | undefined;
  let timer: NodeJS.Timeout | undefined;
  let stopped = false;

  async function claim(delay: number): Promise<void> {
    try {
      const bound = await listen(port);
      if (stopped) bound.close();
      else service = bound;
    } catch (error) {
      if (stopped) return;
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error;
      if (delay < 1000) {
        await wait(delay);
        return claim(delay * 2);
      }
      if (!(await isPeer(port, health))) throw error;
      // Another long-lived Magpie instance may quit later. Don't pin the host
      // process or keep a permanently resolved promise with nobody listening.
      if (stopped) return;
      timer = setTimeout(() => {
        claim(Math.min(delay * 2, 30000)).catch((cause) =>
          console.error('NowCoding could not resume its local service', cause.code),
        );
      }, delay).unref();
    }
  }

  await claim(75);
  return () => {
    stopped = true;
    clearTimeout(timer);
    service?.close();
  };
}
