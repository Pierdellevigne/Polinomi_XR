import * as xb from 'xrblocks';
import {PolyLabScene} from './scenes/PolyLabScene.ts';

document.addEventListener('DOMContentLoaded', () => {
  const options = new xb.Options();
  options.setAppTitle('PolySpace XR');
  options.setAppDescription(
    'Co-located 3D algebra laboratory for polynomials, operations, and special products.'
  );
  options.enableHands();
  options.enableControllers();
  options.enableReticles();
  options.xrButton.showEnterSimulatorButton = true;

  xb.add(new PolyLabScene());
  void xb.init(options);
});
