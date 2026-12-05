import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as THREE from '../vendor/three/build/three.module.min.js';
import { makeGardenBed, makeStationeryHouse, setStationerySeason } from '../src/world/stationery.js';

test('the orchard and house switch seasonal cutouts while keeping the same geometry', async t => {
  // The geometry test only needs image-backed materials. The 3D browser loads the real JPEGs.
  t.mock.method(THREE.TextureLoader.prototype, 'load', () => new THREE.Texture());
  const building = makeStationeryHouse('yul');
  const garden = makeGardenBed(2);
  const geometry = garden.children.map(mesh => mesh.geometry);
  const layer = (group, key) => group.children.find(mesh => mesh.material.userData.seasonMask === key);
  const leaves = layer(garden, 'leaves').material;
  const colors = new Set();
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    setStationerySeason(season);
    for (const type of ['spring', 'autumn', 'winter']) {
      assert.equal(layer(garden, type).material.visible, season === type);
    }
    assert.equal(layer(building, 'winter').material.visible, season === 'winter');
    assert.equal(leaves.visible, season !== 'winter');
    if (leaves.visible) colors.add(leaves.userData.leafInk.getHexString());
    assert.deepEqual(garden.children.map(mesh => mesh.geometry), geometry);
  }
  assert.equal(colors.size, 3);
  for (const stock of ['fiber', 'shingles', 'paving', 'endpaper', 'snow']) {
    const data = await readFile(new URL(`../assets/papercut/stationery/${stock}.jpg`, import.meta.url));
    assert.equal(data.readUInt16BE(0), 0xffd8);
  }
});
