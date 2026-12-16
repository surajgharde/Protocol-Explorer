import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { NodeKind } from "@/data/types";

const shell = 0x354665;
const steel = 0x8ea3c5;
const edge = 0x627a9d;
const inset = 0x0d162a;
const mint = 0x5bffdc;
const violet = 0xc191ff;
type XYZ = [number, number, number];

/**
 * Dimensions are in network units. +Y is up, +Z is the device's front.
 * Bake the little parts (keys, ports, vents) into one mesh per finish so
 * orbiting the network does not submit hundreds of separate draw calls.
 */
class Model {
  private batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private finishes = new Map<number, THREE.Material>();

  part(geometry: THREE.BufferGeometry, color: number, at: XYZ, rotation: XYZ = [0, 0, 0]) {
    const lit = [mint, violet, 0xeaffff, 0xffbb54, 0x40c4ff].includes(color);
    let material = this.finishes.get(color);
    if (!material) {
      material = lit
        ? new THREE.MeshBasicMaterial({ color })
        : new THREE.MeshStandardMaterial({ color, metalness: 0.24, roughness: 0.46 });
      this.finishes.set(color, material);
    }
    const buffer = geometry.index ? geometry.toNonIndexed() : geometry;
    buffer.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)));
    buffer.translate(...at);
    if (!this.batches.has(material)) this.batches.set(material, []);
    this.batches.get(material)!.push(buffer);
  }

  box(size: XYZ, at: XYZ, color: number, radius = 0, rotation?: XYZ) {
    this.part(radius ? new RoundedBoxGeometry(...size, 2, radius) : new THREE.BoxGeometry(...size),
      color, at, rotation);
  }

  rod(a: XYZ, b: XYZ, radius: number, color: number) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const tube = new THREE.TubeGeometry(new THREE.LineCurve3(start, end), 1, radius, 10, false);
    this.part(tube, color, [0, 0, 0]);
  }

  ring(radius: number, at: XYZ, color: number, thickness = 1, arc = Math.PI * 2, angle = 0) {
    this.part(new THREE.TorusGeometry(radius, thickness, 8, 48, arc), color, at, [0, 0, angle]);
  }

  finish() {
    const group = new THREE.Group();
    for (const [material, shapes] of this.batches) {
      const geometry = mergeGeometries(shapes);
      group.add(new THREE.Mesh(geometry, material));
      for (const shape of shapes) shape.dispose();
    }
    return group;
  }
}

function laptop(m: Model) {
  m.box([114, 6, 76], [0, 4, 0], steel, 3);
  m.box([100, 1, 38], [0, 7, -10], inset, 1);
  for (let row = 0; row < 5; row++) {
    for (let key = 0; key < 14; key++) {
      if (row === 4 && key >= 4 && key <= 9) continue;
      m.box([6, 1.3, 5.7], [7 * key - 45.5, 8, -24 + row * 7], shell);
    }
  }
  m.box([41, 1.3, 5.7], [0, 8, 4], shell);
  m.box([37, .8, 20], [0, 7, 23], edge, .4);
  m.box([35, .8, 18], [0, 7.25, 23], 0x9aafc9);
  m.box([18, 2, 1], [0, 5, 38], shell);
  m.box([5, 1.6, 1], [42, 4, 38], mint);
  for (const side of [-57, 57]) {
    for (const z of [-20, -6]) m.box([1, 2.5, 10], [side, 4, z], inset);
  }
  const tilt = -.19;
  const lid = (x: number, h: number, z: number): XYZ => [
    x, 6 + h * Math.cos(tilt) - z * Math.sin(tilt), -35 + h * Math.sin(tilt) + z * Math.cos(tilt),
  ];
  const rotation: XYZ = [tilt, 0, 0];
  m.box([114, 75, 5], lid(0, 37, 0), edge, 2.5, rotation);
  m.box([112, 73, 2], lid(0, 37, 2.2), inset, 1, rotation);
  m.box([103, 63, 1], lid(0, 37, 3.3), 0x0d5467, .5, rotation);
  m.box([103, 8, 1], lid(0, 64, 3.6), 0x19818f, 0, rotation);
  for (const x of [-46, -40, -34]) m.box([2.8, 2.8, 1], lid(x, 64, 4), mint, .5, rotation);
  m.rod(lid(-16, 44, 4), lid(-4, 33, 4), 2, mint);
  m.rod(lid(-4, 33, 4), lid(-16, 22, 4), 2, mint);
  m.rod(lid(3, 22, 4), lid(20, 22, 4), 2, mint);
  // A small illuminated cube on the back of the lid.
  for (let i = 0; i < 6; i++) {
    const point = (n: number) => lid(10 * Math.sin(n * Math.PI / 3), 37 + 10 * Math.cos(n * Math.PI / 3), -2.7);
    m.rod(point(i), point(i + 1), .95, mint);
    if (i % 2 === 0) m.rod(point(i + 1), lid(0, 37, -2.7), .9, mint);
  }
}

