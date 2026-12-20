# Summit

3D relief models of famous mountains with elevation layers.

    npm install
    npm run dev      # local app
    npm test
    npm run build    # static site in dist/

Terrain is baked into `public/terrain/`. To add a mountain, add it to `src/mountains.ts` and run `npm run bake <id>`.

## Terrain data credits

From [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen), cropped and resampled to 512x512. SRTM, 3DEP and GMTED2010 data courtesy of the U.S. Geological Survey. Produced using Copernicus data and information funded by the European Union - EU-DEM layers. ArcticDEM: DEM(s) were created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691, and 1542736.

## License

Code is [MIT](LICENSE). The terrain data in `public/terrain/` keeps the terms of its sources, credited above.
