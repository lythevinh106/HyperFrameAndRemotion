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
  DEFAULT_OPTICAL_NOIR_PROPS,
  OpticalDensityNoir,
  type OpticalDensityNoirProps,
} from '../../filmcraft/MCP And Skill/MotionSkill/Type/optical-density-noir/template';
import {
  CrimsonSerifKinetic,
  DEFAULT_CRIMSON_SERIF_PROPS,
  type CrimsonSerifKineticProps,
} from '../../filmcraft/MCP And Skill/MotionSkill/Type/crimson-serif-kinetic/template';
import {
  AcidBulgeKinetic,
  DEFAULT_ACID_BULGE_PROPS,
  type AcidBulgeKineticProps,
} from '../../filmcraft/MCP And Skill/MotionSkill/Type/acid-bulge-kinetic/template';
import {
  DEFAULT_KINETIC_SNAP_PROPS,
  KineticSnapDual,
  type KineticSnapDualProps,
} from '../../filmcraft/MCP And Skill/MotionSkill/Type/kinetic-snap-dual/template';

registerVoxFonts();
registerFont({ family: 'SegoeUI', path: staticFile('fonts/SegoeUI.ttf') });
registerFont({ family: 'SegoeUIBold', path: staticFile('fonts/SegoeUI-Bold.ttf') });
registerFont({ family: 'Trapeze', path: staticFile('fonts/Trapeze.ttf') });
registerFont({ family: 'RobotoCondensedBlack', path: staticFile('fonts/RobotoCondensed-Black.ttf') });
registerFont({ family: 'Shantell Sans', path: staticFile('fonts/ShantellSans-ExtraBold.ttf'), weight: 400 });
registerFont({ family: 'Shantell Sans', path: staticFile('fonts/ShantellSans-ExtraBold.ttf'), weight: 800 });
registerFont({ family: 'Paytone One', path: staticFile('fonts/PaytoneOne-Regular.ttf'), weight: 400 });
registerFont({ family: 'Paytone One', path: staticFile('fonts/PaytoneOne-Regular.ttf'), weight: 800 });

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
    <Composition<OpticalDensityNoirProps>
      id="optical-density-noir"
      component={withParallax(OpticalDensityNoir)}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={240}
      defaultProps={DEFAULT_OPTICAL_NOIR_PROPS}
      calculateMetadata={({ props }) =>
        computeMotionMetadata(props, { durationSec: 4.0, fps: 60, width: 1080, height: 1920 })
      }
    />
    <Composition<CrimsonSerifKineticProps>
      id="crimson-serif-kinetic"
      component={withParallax(CrimsonSerifKinetic)}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={270}
      defaultProps={DEFAULT_CRIMSON_SERIF_PROPS}
      calculateMetadata={({ props }) =>
        computeMotionMetadata(props, { durationSec: 4.5, fps: 60, width: 1080, height: 1920 })
      }
    />
    <Composition<AcidBulgeKineticProps>
      id="acid-bulge-kinetic"
      component={AcidBulgeKinetic}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={270}
      defaultProps={DEFAULT_ACID_BULGE_PROPS}
      calculateMetadata={({ props }) =>
        computeMotionMetadata(props, { durationSec: 4.5, fps: 60, width: 1080, height: 1920 })
      }
    />
    <Composition<KineticSnapDualProps>
      id="kinetic-snap-dual"
      component={KineticSnapDual}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={300}
      defaultProps={DEFAULT_KINETIC_SNAP_PROPS}
      calculateMetadata={({ props }) =>
        computeMotionMetadata(props, { durationSec: 5.0, fps: 60, width: 1080, height: 1920 })
      }
    />
  </>
));
