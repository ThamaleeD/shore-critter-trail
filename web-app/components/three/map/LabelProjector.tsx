"use client";

// Keeps the floating name tags (normal web-page elements, drawn on top of the 3D map)
// pinned to their spot in the 3D world. Every frame it works out where each 3D point lands
// on the screen and slides its tag there.

import { useMemo, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";

export type LabelAnchor = { id: string; position: [number, number, number] };

export default function LabelProjector({
  anchors,
  elements,
}: {
  anchors: LabelAnchor[];
  elements: RefObject<Map<string, HTMLElement>>;
}) {
  const point = useMemo(() => new Vector3(), []);

  useFrame(({ camera, size }) => {
    for (const anchor of anchors) {
      const el = elements.current.get(anchor.id);
      if (!el) continue;
      point.set(...anchor.position).project(camera); // 3D → screen (-1 to 1)
      const behindCamera = point.z > 1;
      const x = (point.x * 0.5 + 0.5) * size.width;
      const y = (-point.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
      el.style.visibility = behindCamera ? "hidden" : "visible";
    }
  });

  return null;
}
