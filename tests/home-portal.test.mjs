import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { serviceDoors, labRedirect } from '../scripts/home-directory.mjs';
import { makeVisitorWardrobe } from '../src/visitor-avatar.js';
import * as THREE from '../vendor/three/build/three.module.min.js';
const root = new URL('../', import.meta.url);
const catalog = JSON.parse(readFileSync(new URL('config/services.json', root)));
const html = readFileSync(new URL('index.html', root), 'utf8');

test('the public homepage has usable links before JavaScript begins', () => {
  const doors = serviceDoors(catalog);
  assert.ok(html.includes(doors));
  for (const item of catalog.destinations) {
    assert.ok(catalog.services[item.house]);
    assert.ok(doors.includes(item.url));
  }
  assert.ok(doors.includes(catalog.services.ludwig.url));
  assert.ok(labRedirect(root).html.includes(catalog.services.ludwig.upstream));
  assert.ok(!doors.includes('DEPLOYMENT_NOT_FOUND'));
  assert.ok(!doors.includes('weather-service-kappa'));
});

test('wardrobe switching changes geometry attached to the walking rig', () => {
  const ink = value => new THREE.MeshBasicMaterial({color:value});
  const rig = { headRig: new THREE.Group(), body: new THREE.Group(), bodyMaterial:ink(0x345623), trimMaterial:ink(0x303030) };
  const dress = makeVisitorWardrobe(THREE,{ userData:rig },ink,{hair:'crop',outfit:'jacket'});
  const visible = parent => parent.children.filter(mesh => mesh.visible).length;
  const base = visible(rig.headRig);
  dress('bob','cape');
  assert.equal(visible(rig.headRig),base+1);
  assert.ok(rig.body.children.some(part => part.material === rig.bodyMaterial && part.visible));
  dress('bun','vest');
  assert.equal(visible(rig.headRig),base+1);
  assert.ok(rig.body.children.some(part => part.material === rig.trimMaterial && part.visible));
  dress('crop','jacket');
  assert.equal(visible(rig.headRig),base);
});
