import { Composition, registerRoot } from '@kinetographdev/core';
import { registerVoxFonts } from './lib/voxTheme';
import { DienBienPhuDiorama } from './scenes/DienBienPhuDiorama';
import { VoxTimelineTest } from './scenes/VoxTimelineTest';

registerVoxFonts();

registerRoot(() => (
  <>
    <Composition
      id="VoxTest"
      component={VoxTimelineTest}
      durationInFrames={150}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ transparent: false }}
    />
    <Composition
      id="VoxTestVertical"
      component={VoxTimelineTest}
      durationInFrames={150}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ transparent: false }}
    />
    <Composition
      id="VoxTestAlpha"
      component={VoxTimelineTest}
      durationInFrames={150}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ transparent: true }}
    />
    <Composition
      id="DienBienPhuDiorama"
      component={DienBienPhuDiorama}
      durationInFrames={1800}
      fps={30}
      width={1920}
      height={1080}
    />
  </>
));
