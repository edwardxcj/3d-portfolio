import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";

import Fox from "../models/Fox";
import Loader from "./Loader";

export default function ContactScene({ currentAnimation }) {
  return (
    <div aria-hidden="true" className="signal-scene">
      <Canvas
        camera={{ position: [0, 0, 15], fov: 31, near: 0.1, far: 50 }}
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
      >
        <Suspense fallback={<Loader />}>
          <Fox
            currentAnimation={currentAnimation}
            position={[-0.42, 0.96, 0]}
            rotation={[0.08, -0.91, 0]}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}

ContactScene.propTypes = Fox.propTypes;
