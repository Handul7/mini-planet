// Small folded silhouettes share the existing walking rig and jacket material.
export function makeVisitorWardrobe(THREE, character, material, saved) {
  const hair = material(0x443b36);
  const cream = material(0xf0dcae);
  const { headRig, body, bodyMaterial, trimMaterial } = character.userData;
  function mesh(geometry, ink, parent, x, y, z) {
    const part = new THREE.Mesh(geometry, ink);
    part.position.set(x, y, z);
    part.castShadow = true;
    parent.add(part);
    return part;
  }
  function panel(points, depth) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
  }
  const crown = mesh(new THREE.SphereGeometry(.23, 10, 5, 0, Math.PI * 2, 0, 1.63), hair, headRig, 0, .028, 0);
  crown.scale.z = .96;
  mesh(panel([[-.17,.07],[.12,.1],[.18,.045],[.055,-.024],[-.025,0],[-.13,-.044]],.027), hair, headRig, 0,.07,.176);
  const bob = mesh(new THREE.CylinderGeometry(.216,.23,.20,10,1,false,Math.PI*.28,Math.PI*1.44), hair, headRig,0,-.037,-.013);
  const bun = mesh(new THREE.IcosahedronGeometry(.113,0), hair, headRig,.015,.205,-.09);
  const cape = mesh(new THREE.CylinderGeometry(.135,.293,.29,8,1,false,.33,Math.PI*2-.66), bodyMaterial, body,0,.718,0);
  const vest = mesh(panel([[-.126,.12],[-.067,.15],[0,.06],[.071,.15],[.126,.12],[.14,-.12],[.042,-.14],[-.14,-.12]],.022), trimMaterial, body,0,.68,.205);
  const collar = mesh(panel([[-.14,.028],[.14,.028],[.052,-.064],[-.025,-.015],[-.068,-.05]],.018), cream, body,0,.846,.176);
  function apply(hairStyle, outfit) {
    bob.visible = hairStyle === 'bob';
    bun.visible = hairStyle === 'bun';
    cape.visible = outfit === 'cape';
    vest.visible = outfit === 'vest';
    collar.visible = outfit !== 'vest';
  }
  apply(saved.hair, saved.outfit);
  return apply;
}
