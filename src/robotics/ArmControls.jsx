import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";

const arm = { shoulder: 12, elbow: 8, wrist: 45 };
const digits = ["thumb", "index", "middle", "ring", "little"];
const neutral = {
  shoulder: 0,
  elbow: 0,
  wrist: 0,
  thumb: 50,
  index: 50,
  middle: 50,
  ring: 50,
  little: 50,
};

export default function ArmControls({ controls, onClose }) {
  const [hand, setHand] = useState(false);
  const [values, setValues] = useState(neutral);
  const first = useRef(null);
  const grip = Math.round(
    digits.reduce((sum, key) => sum + values[key], 0) / digits.length,
  );
  useEffect(() => {
    first.current.focus({ preventScroll: true });
    const rig = controls.current;
    return () => rig?.setJoints(null);
  }, [controls]);
  useEffect(() => {
    const pose = {};
    for (const name of Object.keys(arm))
      pose[name] = (values[name] * Math.PI) / 180;
    for (const name of digits) pose[name] = values[name] / 50 - 1;
    controls.current?.setJoints(pose);
  }, [controls, values]);

  function change(name, value) {
    const next = { ...values };
    if (name === "grip") for (const key of digits) next[key] = value;
    else next[name] = value;
    setValues(next);
  }
  return (
    <section className="lab-controls" aria-label="Robot controls">
      <div className="lab-selectors">
        <button
          ref={first}
          type="button"
          aria-pressed={!hand}
          onClick={() => setHand(false)}
        >
          Arm
        </button>
        <button type="button" aria-pressed={hand} onClick={() => setHand(true)}>
          Fingers
        </button>
        <button type="button" className="lab-done" onClick={onClose}>
          Done <span aria-hidden="true">×</span>
        </button>
      </div>
      {(hand ? digits : [...Object.keys(arm), "grip"]).map((key) => {
        const angle = arm[key];
        const value = key === "grip" ? grip : values[key];
        const label = key.charAt(0).toUpperCase() + key.slice(1);
        const min = angle ? -angle : 0,
          max = angle || 100;
        const display = value + (angle ? "°" : "%");
        return (
          <label key={key}>
            {label}
            <input
              type="range"
              aria-label={label}
              aria-valuetext={display}
              min={min}
              max={max}
              style={{ "--value": ((value - min) / (max - min)) * 100 + "%" }}
              value={value}
              onChange={(event) => change(key, event.target.valueAsNumber)}
            />
            <span aria-hidden="true">{display}</span>
          </label>
        );
      })}
      <button
        className="lab-reset"
        type="button"
        onClick={() => {
          setValues(neutral);
          controls.current?.reset();
        }}
      >
        ↺ Reset pose
      </button>
    </section>
  );
}
ArmControls.propTypes = {
  controls: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
};
