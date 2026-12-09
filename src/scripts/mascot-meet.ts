// The extension's Pip visiting: the site's Pip plays host (@dfy/pip-core/meet). The site
// only answers; the visitor starts every scene and cues each beat.
import { hostMeetings } from '@dfy/pip-core/meet';
import { reduced } from '@dfy/pip-core/mascot';
import { forcePlay } from './mascot-skits';

hostMeetings(forcePlay, () => !reduced && document.visibilityState === 'visible');
