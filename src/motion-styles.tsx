import { Composition, registerFont, registerRoot, staticFile } from '@kinetographdev/core';
import { computeMotionMetadata } from './lib/motionContract';
import { withParallax } from './lib/ParallaxForeground';
import { registerVoxFonts } from './lib/voxTheme';
import {
  DEFAULT_IMRAN_PROPS,
  ImranKineticRed,
  type ImranKineticRedProps,
} from '../../filmcraft/MCP And Skill/MotionSkill/Type/imran-kinetic-red/template';
import {
  DEFAULT_EMERALD_LIME_PROPS,
  EmeraldLimeSaas,
  type EmeraldLimeSaasProps,
} from '../../filmcraft/MCP And Skill/MotionSkill/Type/emerald-lime-saas/template';
import {
  DEFAULT_PAPER_GRID_PROPS,
  PaperGridEditorial,
  type PaperGridEditorialProps,
} from '../../filmcraft/MCP And Skill/MotionSkill/Type/paper-grid-editorial/template';
import {
  DEFAULT_VINTAGE_CRIME_PROPS,
  VintageCrimeDossier,
  type VintageCrimeDossierProps,
} from '../../filmcraft/MCP And Skill/MotionSkill/Type/vintage-crime-dossier/template';
import {
  DEFAULT_CREATOR_HUD_PROPS,
  CreatorHudCream,
  type CreatorHudCreamProps,
} from '../../filmcraft/MCP And Skill/MotionSkill/Type/creator-hud-cream/template';

registerVoxFonts();
registerFont({ family: 'SegoeUI', path: staticFile('fonts/SegoeUI.ttf') });
registerFont({ family: 'SegoeUIBold', path: staticFile('fonts/SegoeUI-Bold.ttf') });
registerFont({ family: 'Trapeze', path: staticFile('fonts/Trapeze.ttf') });
registerFont({ family: 'RobotoCondensedBlack', path: staticFile('fonts/RobotoCondensed-Black.ttf') });

registerRoot(() => (
  <>
    <Composition<ImranKineticRedProps>
      id="imran-kinetic-red"
      component={ImranKineticRed}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={300}
      defaultProps={DEFAULT_IMRAN_PROPS}
      calculateMetadata={({ props }) => {
        const fps = props.fps ?? 60;
        const durationSec = Math.max(1.5, props.durationSec ?? 5.0);
        return {
          fps,
          width: props.width ?? 1080,
          height: props.height ?? 1920,
          durationInFrames: Math.round(durationSec * fps),
        };
      }}
    />
    <Composition<EmeraldLimeSaasProps>
      id="emerald-lime-saas"
      component={withParallax(EmeraldLimeSaas)}
      width={1920}
      height={1080}
      fps={60}
      durationInFrames={270}
      defaultProps={DEFAULT_EMERALD_LIME_PROPS}
      calculateMetadata={({ props }) =>
        computeMotionMetadata(props, { durationSec: 4.5, fps: 60, width: 1920, height: 1080 })
      }
    />
    <Composition<PaperGridEditorialProps>
      id="paper-grid-editorial"
      component={withParallax(PaperGridEditorial)}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={240}
      defaultProps={DEFAULT_PAPER_GRID_PROPS}
      calculateMetadata={({ props }) =>
        computeMotionMetadata(props, { durationSec: 4.0, fps: 60, width: 1080, height: 1920 })
      }
    />
    <Composition<VintageCrimeDossierProps>
      id="vintage-crime-dossier"
      component={withParallax(VintageCrimeDossier)}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={240}
      defaultProps={DEFAULT_VINTAGE_CRIME_PROPS}
      calculateMetadata={({ props }) =>
        computeMotionMetadata(props, { durationSec: 4.0, fps: 60, width: 1080, height: 1920 })
      }
    />
    <Composition<CreatorHudCreamProps>
      id="creator-hud-cream"
      component={withParallax(CreatorHudCream)}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={240}
      defaultProps={DEFAULT_CREATOR_HUD_PROPS}
      calculateMetadata={({ props }) =>
        computeMotionMetadata(props, { durationSec: 4.0, fps: 60, width: 1080, height: 1920 })
      }
    />
  </>
));
