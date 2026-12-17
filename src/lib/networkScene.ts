import * as THREE from "three";
import type { Protocol } from "@/data/types";
import { radians } from "./iso";
import type { Frame, NetworkLayout } from "./networkLayout";
import { buildDevice } from "./deviceModels";
import type { AlongResult } from "./routing";

export interface SceneView {
  width: number;
  height: number;
  yaw: number;
  pitch: number;
  frame: Frame;
  layout: NetworkLayout;
  route: string[];
  inspected: string | null;
  following: boolean;
  motion: AlongResult | null;
}

/** A transparent WebGL layer shares its orthographic projection with the
 * floor, wires and HTML labels. Only redraw when camera or device state changes. */
export function createNetworkScene(canvas: HTMLCanvasElement, protocol: Protocol) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 6000);
  const raycaster = new THREE.Raycaster();
  const packet = new THREE.Mesh(new THREE.BoxGeometry(16, 16, 16),
    new THREE.MeshStandardMaterial({ emissiveIntensity: .45, depthTest: false, transparent: true }));
  packet.rotation.y = .65;
  packet.renderOrder = 1;
  scene.add(packet);
  const models = new Map<string, THREE.Group>();
  const templates = new Map<string, THREE.Group>();
  const colors = new Map<THREE.MeshStandardMaterial | THREE.MeshBasicMaterial, THREE.Color>();
  for (const node of protocol.nodes) {
    if (!templates.has(node.kind)) templates.set(node.kind, buildDevice(node.kind));
    const model = templates.get(node.kind)!.clone();
    // Equal devices share geometry, but each can be highlighted independently.
    for (const part of model.children) {
      const mesh = part as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial | THREE.MeshBasicMaterial>;
      mesh.material = mesh.material.clone();
      colors.set(mesh.material, mesh.material.color.clone());
    }
    model.name = node.id;
    models.set(node.id, model);
    scene.add(model);
  }
  const sky = new THREE.HemisphereLight(0xe3edff, 0x6073a3, 1.65);
  const key = new THREE.DirectionalLight(0xf2f8ff, 2.25);
  key.position.set(280, 580, 320);
  const edge = new THREE.DirectionalLight(0x97d4ff, 2);
  edge.position.set(-390, 170, -470);
  const fill = new THREE.DirectionalLight(0x9f94ff, 1.05);
  fill.position.set(-400, 120, 50);
  scene.add(sky, key, edge, fill);

  let lastWidth = 0, lastHeight = 0;
  function draw({ width, height, yaw, pitch, frame, layout, route, inspected, motion, following }: SceneView) {
    if (width !== lastWidth || height !== lastHeight) {
      renderer.setSize(width, height, false);
      lastWidth = width;
      lastHeight = height;
    }
    const { scale, x, y } = frame;
    camera.left = layout.cx - x / scale;
    camera.right = camera.left + width / scale;
    camera.top = -layout.cy + y / scale;
    camera.bottom = camera.top - height / scale;
    camera.rotation.set(-radians(pitch), radians(yaw), 0, "YXZ");
    camera.position.set(0, 0, 3000).applyQuaternion(camera.quaternion);
    camera.updateProjectionMatrix();

    for (const node of layout.nodes) {
      const model = models.get(node.id)!;
      model.position.set(node.worldX, 0, node.worldZ);
      model.visible = (!inspected || inspected === node.id) && (!following || route.includes(node.id));
      // Fade the finish without making the back of a device visible through its front.
      const dim = route.length && !route.includes(node.id) && !inspected;
      for (const part of model.children) {
        const mesh = part as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
        mesh.material.color.copy(colors.get(mesh.material)!).multiplyScalar(dim ? .33 : 1);
      }
    }
    packet.visible = !!motion && !inspected;
    if (motion && !inspected) {
      const a = models.get(route[motion.segment])!;
      const b = models.get(route[motion.segment + 1])!;
      packet.position.lerpVectors(a.position, b.position, motion.segmentRatio);
      packet.position.y = 10 + motion.lift;
      packet.material.color.setStyle(getComputedStyle(canvas).color);
      packet.material.emissive.copy(packet.material.color);
    }
    renderer.render(scene, camera);
  }

  function pick(clientX: number, clientY: number) {
    const bounds = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(
      (clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (clientY - bounds.top) / bounds.height * 2,
    ), camera);
    const visible = [...models.values()].filter((model) => model.visible);
    return raycaster.intersectObjects(visible, true)[0]?.object.parent?.name ?? null;
  }

  function dispose() {
    packet.geometry.dispose();
    packet.material.dispose();
    for (const material of colors.keys()) material.dispose();
    for (const template of templates.values()) {
      for (const part of template.children) {
        const mesh = part as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return { draw, pick, dispose };
}
export type NetworkScene = NonNullable<ReturnType<typeof createNetworkScene>>;
