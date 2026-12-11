import { Composition } from "remotion";
import storyVo from "./story/vo.json";
import vo from "./ugc/vo.json";
import type { CaptionLine } from "./ugc/Captions";
import { InteriorDesignerUGC } from "./ugc/InteriorDesignerUGC";
import { Launch } from "./launch/Launch";
import { PixelExplainer } from "./pixel/PixelExplainer";
import { HybridProof } from "./pilot/HybridProof";
import { Story } from "./story/Story";
import type { StoryLine } from "./story/Subtitles";
import { RepoReelTest } from "./RepoReelTest";
import { RepoReelPromo } from "./promo/RepoReelPromo";
import { ScriptReel, type ScriptReelProps } from "./pipeline/ScriptReel";

const FPS = 30;

/** Placeholder props for the studio preview; real render passes its own. */
const DEFAULT_SCRIPT_REEL: ScriptReelProps = {
  script: {
    hook: "One file changes how your agent behaves",
    beats: [
      { atSeconds: 3, text: "This repo ships a single configuration file.", onScreen: "ONE FILE" },
      { atSeconds: 9, text: "It changes how your coding agent plans and checks its work.", onScreen: null },
      { atSeconds: 16, text: "Install it once, then every project inherits it.", onScreen: "INSTALL ONCE" },
      { atSeconds: 24, text: "That is the whole product.", onScreen: null },
    ],
    hashtags: ["devtools", "aiagents"],
  },
  durationSeconds: 32,
  voFile: null,
  repoSlug: "owner/repo",
  stars: 12000,
  forks: 900,
};

/**
 * Remotion entry point for the marketing video pipeline (marketing/README.md,
 * phase B). Run `npm run video:studio` to preview, `npm run video:render` to
 * produce out/reporeel-test.mp4.
 */
export const RemotionRoot = () => (
  <>
    <Composition
      id="RepoReelTest"
      component={RepoReelTest}
      durationInFrames={180}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{
        title: "RepoReel",
        subtitle: "GitHub momentum, rendered as short-form video",
      }}
    />
    <Composition
      id="InteriorDesignerUGC"
      component={InteriorDesignerUGC}
      durationInFrames={Math.ceil(vo.duration * FPS)}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{ lines: vo.lines as CaptionLine[] }}
    />
    <Composition
      id="InteriorDesignerHybridProof"
      component={HybridProof}
      durationInFrames={180}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="InteriorDesignerPixel"
      component={PixelExplainer}
      durationInFrames={900}
      fps={FPS}
      width={360}
      height={640}
    />
    <Composition
      id="InteriorDesignerLaunch"
      component={Launch}
      durationInFrames={40 * FPS}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="RepoReelPromo"
      component={RepoReelPromo}
      durationInFrames={900}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Composition
      id="InteriorDesignerStory"
      component={Story}
      durationInFrames={Math.round(46.5 * FPS)}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{ lines: storyVo.lines as StoryLine[] }}
    />
    <Composition
      id="ScriptReel"
      component={ScriptReel}
      fps={FPS}
      width={1080}
      height={1920}
      durationInFrames={35 * FPS}
      defaultProps={DEFAULT_SCRIPT_REEL}
      calculateMetadata={({ props }) => ({
        durationInFrames: Math.max(30 * FPS, Math.round(props.durationSeconds * FPS)),
      })}
    />
  </>
);
