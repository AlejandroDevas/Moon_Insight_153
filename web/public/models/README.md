# NASA 3D models

All models are NASA assets with their credit below. NASA does not publish a CLPS lander or the VIPER rover in its 3D Resources catalogue, so the lander and rover stay as stand-ins; the models added later (Space Exploration Vehicle, Gateway, LRO) are Artemis-era or lunar-orbit references.

## Rover

- Asset: Mars 2020 Perseverance Rover GLB (4.76 MB as published; 1.9 MB here, without the JPEG and PNG copies of the textures it also carries as WebP: `npm run slim-models`).
- Source: NASA/JPL-Caltech, [NASA Science 3D Resources](https://science.nasa.gov/3d-resources/mars-2020-perseverance-rover/).
- The model is used as a visual stand-in for the six-wheeled rover in the lunar terrain scene. It is not an exact lunar vehicle; NASA's PROMISE page describes a rover based on Curiosity/Perseverance hardware and currently provides an interactive model rather than a downloadable GLB.
- NASA's 3D Resources says assets are free to download and use. Keep NASA/JPL-Caltech attribution and follow [NASA's media usage guidance](https://www.nasa.gov/general/nasa-brand-center/images-and-media/). NASA is not endorsing this project.
- The GLB is Draco-compressed. The decoder (`draco_wasm_wrapper.js` and `draco_decoder.wasm`, from the three.js distribution, MIT licence) is served locally from `public/draco/`, so the page still makes no third-party requests.

## Lunar module

- Asset: Apollo Lunar Module GLB (`apollo-lunar-module.glb`, 716,840 bytes as published, 624 KB here after the same clean-up; Draco-compressed, WebP textures).
- Source: NASA 3D Resources, [NASA-3D-Resources on GitHub](https://github.com/nasa/NASA-3D-Resources) (`3D Models/Apollo Lunar Module/Apollo Lunar Module.glb`); the catalogue entry is on [data.nasa.gov](https://data.nasa.gov/dataset/nasa-3d-models-apollo-lunar-module).
- It is the historical Apollo vehicle, used here only as a recognisable stand-in for "a lunar lander" at the landing zone. It is NOT a CLPS or Artemis lander. NASA's 3D Resources hub says its assets are free to download and use under the NASA Images and Media Usage Guidelines (the data.nasa.gov page itself says "license not specified"). Keep the NASA credit; NASA does not endorse this project.
- While it loads, or if it cannot load, the scene shows a simple procedural lander instead.

## Added Artemis / lunar references

All three come from NASA 3D Resources ([NASA-3D-Resources on GitHub](https://github.com/nasa/NASA-3D-Resources)). They were reduced for the web with glTF-Transform (simplified, Draco-compressed, WebP textures); the shapes are NASA's, the polygon count and texture size are not. NASA's hub says its assets are free to download and use under the NASA Images and Media Usage Guidelines; keep the NASA credit. NASA does not endorse this project.

- `space-exploration-vehicle.glb` (692 KB; original 22.4 MB, 413,000 triangles, now about 58,000). The Space Exploration Vehicle (MMSEV), a pressurised crewed-rover concept. It is shown parked about 15 m from the lander at every site, as a scale reference. It is a concept, not a vehicle that is flying, and it is crewed: the robot that drives in the scene is still the Perseverance stand-in. The catalogue entry should be checked for its exact contributor before this credit is made more specific.
- `gateway-core.glb` (1.4 MB; original 66.2 MB, mostly 4K textures, now 512 px). The Gateway core module, shown orbiting on the start screen. Gateway follows a near-rectilinear halo orbit (NRHO) that passes close to the lunar north pole and dwells far above the south pole, which is why it suits south-polar missions. Its size and orbit on the start screen are schematic.
- `lro-orbiter.glb` (191 KB; original 2.9 MB). The Lunar Reconnaissance Orbiter, whose cameras and laser altimeter produced the polar maps used on the start screen. Shown orbiting on a polar orbit, with its size greatly exaggerated.
- `lro-orbiter-detailed.glb` (228 KB; original 640 KB, simplified to about 15 % of its triangles). A second, untextured, higher-detail LRO model. It is shipped but not loaded by the page; swap it in `inicio/start.js` if you prefer it.

## In the game (site view)

`src/scene/skyCraft.js` draws LRO and Gateway in the sky of the chosen site, moving with the scenario's time, with a label. They are NOT real positions: the orbits are illustrative Keplerian shapes (LRO polar, 100 km up; Gateway 3,000 x 70,000 km with perilune over the north pole, period 6.56 days), LRO's clock runs 120 times slower than the scenario's (otherwise a pass would last a fraction of a second at the slowest playback speeds), and the models are enlarged to about 1 degree across because the real craft are far too small to see from the ground. The Space Exploration Vehicle stands on the ground about 15 m from the lander (`src/scene/decor.js`).
