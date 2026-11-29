import screenfull from 'screenfull';
import { afterEach, assert, beforeEach, describe, expect, it, vi } from 'vitest';

import { ScreenfullFullScreenProvider } from '../../../../src/card-controller/fullscreen/screenfull';
import { createConfig } from '../../../config/test-utils';
import { createCardAPI, flushPromises, setScreenfulEnabled } from '../../../test-utils';

vi.mock('screenfull', () => ({
  default: {
    exit: vi.fn(),
    request: vi.fn(),
    off: vi.fn(),
    on: vi.fn(),
  },
}));

const setScreenfulFullscreen = (fullscreen: boolean): void => {
  Object.defineProperty(screenfull, 'isFullscreen', {
    value: fullscreen,
    writable: true,
  });
};

// @vitest-environment jsdom
describe('ScreenfullFullScreenProvider', () => {
  beforeEach(() => {
    vi.mocked(screenfull.request).mockResolvedValue();
    vi.mocked(screenfull.exit).mockResolvedValue();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  describe('should connect', () => {
    it('should connect if enabled', () => {
      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());
      const on = vi.mocked(screenfull.on);

      setScreenfulEnabled(true);

      provider.connect();

      expect(on).toHaveBeenCalledWith('change', expect.anything());
    });

    it('should not connect if not enabled', () => {
      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());
      const on = vi.mocked(screenfull.on);

      setScreenfulEnabled(false);

      provider.connect();

      expect(on).not.toHaveBeenCalled();
    });
  });

  describe('should disconnect', () => {
    it('should disconnect if enabled', () => {
      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());
      const off = vi.mocked(screenfull.off);

      setScreenfulEnabled(true);

      provider.disconnect();

      expect(off).toHaveBeenCalledWith('change', expect.anything());
    });

    it('should not disconnect if not enabled', () => {
      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());
      const off = vi.mocked(screenfull.off);

      setScreenfulEnabled(false);

      provider.disconnect();

      expect(off).not.toHaveBeenCalled();
    });
  });

  describe('should return if in fullscreen', () => {
    it('should return true if in fullscreen', () => {
      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());

      setScreenfulEnabled(true);
      setScreenfulFullscreen(true);

      expect(provider.isInFullscreen()).toBeTruthy();
    });

    it('should return false if not in fullscreen', () => {
      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());

      setScreenfulEnabled(true);
      setScreenfulFullscreen(false);

      expect(provider.isInFullscreen()).toBeFalsy();
    });

    it('should return false if not supported', () => {
      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());

      setScreenfulEnabled(false);
      setScreenfulFullscreen(true);

      expect(provider.isInFullscreen()).toBeFalsy();
    });
  });

  describe('should return if supported', () => {
    it('should return true if supported', () => {
      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());

      setScreenfulEnabled(true);

      expect(provider.isSupported()).toBeTruthy();
    });

    it('should return false if not supported', () => {
      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());

      setScreenfulEnabled(false);

      expect(provider.isSupported()).toBeFalsy();
    });
  });

  describe('should set fullscreen', () => {
    it('should request fullscreen if fullscreen is true', () => {
      setScreenfulEnabled(true);

      const api = createCardAPI();
      const element = document.createElement('div');
      vi.mocked(api.getCardElementManager().getElement).mockReturnValue(element);
      const provider = new ScreenfullFullScreenProvider(api, vi.fn());

      provider.setFullscreen(true);

      expect(screenfull.request).toHaveBeenCalledWith(element);
    });

    it('should exit fullscreen if fullscreen is false', () => {
      setScreenfulEnabled(true);

      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());

      provider.setFullscreen(false);

      expect(screenfull.exit).toHaveBeenCalled();
    });

    it('should take no action if not supported', () => {
      setScreenfulEnabled(false);

      const api = createCardAPI();
      const element = document.createElement('div');
      vi.mocked(api.getCardElementManager().getElement).mockReturnValue(element);
      const provider = new ScreenfullFullScreenProvider(api, vi.fn());

      provider.setFullscreen(true);
      provider.setFullscreen(false);

      expect(screenfull.request).not.toHaveBeenCalled();
      expect(screenfull.exit).not.toHaveBeenCalled();
    });

    it('should swallow a rejected fullscreen request', async () => {
      setScreenfulEnabled(true);
      const api = createCardAPI();
      const element = document.createElement('div');
      vi.mocked(api.getCardElementManager().getElement).mockReturnValue(element);
      vi.mocked(screenfull.request).mockRejectedValue(new Error('denied'));
      const provider = new ScreenfullFullScreenProvider(api, vi.fn());

      provider.setFullscreen(true);
      await flushPromises();

      expect(screenfull.request).toHaveBeenCalledWith(element);
    });

    it('should swallow a rejected fullscreen exit', async () => {
      setScreenfulEnabled(true);
      vi.mocked(screenfull.exit).mockRejectedValue(new Error('not in fullscreen'));
      const provider = new ScreenfullFullScreenProvider(createCardAPI(), vi.fn());

      provider.setFullscreen(false);
      await flushPromises();

      expect(screenfull.exit).toHaveBeenCalled();
    });
  });

  describe('fullscreen orientation', () => {
    const setup = (
      fullscreen: { rotate_to_landscape?: boolean } = {
        rotate_to_landscape: true,
      },
    ) => {
      setScreenfulEnabled(true);
      setScreenfulFullscreen(false);

      const api = createCardAPI();
      const element = document.createElement('div');
      const matches = vi.spyOn(element, 'matches');
      vi.mocked(api.getCardElementManager().getElement).mockReturnValue(element);
      vi.mocked(api.getConfigManager().getConfig).mockReturnValue(
        createConfig({ menu: { buttons: { fullscreen } } }),
      );

      const lock = vi.fn().mockResolvedValue(undefined);
      const unlock = vi.fn();
      vi.stubGlobal('screen', { orientation: { lock, unlock } });

      const handler = vi.fn();
      const provider = new ScreenfullFullScreenProvider(api, handler);
      provider.connect();
      const onChange = vi.mocked(screenfull.on).mock.lastCall?.[1];
      assert(onChange);

      const changeFullscreen = (fullscreen: boolean, notify = true): void => {
        setScreenfulFullscreen(fullscreen);
        matches.mockReturnValue(fullscreen);
        if (notify) {
          onChange(new Event('fullscreenchange'));
        }
      };
      const enterFullscreen = async (): Promise<void> => {
        provider.setFullscreen(true);
        changeFullscreen(true);
        await flushPromises();
      };

      return {
        changeFullscreen,
        enterFullscreen,
        handler,
        isSimulatingLandscape: () => element.hasAttribute('data-simulated-landscape'),
        lock,
        provider,
        unlock,
      };
    };

    it('should lock landscape once after entering fullscreen and unlock on browser exit', async () => {
      const card = setup();
      card.provider.setFullscreen(true);
      expect(card.lock).not.toHaveBeenCalled();
      card.changeFullscreen(true);
      await flushPromises();
      await card.enterFullscreen();

      expect(card.lock).toHaveBeenCalledExactlyOnceWith('landscape');
      expect(card.isSimulatingLandscape()).toBe(false);
      expect(card.unlock).not.toHaveBeenCalled();

      card.changeFullscreen(false);
      expect(card.unlock).toHaveBeenCalledTimes(1);
      expect(card.handler).toHaveBeenCalledTimes(3);
    });

    it('should keep the default orientation behavior when rotation is omitted', async () => {
      const { enterFullscreen, isSimulatingLandscape, lock } = setup({});

      await enterFullscreen();

      expect(lock).not.toHaveBeenCalled();
      expect(isSimulatingLandscape()).toBe(false);
    });

    it('should skip locking when the card has already left fullscreen', async () => {
      const { changeFullscreen, lock, provider } = setup();

      provider.setFullscreen(true);
      changeFullscreen(true);
      changeFullscreen(false);
      await flushPromises();

      expect(lock).not.toHaveBeenCalled();
    });

    it.each([undefined, {}])(
      'should simulate landscape only while fullscreen when orientation locking is unavailable (%s)',
      async (orientation) => {
        const { changeFullscreen, enterFullscreen, isSimulatingLandscape } = setup();
        vi.stubGlobal('screen', { orientation });

        await enterFullscreen();
        expect(isSimulatingLandscape()).toBe(true);

        changeFullscreen(false);
        expect(isSimulatingLandscape()).toBe(false);
      },
    );

    it('should simulate landscape if the browser rejects the lock and reset on disconnect', async () => {
      const { enterFullscreen, isSimulatingLandscape, lock, provider, unlock } = setup();
      lock.mockRejectedValueOnce(new Error('denied'));

      await enterFullscreen();
      expect(isSimulatingLandscape()).toBe(true);

      provider.disconnect();
      expect(isSimulatingLandscape()).toBe(false);
      expect(unlock).not.toHaveBeenCalled();
    });

    it('should skip simulation if fullscreen already ended when the lock was rejected', async () => {
      const { changeFullscreen, enterFullscreen, isSimulatingLandscape, lock } = setup();
      lock.mockImplementationOnce(async () => {
        changeFullscreen(false, false);
        throw new Error('aborted');
      });

      await enterFullscreen();

      expect(isSimulatingLandscape()).toBe(false);
    });

    it('should release a pending lock on exit and keep a newer lock until disconnect', async () => {
      const card = setup();
      let rejectLock: (error: Error) => void = () => {};
      card.lock.mockReturnValueOnce(
        new Promise<void>((_resolve, reject) => {
          rejectLock = reject;
        }),
      );

      await card.enterFullscreen();
      card.changeFullscreen(false);
      expect(card.unlock).toHaveBeenCalledTimes(1);

      await card.enterFullscreen();
      rejectLock(new Error('aborted'));
      await flushPromises();
      expect(card.isSimulatingLandscape()).toBe(false);

      card.unlock.mockImplementationOnce(() => {
        throw new DOMException('Document is inactive', 'InvalidStateError');
      });
      card.provider.disconnect();
      expect(card.unlock).toHaveBeenCalledTimes(2);
    });
  });
});