function router(m: Model, wireless: boolean) {
  m.box([95, 5, 57], [0, 3, 0], inset, 2);
  m.box([100, 17, 64], [0, 12, 0], shell, 5);
  m.box([100, 6, 64], [0, 22, 0], steel, 3);
  m.box([76, 10, 2], [0, 12, 31.7], inset, 1);
  for (let x = -30; x <= 30; x += 10) {
    m.box([4, 3, 1], [x, 12, 33], x <= 10 ? mint : edge, .5);
    m.box([8, 8, 2], [x, 12, -32], inset);
    m.box([5, 1, 1], [x, 10, -33], x === -30 ? 0xffbb54 : edge);
  }
  for (const side of [-50, 50]) {
    for (let z = -18; z <= 18; z += 4) m.box([1, 8, 2], [side, 12, z], inset);
  }
  m.box([35, 1, 20], [0, 25, 0], shell, .5);
  m.box([18, 1, 3], [0, 26, 0], mint);
  if (!wireless) return;
  for (const x of [-38, 38]) {
    m.box([9, 17, 9], [x, 23, -23], shell, 3);
    m.part(new THREE.CylinderGeometry(2.6, 3.8, 51, 16), edge, [x, 56, -23]);
    m.part(new THREE.CylinderGeometry(2.7, 2.8, 3, 16), mint, [x, 77, -23]);
  }
  for (const r of [10, 20, 30]) m.ring(r, [0, 39, 0], mint, 2.3, Math.PI / 2, Math.PI / 4);
  m.part(new THREE.SphereGeometry(3, 16, 12), mint, [0, 39, 0]);
}

function server(m: Model, rack: boolean) {
  const count = rack ? 3 : 4;
  const highlight = rack ? violet : mint;
  m.box([62, count * 24, 52], [0, count * 12, 0], inset, 4);
  for (let row = 0; row < count; row++) {
    const y = 13 + row * 25;
    m.box([76, 22, 64], [0, y, 0], rack ? 0x555191 : shell, 4);
    m.box([75, 3, 63], [0, y + 10, 0], rack ? 0x9893d6 : steel, 1.5);
    m.box([62, 14, 2.5], [0, y, 32], inset, 1.2);
    m.box([5, 5, 1], [-23, y, 33.6], highlight, .5);
    m.box([25, 2.4, 1], [-2, y, 33.6], highlight);
    for (let i = 0; i < 4; i++) {
      m.box([1.5, 7, 1], [15 + i * 3, y, 33.6], edge);
      m.box([9, 9, 2], [-24 + i * 12, y, -32], inset);
      m.box([6, 1, 1], [-24 + i * 12, y - 2, -33], steel);
    }
    m.box([4, 4, 1], [24, y, -32], highlight);
    for (const x of [-38, 38]) {
      for (let i = -20; i <= 20; i += 4) m.box([1, 9, 2], [x, y + 1, i], inset);
      m.box([.7, 1.2, 41], [x, y - 6.8, 0], rack ? violet : edge);
    }
  }
  const h = count * 25;
  m.box([38, 1, 33], [0, h, 0], rack ? 0x6967a5 : edge, .5);
  if (rack) {
    m.box([22, .8, 2], [0, h + .7, 0], 0xeaffff);
    for (const x of [-10, 0, 10]) {
      const z = x ? 9 : -9;
      m.box([2, 1, 10], [x, h + .7, z / 2], 0xeaffff);
      m.box([6, 1, 4], [x, h + .7, z], 0xeaffff);
    }
  } else {
    for (const scale of [1, .45]) {
      const ring = new THREE.TorusGeometry(13, 1.1, 8, 36);
      ring.scale(scale, 1, 1);
      m.part(ring, 0xeaffff, [0, h + .9, 0], [Math.PI / 2, 0, 0]);
    }
    m.box([26, .9, 2], [0, h + 1, 0], 0xeaffff);
  }
}

