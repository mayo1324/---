import {Composition} from 'remotion';
import {Film} from './Film';
import camera from './camera.json';
import {TestClip, TEST_FRAMES} from './TestClip';
import {SF1, SF2, SF3, SF4, SF5, SF6} from './StyleFrames';

// Vertical reel 1080x1920. "Film" = the video. SF1..SF6 = the six approval style frames (stills, frame 30).
const SF = [SF1, SF2, SF3, SF4, SF5, SF6];
export const Root = () => (
  <>
    <Composition id="Film" component={Film} width={1080} height={1920} fps={camera.fps} durationInFrames={camera.frames} defaultProps={{sub: 0}} />
    <Composition id="Test" component={TestClip} width={1080} height={1920} fps={30} durationInFrames={TEST_FRAMES} defaultProps={{sub: 0}} />
    {SF.map((C, i) => <Composition key={i} id={`SF${i + 1}`} component={C} width={1080} height={1920} fps={30} durationInFrames={60} />)}
  </>
);
