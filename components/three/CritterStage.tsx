"use client";

// The 3D "stage": camera, lights, reflections, a grassy spot to stand on, and mouse/touch controls.

import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import Critter from "./Critter";

export default function CritterStage() {
  return (
    <Canvas camera={{ position: [0, 2.2, 5.5], fov: 42 }} shadows dpr={[1, 2]}>
      <color attach="background" args={["#EAF3EC"]} />

      {/* Lights: a soft sky light, a main "sun", and a rim light from behind to outline the critter */}
      <hemisphereLight args={["#ffffff", "#7FB08A", 0.6]} />
      <directionalLight position={[4, 6, 4]} intensity={1.8} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-4, 3, -5]} intensity={1.2} color="#FFE6C7" />

      {/* Reflections: invisible light panels that show up as shine in the eyes and nose.
          Made in code, so nothing is downloaded. */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 5, 5]} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[-5, 2, 0]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="ring" intensity={2} position={[5, 3, -3]} scale={2} />
      </Environment>

      <Critter />

      {/* grassy spot */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[3, 64]} />
        <meshStandardMaterial color="#9CCB8F" />
      </mesh>
      <ContactShadows position={[0, 0.01, 0]} opacity={0.45} scale={6} blur={2.2} far={3} />

      {/* drag to spin, scroll or pinch to zoom */}
      <OrbitControls
        target={[0, 1.1, 0]}
        enablePan={false}
        minDistance={3}
        maxDistance={9}
        maxPolarAngle={Math.PI / 2.1}
      />
    </Canvas>
  );
}