function upright(m: Model, shield: boolean) {
  const shape = new THREE.Shape();
  if (shield) {
    shape.moveTo(0, 102);
    shape.lineTo(37, 86);
    shape.bezierCurveTo(38, 52, 36, 30, 0, 11);
    shape.bezierCurveTo(-36, 30, -38, 52, -37, 86);
    shape.closePath();
    m.box([65, 10, 50], [0, 5, 0], shell, 4);
  } else {
    shape.moveTo(-34, 22);
    shape.bezierCurveTo(-70, 22, -70, 66, -41, 67);
    shape.bezierCurveTo(-32, 102, 11, 104, 22, 77);
    shape.bezierCurveTo(39, 80, 48, 69, 47, 57);
    shape.bezierCurveTo(68, 51, 60, 22, 40, 22);
    shape.closePath();
    m.part(new THREE.TorusGeometry(39, 1, 8, 64), 0x40c4ff, [0, 1, 0], [Math.PI / 2, 0, 0]);
  }
  m.part(new THREE.ExtrudeGeometry(shape, {
    depth: 16, bevelThickness: 5, bevelSize: 4, bevelSegments: 4, curveSegments: 18,
  }), shield ? 0x1598a6 : 0x579bea, [0, 0, -8]);
  for (const side of [1, -1]) {
    const z = 13.4 * side;
    if (shield) {
      m.rod([-17 * side, 56, z], [-5 * side, 44, z], 3, mint);
      m.rod([-5 * side, 44, z], [18 * side, 70, z], 3, mint);
    } else {
      m.ring(17, [0, 55, z], 0xeaffff, 1.4);
      const meridian = new THREE.TorusGeometry(17, 1.3, 8, 48);
      meridian.scale(.45, 1, 1);
      m.part(meridian, 0xeaffff, [0, 55, z]);
      for (const y of [-7, 2, 10]) {
        const w = Math.sqrt(289 - y * y);
        m.rod([-w, 55 + y, z], [w, 55 + y, z], 1, 0xeaffff);
      }
    }
  }
}

export function buildDevice(kind: NodeKind) {
  const m = new Model();
  switch (kind) {
    case "laptop":
    case "client": laptop(m); break;
    case "router":
    case "switch": router(m, kind === "router"); break;
    case "server":
    case "rack": server(m, kind === "rack"); break;
    case "cloud":
    case "shield": upright(m, kind === "shield"); break;
    case "phone":
    case "tv": {
      const w = kind === "phone" ? 36 : 88;
      m.box([w, 72, 13], [0, 36, 0], shell, 4);
      m.box([w - 8, 62, 1], [0, 36, 6.5], 0x0d5467);
      break;
    }
    case "printer":
    case "camera":
      m.box([72, 42, 52], [0, 21, 0], shell, 5);
      if (kind === "camera") m.ring(13, [0, 22, 26], 0x40c4ff, 3);
      else m.box([50, 6, 1], [0, 16, 26], inset);
      break;
  }
  const group = m.finish();
  group.rotation.y = kind === "cloud" || kind === "shield" ? .28 : .64;
  return group;
}