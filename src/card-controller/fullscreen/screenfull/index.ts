import screenfull from 'screenfull';

import { FullscreenProviderBase } from '../provider';
import type { FullscreenProvider } from '../types';

const SIMULATED_LANDSCAPE_ATTRIBUTE = 'data-simulated-landscape';

interface LockableScreenOrientation extends ScreenOrientation {
  lock?(orientation: 'landscape'): Promise<void>;
}

export class ScreenfullFullScreenProvider
  extends FullscreenProviderBase
  implements FullscreenProvider
{
  private _releaseOrientation: (() => void) | null = null;

  public connect(): void {
    if (screenfull.isEnabled) {
      screenfull.on('change', this._handleChange);
    }
  }

  public disconnect(): void {
    if (screenfull.isEnabled) {
      screenfull.off('change', this._handleChange);
    }
    this._resetOrientation();
  }

  public isInFullscreen(): boolean {
    return screenfull.isEnabled && screenfull.isFullscreen;
  }

  public isSupported(): boolean {
    return screenfull.isEnabled;
  }

  public setFullscreen(fullscreen: boolean): void {
    if (!this.isSupported()) {
      return;
    }

    if (fullscreen) {
      void this._enterFullscreen();
    } else {
      screenfull.exit().catch(() => {});
    }
  }

  private async _enterFullscreen(): Promise<void> {
    const element = this._api.getCardElementManager().getElement();
    try {
      await screenfull.request(element);
    } catch {
      return;
    }

    if (
      !this._api.getConfigManager().getConfig()?.menu.buttons.fullscreen
        .rotate_to_landscape ||
      !element.matches(':fullscreen') ||
      this._releaseOrientation
    ) {
      return;
    }

    const orientation: LockableScreenOrientation | undefined = window.screen.orientation;
    if (orientation?.lock) {
      const releaseOrientation = (): void => orientation.unlock();
      this._releaseOrientation = releaseOrientation;
      try {
        await orientation.lock('landscape');
        return;
      } catch {
        // A late rejection must leave any newer fullscreen session alone.
        if (this._releaseOrientation !== releaseOrientation) {
          return;
        }
        this._releaseOrientation = null;
        if (!element.matches(':fullscreen')) {
          return;
        }
      }
    }

    element.setAttribute(SIMULATED_LANDSCAPE_ATTRIBUTE, '');
    this._releaseOrientation = () =>
      element.removeAttribute(SIMULATED_LANDSCAPE_ATTRIBUTE);
  }

  private _handleChange = (): void => {
    if (!this.isInFullscreen()) {
      this._resetOrientation();
    }
    this._handler();
  };

  private _resetOrientation(): void {
    const releaseOrientation = this._releaseOrientation;
    this._releaseOrientation = null;
    try {
      releaseOrientation?.();
    } catch {
      // The document may no longer be active during teardown.
    }
  }
}
