# Landing page 3D objects

`objects.glb` holds the five objects (logo tile, coin, chat bubble, calendar, invoice), modelled in Sculta.
Part names start with `tile_`, `coin_`, `chat_`, `cal_` and `inv_`.

To render them again with Blender 5.x, in Cycles, on a transparent background:

```sh
blender -b --factory-startup -P design/3d/render.py -- design/3d/objects.glb <out-dir> [tile-a tile-b coin chat calendar invoice]
```

The renders are 900px. They are then cropped to the object and scaled to a 640px long edge in
`public/landing/3d/`. Poses, lights and material finishes are at the top of `render.py`.
