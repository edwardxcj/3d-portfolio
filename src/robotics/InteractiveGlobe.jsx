import { useEffect, useRef, useState } from "react";
import { mountGlobe } from "./globe";
import TouchGuide from "./TouchGuide";

export default function InteractiveGlobe() {
  const canvas = useRef(null);
  const reset = useRef(null);
  const [free, setFree] = useState(false);

  useEffect(() => mountGlobe(canvas.current, home => {
    reset.current = home;
  }), []);

  return (
    <>
      <canvas
        ref={canvas}
        data-touch-mode={free ? "free" : "scroll"}
        tabIndex={0}
        role="img"
        aria-label="Interactive globe centred on Sydney. Drag or use arrow keys to rotate. Double-click or press Home to return to Sydney."
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Home"
      />
      <TouchGuide
        active={free}
        setActive={setFree}
        target={canvas}
        label="Free drag"
        hint="Drag in any direction"
        reset={() => {
          reset.current?.();
          setFree(false);
        }}
      />
    </>
  );
}
